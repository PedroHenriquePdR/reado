import { and, asc, eq, isNull } from 'drizzle-orm'
import type { CreateFilterInput, ReorderFiltersInput, UpdateFilterInput } from '@shared/api'
import type { Translator } from '@shared/i18n'
import { LIMITS, splitPastedTitle } from '@shared/limits'
import type { Filter } from '@shared/types'
import { getDatabase, getSqlite } from './database'
import { mutation, newId, nextOrder, nowIso } from './helpers'
import { filters } from './schema'
import { AppError } from '@shared/errors'
import { logRows, readRows } from './rows'

function toFilter(row: typeof filters.$inferSelect): Filter {
  return {
    id: row.id,
    name: row.name,
    query: row.query,
    description: row.description,
    color: row.color,
    filterOrder: row.filterOrder,
    isFavorite: row.isFavorite,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}

export function listFilters(): Filter[] {
  return getDatabase()
    .select()
    .from(filters)
    .where(isNull(filters.deletedAt))
    .orderBy(asc(filters.filterOrder), asc(filters.createdAt), asc(filters.id))
    .all()
    .map(toFilter)
}

export function getFilter(id: string): Filter | null {
  const row = getDatabase()
    .select()
    .from(filters)
    .where(and(eq(filters.id, id), isNull(filters.deletedAt)))
    .get()
  return row ? toFilter(row) : null
}

export function createFilter(input: CreateFilterInput): Filter {
  return mutation('filter.create', () => insertFilter(input, 'filter.create'), { count: 1 })
}

export function duplicateFilter(id: string, t: Translator): Filter {
  return mutation('filter.duplicate', () => {
    const source = getFilter(id)
    if (!source) throw new AppError('filter.notFound', 'Filtro não encontrado')
    // An older backup may have a query that can no longer be entered.
    // Shortening its text would change which tasks the copy finds.
    if (!source.query.trim() || source.query.length > LIMITS.filterQuery) {
      throw new AppError('filter.invalidCopy', 'Revise a consulta antes de duplicar o filtro')
    }
    const { title } = splitPastedTitle({
      value: '', start: 0, end: 0, pasted: t('filters.copyName', { name: source.name }), limit: LIMITS.name
    })
    return insertFilter({
      name: title, query: source.query, color: source.color,
      placement: { id, position: 'below', expectedOrder: source.filterOrder }
    }, 'filter.duplicate', source.description)
  }, { count: 1 })
}

function insertion(input: CreateFilterInput): { order: number; reindex: string[] } {
  const anchor = input.placement
  if (!anchor) return { order: nextOrder(getSqlite(), 'filters', 'filter_order'), reindex: [] }
  const items = listFilters()
  const index = items.findIndex(item => item.id === anchor.id)
  if (index < 0) throw new AppError('filter.notFound', 'Filtro não encontrado')
  if (items[index].filterOrder !== anchor.expectedOrder) {
    throw new AppError('savedItem.editConflict', 'A posição do filtro mudou')
  }
  const slot = index + (anchor.position === 'below' ? 1 : 0)
  const left = items[slot - 1]?.filterOrder
  const right = items[slot]?.filterOrder
  const order = left === undefined ? right - 1 : right === undefined ? left + 1 : left / 2 + right / 2
  if (Number.isFinite(order) && (left === undefined || order > left) && (right === undefined || order < right)) {
    return { order, reindex: [] }
  }
  // Equal or adjacent floating-point orders. Leave one gap in the same
  // order as the list, keeping the original rows for an exact undo.
  return { order: slot * 2 + 1, reindex: items.map(item => item.id) }
}

function insertFilter(input: CreateFilterInput, action: 'filter.create' | 'filter.duplicate', description = ''): Filter {
  const name = input.name.trim()
  const query = action === 'filter.duplicate' ? input.query : input.query.trim()
  if (!name) throw new Error('O nome do filtro é obrigatório')
  if (!query) throw new Error('A consulta do filtro é obrigatória')

  const connection = getSqlite()
  const id = newId()
  const timestamp = nowIso()
  const { order, reindex } = insertion(input)
  const before = readRows('filter', reindex, connection)
  if (reindex.length) {
    const update = connection.prepare('UPDATE filters SET filter_order = ?, updated_at = ? WHERE id = ?')
    reindex.forEach((key, index) => update.run((index + 1) * 2, timestamp, key))
  }

  getDatabase()
    .insert(filters)
    .values({
      id,
      name,
      query,
      description,
      color: input.color ?? 'charcoal',
      filterOrder: order,
      isFavorite: input.isFavorite ?? false,
      createdAt: timestamp,
      updatedAt: timestamp
    })
    .run()

  logRows('filter', id, 'create', action, before, readRows('filter', [...reindex, id], connection), connection)
  const created = getFilter(id)
  if (!created) throw new Error('Falha ao criar o filtro')
  return created
}

export function updateFilter(input: UpdateFilterInput): Filter {
  const current = getFilter(input.id)
  if (!current) throw new AppError('filter.notFound', 'Filtro não encontrado')
  const { expected } = input
  if (expected && (expected.name !== current.name || expected.color !== current.color ||
      expected.isFavorite !== current.isFavorite || expected.query !== current.query)) {
    throw new AppError('savedItem.editConflict', 'O item mudou durante a edição')
  }

  const patch: Partial<typeof filters.$inferInsert> = { updatedAt: nowIso() }
  if (input.name !== undefined) {
    const name = input.name.trim()
    if (!name) throw new Error('O nome do filtro é obrigatório')
    patch.name = name
  }
  if (input.query !== undefined) {
    const query = input.query.trim()
    if (!query) throw new Error('A consulta do filtro é obrigatória')
    patch.query = query
  }
  if (input.color !== undefined) patch.color = input.color
  if (input.isFavorite !== undefined) patch.isFavorite = input.isFavorite
  if (input.description !== undefined) patch.description = input.description.trim()

  const before = readRows('filter', [input.id])
  getDatabase().update(filters).set(patch).where(eq(filters.id, input.id)).run()
  // Editing, favoriting: one undo step each (plan E24b).
  logRows('filter', input.id, 'update', 'filter.update', before, readRows('filter', [input.id]))

  const updated = getFilter(input.id)
  if (!updated) throw new AppError('filter.notFound', 'Filtro não encontrado')
  return updated
}

/** New order of the filters (sidebar drag, plan E18b), one undo step (E24b). */
export function reorderFilters(input: ReorderFiltersInput): Filter[] {
  const connection = getSqlite()
  const timestamp = nowIso()
  const update = connection.prepare(
    'UPDATE filters SET filter_order = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL'
  )
  const ids = input.items.map((item) => item.id)
  const run = connection.transaction(() => {
    const before = readRows('filter', ids, connection)
    for (const item of input.items) update.run(item.filterOrder, timestamp, item.id)
    if (ids.length > 0) logRows('filter', ids[0], 'reorder', 'filter.reorder', before, readRows('filter', ids, connection), connection)
  })
  run()
  return listFilters()
}

export function deleteFilter(id: string): void {
  const connection = getSqlite()
  const timestamp = nowIso()
  const before = readRows('filter', [id], connection)
  connection
    .prepare('UPDATE filters SET deleted_at = ?, updated_at = ? WHERE id = ?')
    .run(timestamp, timestamp, id)
  logRows('filter', id, 'delete', 'filter.delete', before, readRows('filter', [id], connection), connection)
}
