import { and, asc, desc, eq, isNotNull, isNull } from 'drizzle-orm'
import type {
  CreateProjectInput,
  ReorderProjectsInput,
  UpdateProjectInput
} from '@shared/api'
import { isViewLayout } from '@shared/view-options'
import type { ArchivedProject, Project } from '@shared/types'
import { getDatabase, getSqlite } from './database'
import { logChange, newId, nextOrder, nowIso } from './helpers'
import { getProjectBundle, getProjectSnapshot, type ProjectSnapshot } from './project-snapshots'
import { projects } from './schema'
import { AppError } from '@shared/errors'
import { MAX_PROJECT_LEVELS, projectMoveProblem, type ProjectNodeLike } from '@shared/project-tree'

function toProject(row: typeof projects.$inferSelect): Project {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    parentId: row.parentId,
    childOrder: row.childOrder,
    isFavorite: row.isFavorite,
    viewStyle: isViewLayout(row.viewStyle) ? row.viewStyle : 'list',
    description: row.description,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}

export function listProjects(): Project[] {
  return getDatabase()
    .select()
    .from(projects)
    .where(and(isNull(projects.deletedAt), isNull(projects.archivedAt)))
    .orderBy(asc(projects.childOrder), asc(projects.createdAt))
    .all()
    .map(toProject)
}

export function listArchivedProjects(): ArchivedProject[] {
  return getDatabase()
    .select()
    .from(projects)
    .where(and(isNull(projects.deletedAt), isNotNull(projects.archivedAt)))
    .orderBy(desc(projects.archivedAt), asc(projects.childOrder))
    .all()
    .map((row) => ({
      ...toProject(row),
      archivedAt: row.archivedAt as string
    }))
}

export function getProject(id: string): Project | null {
  const row = getDatabase()
    .select()
    .from(projects)
    .where(and(eq(projects.id, id), isNull(projects.deletedAt)))
    .get()
  return row ? toProject(row) : null
}

/**
 * Checks `parentId` as the new parent of `id` (null for a project being
 * created): the parent must be active, without cycles, and the subtree must
 * fit in three levels (plan E16, decision 8).
 */
function assertProjectParent(
  id: string | null,
  parentId: string | null,
  projects: readonly ProjectNodeLike[] = listProjects()
): void {
  const problem = projectMoveProblem(projects, id, parentId)
  if (problem === 'parentNotFound') {
    throw new AppError('project.parentNotFound', 'O projeto pai não foi encontrado')
  }
  if (problem === 'cycle') {
    throw new AppError('project.cycle', 'Um projeto não pode ficar dentro de um dos seus subprojetos')
  }
  if (problem === 'tooDeep') {
    throw new AppError('project.tooDeep', `Os subprojetos vão até ${MAX_PROJECT_LEVELS - 1} níveis abaixo do projeto`)
  }
}

/**
 * Ids of every project under `id` that is not deleted (archived ones
 * included), from the database: the tree the cascades act on.
 */
export function projectSubtreeIds(id: string): string[] {
  return (
    getSqlite()
      .prepare(
        `WITH RECURSIVE subtree(id, depth) AS (
           SELECT id, 0 FROM projects WHERE parent_id = ? AND deleted_at IS NULL
           UNION
           SELECT p.id, subtree.depth + 1 FROM projects p JOIN subtree ON p.parent_id = subtree.id
           WHERE p.deleted_at IS NULL AND subtree.depth < 16
         )
         SELECT id FROM subtree`
      )
      .all(id) as Array<{ id: string }>
  )
    .map((row) => row.id)
    .filter((childId) => childId !== id)
}

export function createProject(input: CreateProjectInput): Project {
  const name = input.name.trim()
  if (!name) throw new Error('O nome do projeto é obrigatório')
  if (input.parentId) assertProjectParent(null, input.parentId)

  const connection = getSqlite()
  const db = getDatabase()
  const id = newId()
  const timestamp = nowIso()
  const order = input.childOrder ?? nextOrder(connection, 'projects', 'child_order')

  db.insert(projects)
    .values({
      id,
      name,
      color: input.color ?? 'charcoal',
      parentId: input.parentId ?? null,
      childOrder: order,
      isFavorite: false,
      viewStyle: input.viewStyle ?? 'list',
      description: input.description?.trim() ?? '',
      createdAt: timestamp,
      updatedAt: timestamp
    })
    .run()

  const created = getProject(id)
  if (!created) throw new Error('Falha ao criar o projeto')
  const snapshot = getProjectSnapshot(id)
  logChange(connection, 'project', id, 'create', {
    undoable: true,
    entity: 'project',
    action: 'create',
    label: 'Criar projeto',
    before: null,
    after: snapshot ? [{ project: snapshot, sections: [], tasks: [] }] : []
  })
  return created
}

