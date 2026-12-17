import type Database from 'better-sqlite3'
import { getSqlite } from './database'
import { logChange, nowIso } from './helpers'

/**
 * Undo for tables whose rows are written back whole (plan E24): sections,
 * filters, reminders and templates. A step keeps the rows as they were
 * before and after; undo writes `before` back and removes what only `after`
 * had (a creation), redo does the opposite.
 */
export type RowEntity = 'section' | 'filter' | 'reminder' | 'template'
export type Row = Record<string, unknown> & { id: string }

const TABLES: Record<RowEntity, string> = {
  section: 'sections',
  filter: 'filters',
  reminder: 'reminders',
  template: 'templates'
}

export function rowTable(entity: RowEntity): string {
  return TABLES[entity]
}

/** The rows of `ids`, as stored (snake_case columns). */
export function readRows(entity: RowEntity, ids: string[], connection: Database.Database = getSqlite()): Row[] {
  if (ids.length === 0) return []
  const marks = ids.map(() => '?').join(', ')
  return connection.prepare(`SELECT * FROM ${TABLES[entity]} WHERE id IN (${marks})`).all(...ids) as Row[]
}

function columnsOf(connection: Database.Database, table: string): Set<string> {
  return new Set((connection.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((column) => column.name))
}

/**
 * Writes `rows` back over the current ones and removes the rows of `remove`.
 * Columns the table no longer has (or does not have yet) are ignored, so a
 * step recorded by another version still applies.
 */
export function writeRows(entity: RowEntity, rows: Row[], remove: string[] = []): void {
  const connection = getSqlite()
  const table = TABLES[entity]
  const columns = columnsOf(connection, table)
  const run = connection.transaction(() => {
    connection.pragma('defer_foreign_keys = ON')
    for (const row of rows) {
      const keys = Object.keys(row).filter((key) => columns.has(key))
      const updates = keys.filter((key) => key !== 'id').map(key => {
        // A notification can fire between creation and undo. Restoring a
        // reminder at the same instant must not schedule that delivery again.
        if (entity === 'reminder' && key === 'fired_at') {
          return 'fired_at = CASE WHEN remind_at = excluded.remind_at THEN fired_at ELSE excluded.fired_at END'
        }
        return `${key} = excluded.${key}`
      })
      connection
        .prepare(
          `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})
           ON CONFLICT(id) DO UPDATE SET ${updates.join(', ')}`
        )
        .run(...keys.map((key) => row[key] as never))
    }
    for (const id of remove) {
      if (entity === 'reminder') {
        connection.prepare('UPDATE reminders SET deleted_at = ? WHERE id = ?').run(nowIso(), id)
        continue
      }
      // A task that reached the section by a step that cannot be undone
      // stays, out of the section (as the project does, E29.4).
      if (entity === 'section') {
        connection.prepare('UPDATE tasks SET section_id = NULL WHERE section_id = ?').run(id)
      }
      connection.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id)
    }
  })
  run()
}

/** Records an undoable change of rows of `entity` (one undo step, or part of a mutation). */
export function logRows(
  entity: RowEntity,
  entityId: string,
  action: 'create' | 'update' | 'delete' | 'reorder',
  label: string,
  before: Row[],
  after: Row[],
  connection: Database.Database = getSqlite()
): void {
  logChange(connection, entity, entityId, action === 'reorder' ? 'update' : action, {
    undoable: true,
    entity,
    action,
    label,
    before,
    after
  })
}
