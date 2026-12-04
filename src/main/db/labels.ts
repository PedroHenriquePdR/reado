import { and, asc, eq, isNull, sql } from 'drizzle-orm'
import type { CreateLabelInput, UpdateLabelInput } from '@shared/api'
import type { Label } from '@shared/types'
import { getDatabase, getSqlite } from './database'
import { logChange, newId, nextOrder, nowIso, pickLabelColor } from './helpers'
import { labels } from './schema'

function toLabel(row: typeof labels.$inferSelect): Label {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    isFavorite: row.isFavorite,
    labelOrder: row.labelOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}

export function listLabels(): Label[] {
  return getDatabase()
    .select()
    .from(labels)
    .where(isNull(labels.deletedAt))
    .orderBy(asc(labels.labelOrder), asc(labels.name))
    .all()
    .map(toLabel)
}

export function getLabel(id: string): Label | null {
  const row = getDatabase()
    .select()
    .from(labels)
    .where(and(eq(labels.id, id), isNull(labels.deletedAt)))
    .get()
  return row ? toLabel(row) : null
}

export function findLabelByName(name: string): Label | null {
  const row = getDatabase()
    .select()
    .from(labels)
    .where(and(isNull(labels.deletedAt), sql`lower(${labels.name}) = lower(${name})`))
    .get()
  return row ? toLabel(row) : null
}

export function ensureLabel(name: string): Label {
  const normalized = name.trim()
  if (!normalized) throw new Error('O nome da etiqueta é obrigatório')

  const existing = findLabelByName(normalized)
  if (existing) return existing

  const connection = getSqlite()
  const id = newId()
  const timestamp = nowIso()
  const order = nextOrder(connection, 'labels', 'label_order')
  const color = pickLabelColor(listLabels().length)

  getDatabase()
    .insert(labels)
    .values({
      id,
      name: normalized,
      color,
      isFavorite: false,
      labelOrder: order,
      createdAt: timestamp,
      updatedAt: timestamp
    })
    .run()

  logChange(connection, 'label', id, 'create', { name: normalized })
  const created = getLabel(id)
  if (!created) throw new Error('Falha ao criar a etiqueta')
  return created
}

export function createLabel(input: CreateLabelInput): Label {
  const name = input.name.trim()
  if (!name) throw new Error('O nome da etiqueta é obrigatório')
  if (findLabelByName(name)) throw new Error('Já existe uma etiqueta com esse nome')

  const connection = getSqlite()
  const id = newId()
  const timestamp = nowIso()
  const order = nextOrder(connection, 'labels', 'label_order')

  getDatabase()
    .insert(labels)
    .values({
      id,
      name,
      color: input.color ?? pickLabelColor(listLabels().length),
      isFavorite: false,
      labelOrder: order,
      createdAt: timestamp,
      updatedAt: timestamp
    })
    .run()

  logChange(connection, 'label', id, 'create', { name })
  const created = getLabel(id)
  if (!created) throw new Error('Falha ao criar a etiqueta')
  return created
}

export function updateLabel(input: UpdateLabelInput): Label {
  const current = getLabel(input.id)
  if (!current) throw new Error('Etiqueta não encontrada')

  const patch: Partial<typeof labels.$inferInsert> = { updatedAt: nowIso() }
  if (input.name !== undefined) {
    const name = input.name.trim()
    if (!name) throw new Error('O nome da etiqueta é obrigatório')
    const duplicate = findLabelByName(name)
    if (duplicate && duplicate.id !== input.id) {
      throw new Error('Já existe uma etiqueta com esse nome')
    }
    patch.name = name
  }
  if (input.color !== undefined) patch.color = input.color
  if (input.isFavorite !== undefined) patch.isFavorite = input.isFavorite

  getDatabase().update(labels).set(patch).where(eq(labels.id, input.id)).run()
  logChange(getSqlite(), 'label', input.id, 'update', input)

  const updated = getLabel(input.id)
  if (!updated) throw new Error('Etiqueta não encontrada')
  return updated
}

export function deleteLabel(id: string): void {
  const connection = getSqlite()
  connection.prepare('DELETE FROM task_labels WHERE label_id = ?').run(id)
  connection.prepare('DELETE FROM labels WHERE id = ?').run(id)
  logChange(connection, 'label', id, 'delete', { id })
}
