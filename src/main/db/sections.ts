import { and, asc, eq, isNull } from 'drizzle-orm'
import type {
  CreateSectionInput,
  ReorderSectionsInput,
  UpdateSectionInput
} from '@shared/api'
import type { Section } from '@shared/types'
import { getDatabase, getSqlite } from './database'
import { logChange, newId, nextOrder, nowIso } from './helpers'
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
    .where(isNull(sections.deletedAt))
    .orderBy(asc(sections.sectionOrder), asc(sections.createdAt))
    .all()
    .map(toSection)
}

export function getSection(id: string): Section | null {
  const row = getDatabase()
    .select()
    .from(sections)
    .where(and(eq(sections.id, id), isNull(sections.deletedAt)))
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

  logChange(connection, 'section', id, 'create', { name, projectId: input.projectId })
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

  getDatabase().update(sections).set(patch).where(eq(sections.id, input.id)).run()
  logChange(getSqlite(), 'section', input.id, 'update', input)

  const updated = getSection(input.id)
  if (!updated) throw new AppError('section.notFound', 'Seção não encontrada')
  return updated
}

export function reorderSections(input: ReorderSectionsInput): Section[] {
  const connection = getSqlite()
  const db = getDatabase()
  const timestamp = nowIso()

  const run = connection.transaction(() => {
    for (const item of input.items) {
      db.update(sections)
        .set({ sectionOrder: item.sectionOrder, updatedAt: timestamp })
        .where(eq(sections.id, item.id))
        .run()
      logChange(connection, 'section', item.id, 'update', {
        sectionOrder: item.sectionOrder
      })
    }
  })
  run()

  return listSections()
}

export function deleteSection(id: string): void {
  const connection = getSqlite()
  const timestamp = nowIso()
  connection
    .prepare('UPDATE tasks SET section_id = NULL, updated_at = ? WHERE section_id = ?')
    .run(timestamp, id)
  connection
    .prepare('UPDATE sections SET deleted_at = ?, updated_at = ? WHERE id = ?')
    .run(timestamp, timestamp, id)
  logChange(connection, 'section', id, 'delete', { id })
}
