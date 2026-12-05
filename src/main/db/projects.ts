import { and, asc, desc, eq, isNotNull, isNull } from 'drizzle-orm'
import type {
  CreateProjectInput,
  ReorderProjectsInput,
  UpdateProjectInput
} from '@shared/api'
import type { ArchivedProject, Project } from '@shared/types'
import { getDatabase, getSqlite } from './database'
import { logChange, newId, nextOrder, nowIso } from './helpers'
import { getProjectBundle, getProjectSnapshot } from './project-snapshots'
import { projects } from './schema'
import { AppError } from '@shared/errors'

function toProject(row: typeof projects.$inferSelect): Project {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    parentId: row.parentId,
    childOrder: row.childOrder,
    isFavorite: row.isFavorite,
    viewStyle: row.viewStyle === 'board' ? 'board' : 'list',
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

export function createProject(input: CreateProjectInput): Project {
  const name = input.name.trim()
  if (!name) throw new Error('O nome do projeto é obrigatório')

  const connection = getSqlite()
  const db = getDatabase()
  const id = newId()
  const timestamp = nowIso()
  const order = nextOrder(connection, 'projects', 'child_order')

  db.insert(projects)
    .values({
      id,
      name,
      color: input.color ?? 'charcoal',
      parentId: input.parentId ?? null,
      childOrder: order,
      isFavorite: false,
      viewStyle: input.viewStyle ?? 'list',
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
  if (input.childOrder !== undefined) patch.childOrder = input.childOrder

  db.update(projects).set(patch).where(eq(projects.id, input.id)).run()

  const updated = getProject(input.id)
  if (!updated) throw new AppError('project.notFound', 'Projeto não encontrado')
  const afterSnapshot = getProjectSnapshot(input.id)
  const after = afterSnapshot
    ? { project: afterSnapshot, sections: [], tasks: [] }
    : null
  logChange(getSqlite(), 'project', input.id, 'update', {
    undoable: true,
    entity: 'project',
    action: 'update',
    label: 'Editar projeto',
    before: before ? [before] : null,
    after: after ? [after] : null
  })
  return updated
}

export function reorderProjects(input: ReorderProjectsInput): Project[] {
  const connection = getSqlite()
  const db = getDatabase()
  const timestamp = nowIso()
  const beforeById = new Map(
    input.items
      .map((item) => getProjectSnapshot(item.id))
      .filter((snapshot): snapshot is NonNullable<typeof snapshot> => snapshot !== null)
      .map((snapshot) => [snapshot.id, snapshot])
  )

  const run = connection.transaction(() => {
    for (const item of input.items) {
      db.update(projects)
        .set({ childOrder: item.childOrder, updatedAt: timestamp })
        .where(eq(projects.id, item.id))
        .run()
    }
  })
  run()

  const before = []
  const after = []
  for (const snapshot of beforeById.values()) {
    const current = getProjectSnapshot(snapshot.id)
    if (!current || current.childOrder === snapshot.childOrder) continue
    before.push(snapshot)
    after.push(current)
  }
  if (before.length > 0) {
    logChange(connection, 'project', before[0].id, 'update', {
      undoable: true,
      entity: 'project',
      action: 'reorder',
      label: 'Reordenar projetos',
      before: before.map((project) => ({ project, sections: [], tasks: [] })),
      after: after.map((project) => ({ project, sections: [], tasks: [] }))
    })
  }

  return listProjects()
}

export function deleteProject(id: string): void {
  const connection = getSqlite()
  const timestamp = nowIso()
  const before = getProjectBundle(id)

  connection
    .prepare(
      `UPDATE tasks
       SET deleted_at = ?, updated_at = ?
       WHERE deleted_at IS NULL
         AND (project_id = ? OR section_id IN (SELECT id FROM sections WHERE project_id = ?))`
    )
    .run(timestamp, timestamp, id, id)
  connection
    .prepare('UPDATE sections SET deleted_at = ?, updated_at = ? WHERE project_id = ?')
    .run(timestamp, timestamp, id)
  connection
    .prepare('UPDATE projects SET deleted_at = ?, updated_at = ? WHERE id = ?')
    .run(timestamp, timestamp, id)

  logChange(connection, 'project', id, 'delete', {
    undoable: true,
    entity: 'project',
    action: 'delete',
    label: 'Excluir projeto',
    before: before ? [before] : null,
    after: null
  })
}
