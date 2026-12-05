import { and, asc, eq, isNull } from 'drizzle-orm'
import type { CreateFilterInput, ReorderFiltersInput, UpdateFilterInput } from '@shared/api'
import type { Filter } from '@shared/types'
import { getDatabase, getSqlite } from './database'
import { logChange, newId, nextOrder, nowIso } from './helpers'
import { filters } from './schema'
import { AppError } from '@shared/errors'

function toFilter(row: typeof filters.$inferSelect): Filter {
  return {
    id: row.id,
    name: row.name,
    query: row.query,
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
      isFavorite: false,
      createdAt: timestamp,
      updatedAt: timestamp
    })
    .run()

  logChange(connection, 'filter', id, 'create', { name, query })
  const created = getFilter(id)
  if (!created) throw new Error('Falha ao criar o filtro')
  return created
}

export function updateFilter(input: UpdateFilterInput): Filter {
  const current = getFilter(input.id)
  if (!current) throw new AppError('filter.notFound', 'Filtro não encontrado')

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

  getDatabase().update(filters).set(patch).where(eq(filters.id, input.id)).run()
  logChange(getSqlite(), 'filter', input.id, 'update', input)

  const updated = getFilter(input.id)
  if (!updated) throw new AppError('filter.notFound', 'Filtro não encontrado')
  return updated
}

/**
 * New order of the filters (sidebar drag, plan E18b). Filters are not
 * undoable yet (E24b, v0.6.0): the journal entry is informational and does
 * not touch the redo stack.
 */
export function reorderFilters(input: ReorderFiltersInput): Filter[] {
  const connection = getSqlite()
  const timestamp = nowIso()
  const update = connection.prepare(
    'UPDATE filters SET filter_order = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL'
  )
  const run = connection.transaction(() => {
    for (const item of input.items) update.run(item.filterOrder, timestamp, item.id)
  })
  run()
  logChange(connection, 'filter', input.items[0].id, 'update', { reorder: input.items })
  return listFilters()
}

export function deleteFilter(id: string): void {
  const connection = getSqlite()
  const timestamp = nowIso()
  connection
    .prepare('UPDATE filters SET deleted_at = ?, updated_at = ? WHERE id = ?')
    .run(timestamp, timestamp, id)
  logChange(connection, 'filter', id, 'delete', { id })
}
