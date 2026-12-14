import { and, asc, eq, isNull } from 'drizzle-orm'
import type { CreateFilterInput, ReorderFiltersInput, UpdateFilterInput } from '@shared/api'
import type { Filter } from '@shared/types'
import { getDatabase, getSqlite } from './database'
import { newId, nextOrder, nowIso } from './helpers'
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
    .orderBy(asc(filters.filterOrder), asc(filters.createdAt))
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
  const name = input.name.trim()
  const query = input.query.trim()
  if (!name) throw new Error('O nome do filtro é obrigatório')
  if (!query) throw new Error('A consulta do filtro é obrigatória')

  const connection = getSqlite()
  const id = newId()
  const timestamp = nowIso()
  const order = nextOrder(connection, 'filters', 'filter_order')

  getDatabase()
    .insert(filters)
    .values({
      id,
      name,
      query,
      color: input.color ?? 'charcoal',
      filterOrder: order,
      isFavorite: input.isFavorite ?? false,
      createdAt: timestamp,
      updatedAt: timestamp
    })
    .run()

  logRows('filter', id, 'create', 'filter.create', [], readRows('filter', [id], connection), connection)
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
