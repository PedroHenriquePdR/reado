import { and, asc, desc, eq, isNotNull, isNull } from 'drizzle-orm'
import type {
  CreateProjectInput,
  ReorderProjectsInput,
  UpdateProjectInput
} from '@shared/api'
import type { ArchivedProject, Project } from '@shared/types'
import { getDatabase, getSqlite } from './database'
import { logChange, newId, nextOrder, nowIso } from './helpers'
import { projects } from './schema'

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

  logChange(connection, 'project', id, 'create', { name })
  const created = getProject(id)
  if (!created) throw new Error('Falha ao criar o projeto')
  return created
}

export function updateProject(input: UpdateProjectInput): Project {
  const db = getDatabase()
  const current = getProject(input.id)
  if (!current) throw new Error('Projeto não encontrado')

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
  logChange(getSqlite(), 'project', input.id, 'update', input)

  const updated = getProject(input.id)
  if (!updated) throw new Error('Projeto não encontrado')
  return updated
}

export function reorderProjects(input: ReorderProjectsInput): Project[] {
  const connection = getSqlite()
  const db = getDatabase()
  const timestamp = nowIso()

  const run = connection.transaction(() => {
    for (const item of input.items) {
      db.update(projects)
        .set({ childOrder: item.childOrder, updatedAt: timestamp })
        .where(eq(projects.id, item.id))
        .run()
      logChange(connection, 'project', item.id, 'update', {
        childOrder: item.childOrder
      })
    }
  })
  run()

  return listProjects()
}

export function deleteProject(id: string): void {
  const connection = getSqlite()
  const timestamp = nowIso()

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

  logChange(connection, 'project', id, 'delete', { id })
}