export function updateProject(input: UpdateProjectInput): Project {
  const db = getDatabase()
  const current = getProject(input.id)
  if (!current) throw new AppError('project.notFound', 'Projeto não encontrado')
  const beforeSnapshot = getProjectSnapshot(input.id)
  const before = beforeSnapshot
    ? { project: beforeSnapshot, sections: [], tasks: [] }
    : null

  const patch: Partial<typeof projects.$inferInsert> = { updatedAt: nowIso() }
  if (input.name !== undefined) {
    const name = input.name.trim()
    if (!name) throw new Error('O nome do projeto é obrigatório')
    patch.name = name
  }
  if (input.color !== undefined) patch.color = input.color
  if (input.isFavorite !== undefined) patch.isFavorite = input.isFavorite
  if (input.viewStyle !== undefined) patch.viewStyle = input.viewStyle
  if (input.description !== undefined) patch.description = input.description.trim()
  if (input.childOrder !== undefined) patch.childOrder = input.childOrder
  const newParentId = input.parentId === undefined ? current.parentId : input.parentId
  const moving = newParentId !== current.parentId
  if (moving) {
    assertProjectParent(input.id, newParentId)
    patch.parentId = newParentId
    // Last among its new siblings, unless the caller chose the place.
    if (input.childOrder === undefined) {
      patch.childOrder = nextOrder(getSqlite(), 'projects', 'child_order')
    }
  }
  const onlyMoved =
    moving &&
    [input.name, input.color, input.isFavorite, input.viewStyle, input.description].every((value) => value === undefined)
  // The layout is how the project is shown, not a change to undo (E17d):
  // no history entry, so it does not clear the redo stack either.
  const onlyViewStyle =
    input.viewStyle !== undefined &&
    !moving &&
    [input.name, input.color, input.isFavorite, input.childOrder, input.description].every((value) => value === undefined)

  db.update(projects).set(patch).where(eq(projects.id, input.id)).run()
  if (onlyViewStyle) {
    const updated = getProject(input.id)
    if (!updated) throw new AppError('project.notFound', 'Projeto não encontrado')
    return updated
  }

  const updated = getProject(input.id)
  if (!updated) throw new AppError('project.notFound', 'Projeto não encontrado')
  const afterSnapshot = getProjectSnapshot(input.id)
  const after = afterSnapshot
    ? { project: afterSnapshot, sections: [], tasks: [] }
    : null
  logChange(getSqlite(), 'project', input.id, 'update', {
    undoable: true,
    entity: 'project',
    action: onlyMoved ? 'move' : 'update',
    label: onlyMoved ? 'Mover projeto' : 'Editar projeto',
    before: before ? [before] : null,
    after: after ? [after] : null
  })
  return updated
}

export function reorderProjects(input: ReorderProjectsInput): Project[] {
  const connection = getSqlite()
  const db = getDatabase()
  const timestamp = nowIso()

  // A drop can also change the parent (tree drag in the sidebar). Every
  // move is checked against the final tree, before anything is written.
  const moves = input.items.filter((item) => item.parentId !== undefined)
  if (moves.length > 0) {
    const current = listProjects()
    const finalTree = current.map((project) => {
      const item = moves.find((move) => move.id === project.id)
      return item ? { ...project, parentId: item.parentId ?? null } : project
    })
    for (const item of moves) {
      const before = current.find((project) => project.id === item.id)
      if (!before) throw new AppError('project.notFound', 'Projeto não encontrado')
      if ((item.parentId ?? null) === before.parentId) continue
      assertProjectParent(
        item.id,
        item.parentId ?? null,
        finalTree.map((project) => (project.id === item.id ? { ...project, parentId: null } : project))
      )
    }
  }
  const beforeById = new Map(
    input.items
      .map((item) => getProjectSnapshot(item.id))
      .filter((snapshot): snapshot is NonNullable<typeof snapshot> => snapshot !== null)
      .map((snapshot) => [snapshot.id, snapshot])
  )

  const run = connection.transaction(() => {
    for (const item of input.items) {
      db.update(projects)
        .set({
          childOrder: item.childOrder,
          ...(item.parentId !== undefined ? { parentId: item.parentId ?? null } : {}),
          updatedAt: timestamp
        })
        .where(eq(projects.id, item.id))
        .run()
    }
  })
  run()

  const before: ProjectSnapshot[] = []
  const after: ProjectSnapshot[] = []
  for (const snapshot of beforeById.values()) {
    const current = getProjectSnapshot(snapshot.id)
    if (
      !current ||
      (current.childOrder === snapshot.childOrder && current.parentId === snapshot.parentId)
    ) {
      continue
    }
    before.push(snapshot)
    after.push(current)
  }
  if (before.length > 0) {
    const moved = before.some((snapshot, index) => snapshot.parentId !== after[index].parentId)
    logChange(connection, 'project', before[0].id, 'update', {
      undoable: true,
      entity: 'project',
      action: moved ? 'move' : 'reorder',
      label: moved ? 'Mover projeto' : 'Reordenar projetos',
      before: before.map((project) => ({ project, sections: [], tasks: [] })),
      after: after.map((project) => ({ project, sections: [], tasks: [] }))
    })
  }

  return listProjects()
}

/**
 * Deletes the project and its subprojects (archived ones included), with
 * their sections and tasks, as one undo step (plan E16c).
 */
export function deleteProject(id: string): void {
  const connection = getSqlite()
  const timestamp = nowIso()
  const ids = [id, ...projectSubtreeIds(id)]
  const before = ids
    .map((projectId) => getProjectBundle(projectId))
    .filter((bundle): bundle is NonNullable<typeof bundle> => bundle !== null)

  const deleteTasks = connection.prepare(
    `UPDATE tasks
     SET deleted_at = ?, updated_at = ?
     WHERE deleted_at IS NULL
       AND (project_id = ? OR section_id IN (SELECT id FROM sections WHERE project_id = ?))`
  )
  const deleteSections = connection.prepare(
    'UPDATE sections SET deleted_at = ?, updated_at = ? WHERE project_id = ? AND deleted_at IS NULL'
  )
  const deleteOne = connection.prepare(
    'UPDATE projects SET deleted_at = ?, updated_at = ? WHERE id = ?'
  )
  const run = connection.transaction(() => {
    for (const projectId of ids) {
      deleteTasks.run(timestamp, timestamp, projectId, projectId)
      deleteSections.run(timestamp, timestamp, projectId)
      deleteOne.run(timestamp, timestamp, projectId)
    }
  })
  run()

  logChange(connection, 'project', id, 'delete', {
    undoable: true,
    entity: 'project',
    action: 'delete',
    label: 'Excluir projeto',
    before: before.length > 0 ? before : null,
    after: null
  })
}
