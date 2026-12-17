import { and, asc, eq, isNull } from 'drizzle-orm'
import type {
  CreateSectionInput,
  ReorderSectionsInput,
  UpdateSectionInput
} from '@shared/api'
import type { Section } from '@shared/types'
import { getDatabase, getSqlite } from './database'
import { logChange, mutation, newId, nextOrder, nowIso } from './helpers'
import { logRows, readRows } from './rows'
import { activeTaskFamilies, deleteTask, getTaskSnapshot, insertTaskCopies, withDescendants, type TaskSnapshot } from './tasks'
import { sections } from './schema'
import { AppError } from '@shared/errors'

function toSection(row: typeof sections.$inferSelect): Section {
  return {
    id: row.id,
    projectId: row.projectId,
    name: row.name,
    sectionOrder: row.sectionOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}

export function listSections(): Section[] {
  return getDatabase()
    .select()
    .from(sections)
    // Archived sections live in Arquivados (plan E25a).
    .where(and(isNull(sections.deletedAt), isNull(sections.archivedAt)))
    .orderBy(asc(sections.sectionOrder), asc(sections.createdAt))
    .all()
    .map(toSection)
}

export function getSection(id: string): Section | null {
  const row = getDatabase()
    .select()
    .from(sections)
    .where(and(eq(sections.id, id), isNull(sections.deletedAt), isNull(sections.archivedAt)))
    .get()
  return row ? toSection(row) : null
}

export function createSection(input: CreateSectionInput): Section {
  const name = input.name.trim()
  if (!name) throw new Error('O nome da seção é obrigatório')

  const connection = getSqlite()
  const id = newId()
  const timestamp = nowIso()
  const order = nextOrder(connection, 'sections', 'section_order', 'AND project_id = ?', [
    input.projectId
  ])

  getDatabase()
    .insert(sections)
    .values({
      id,
      projectId: input.projectId,
      name,
      sectionOrder: order,
      createdAt: timestamp,
      updatedAt: timestamp
    })
    .run()

  // Undoable (plan E24a): undo removes the new row.
  logRows('section', id, 'create', 'section.create', [], readRows('section', [id], connection), connection)
  const created = getSection(id)
  if (!created) throw new Error('Falha ao criar a seção')
  return created
}

export function updateSection(input: UpdateSectionInput): Section {
  const current = getSection(input.id)
  if (!current) throw new AppError('section.notFound', 'Seção não encontrada')

  const patch: Partial<typeof sections.$inferInsert> = { updatedAt: nowIso() }
  if (input.name !== undefined) {
    const name = input.name.trim()
    if (!name) throw new Error('O nome da seção é obrigatório')
    patch.name = name
  }
  if (input.sectionOrder !== undefined) patch.sectionOrder = input.sectionOrder

  const before = readRows('section', [input.id])
  getDatabase().update(sections).set(patch).where(eq(sections.id, input.id)).run()
  logRows('section', input.id, 'update', 'section.update', before, readRows('section', [input.id]))

  const updated = getSection(input.id)
  if (!updated) throw new AppError('section.notFound', 'Seção não encontrada')
  return updated
}

export function reorderSections(input: ReorderSectionsInput): Section[] {
  const connection = getSqlite()
  const db = getDatabase()
  const timestamp = nowIso()

  const ids = input.items.map((item) => item.id)
  const run = connection.transaction(() => {
    const before = readRows('section', ids, connection)
    for (const item of input.items) {
      db.update(sections)
        .set({ sectionOrder: item.sectionOrder, updatedAt: timestamp })
        .where(eq(sections.id, item.id))
        .run()
    }
    // One undo step for the whole new order (plan E24a).
    if (ids.length > 0) logRows('section', ids[0], 'reorder', 'section.reorder', before, readRows('section', ids, connection), connection)
  })
  run()

  return listSections()
}

/**
 * Deletes the section with its tasks, as in the original (plan E24a); one
 * undo step brings both back (the original does not undo this).
 */
export function deleteSection(id: string): void {
  mutation('section.delete', () => {
    const connection = getSqlite()
    const roots = connection
      .prepare(
        `SELECT id FROM tasks t
         WHERE t.section_id = ? AND t.deleted_at IS NULL AND t.archived_at IS NULL
           AND (t.parent_id IS NULL OR NOT EXISTS (
             SELECT 1 FROM tasks p WHERE p.id = t.parent_id AND p.section_id = t.section_id
           ))`
      )
      .all(id) as Array<{ id: string }>
    for (const root of roots) deleteTask(root.id)

    const before = readRows('section', [id], connection)
    const timestamp = nowIso()
    connection.prepare('UPDATE sections SET deleted_at = ?, updated_at = ? WHERE id = ?').run(timestamp, timestamp, id)
    logRows('section', id, 'delete', 'section.delete', before, readRows('section', [id], connection), connection)
  })
}

/**
 * Moves the section to the end of another project with its tasks and their
 * subtasks (plan E25b), as one undo step.
 */
export function moveSection(id: string, projectId: string, expectedProjectId?: string): Section {
  return mutation('section.move', () => {
    const connection = getSqlite()
    const section = readRows('section', [id], connection)[0]
    if (!section || section.deleted_at || section.archived_at) throw new AppError('section.notFound', 'Seção não encontrada')
    if (expectedProjectId !== undefined && section.project_id !== expectedProjectId) {
      throw new AppError('section.editConflict', 'A seção mudou de projeto')
    }
    if (section.project_id === projectId) throw new AppError('section.sameProject', 'A seção já está neste projeto')
    const active = connection.prepare('SELECT id FROM projects WHERE id = ? AND deleted_at IS NULL AND archived_at IS NULL')
    if (!active.get(section.project_id) || !active.get(projectId)) {
      throw new AppError('project.notFound', 'Projeto não encontrado')
    }

    const roots = (
      connection.prepare('SELECT id FROM tasks WHERE section_id = ? AND deleted_at IS NULL').all(id) as Array<{ id: string }>
    ).map((row) => row.id)
    const ids = [...withDescendants(roots)]
    const before = ids.map((taskId) => getTaskSnapshot(taskId)).filter((snapshot): snapshot is TaskSnapshot => snapshot !== null)
    const timestamp = nowIso()
    const order = nextOrder(connection, 'sections', 'section_order', 'AND project_id = ?', [projectId])
    connection
      .prepare('UPDATE sections SET project_id = ?, section_order = ?, updated_at = ? WHERE id = ?')
      .run(projectId, order, timestamp, id)
    const moveTask = connection.prepare('UPDATE tasks SET project_id = ?, section_id = ?, updated_at = ? WHERE id = ?')
    for (const taskId of ids) moveTask.run(projectId, id, timestamp, taskId)
    if (before.length > 0) {
      logChange(connection, 'task', before[0].id, 'update', {
        undoable: true,
        action: 'update',
        label: 'Mover seção',
        before,
        after: ids.map((taskId) => getTaskSnapshot(taskId)).filter((snapshot): snapshot is TaskSnapshot => snapshot !== null)
      })
    }
    logRows('section', id, 'update', 'section.move', [section], readRows('section', [id], connection), connection)
    const moved = getSection(id)
    if (!moved) throw new AppError('section.notFound', 'Seção não encontrada')
    return moved
  })
}

/**
 * Duplicates the section as the original does (plan E25d): "Cópia de
 * <nome>" right below it, with its active tasks and subtasks; one undo step.
 */
export function duplicateSection(id: string): Section {
  return mutation('section.duplicate', () => {
    const source = getSection(id)
    if (!source) throw new AppError('section.notFound', 'Seção não encontrada')
    const connection = getSqlite()
    const timestamp = nowIso()
    const next = connection
      .prepare(
        `SELECT MIN(section_order) AS next FROM sections
          WHERE deleted_at IS NULL AND archived_at IS NULL AND project_id = ? AND section_order > ?`
      )
      .get(source.projectId, source.sectionOrder) as { next: number | null }
    const order = next.next === null ? source.sectionOrder + 1 : (source.sectionOrder + next.next) / 2
    const copyId = newId()
    getDatabase()
      .insert(sections)
      .values({ id: copyId, projectId: source.projectId, name: `Cópia de ${source.name}`, sectionOrder: order, createdAt: timestamp, updatedAt: timestamp })
      .run()
    logRows('section', copyId, 'create', 'section.duplicate', [], readRows('section', [copyId], connection), connection)

    const roots = (
      connection
        .prepare(
          `SELECT t.id FROM tasks t
            WHERE t.section_id = ? AND t.deleted_at IS NULL AND t.archived_at IS NULL AND t.is_completed = 0
              AND (t.parent_id IS NULL OR NOT EXISTS (SELECT 1 FROM tasks p WHERE p.id = t.parent_id AND p.section_id = t.section_id))`
        )
        .all(id) as Array<{ id: string }>
    ).map((row) => row.id)
    const family = activeTaskFamilies(roots)
    const ids = new Map(family.map((item) => [item.id, newId()]))
    insertTaskCopies(family, ids, timestamp, (item) => ({
      projectId: source.projectId,
      sectionId: copyId,
      parentId: item.parentId ? (ids.get(item.parentId) ?? null) : null,
      childOrder: item.childOrder
    }))
    if (ids.size > 0) {
      logChange(connection, 'task', [...ids.values()][0], 'create', {
        undoable: true,
        action: 'create',
        label: 'Duplicar seção',
        before: null,
        after: [...ids.values()].map((taskId) => getTaskSnapshot(taskId)).filter((item): item is TaskSnapshot => item !== null)
      })
    }
    const copy = getSection(copyId)
    if (!copy) throw new AppError('section.notFound', 'Seção não encontrada')
    return copy
  })
}
