import { randomUUID } from 'node:crypto'
import type Database from 'better-sqlite3'

export function nowIso(): string {
  return new Date().toISOString()
}

export function newId(): string {
  return randomUUID()
}

export function logChange(
  connection: Database.Database,
  entityType: string,
  entityId: string,
  operation: 'create' | 'update' | 'delete',
  payload: unknown
): string {
  const id = newId()
  connection
    .prepare(
      `INSERT INTO change_log (id, entity_type, entity_id, operation, payload, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(id, entityType, entityId, operation, JSON.stringify(payload), nowIso())

  // Any new task action invalidates the redo stack. Non-task actions do not
  // participate in task undo/redo.
  if (entityType === 'task') {
    connection
      .prepare(
        "UPDATE change_log SET undone_at = 'discarded' WHERE undone_at IS NOT NULL AND undone_at != 'discarded'"
      )
      .run()
  }

  return id
}

export function nextOrder(
  connection: Database.Database,
  table: 'projects' | 'sections' | 'tasks' | 'labels' | 'filters',
  column: 'child_order' | 'section_order' | 'label_order' | 'filter_order',
  where = '',
  params: unknown[] = []
): number {
  const row = connection
    .prepare(
      `SELECT COALESCE(MAX(${column}), 0) AS max_order FROM ${table} WHERE deleted_at IS NULL ${where}`
    )
    .get(...params) as { max_order: number } | undefined
  return (row?.max_order ?? 0) + 1
}

const LABEL_COLORS = [
  'charcoal',
  'red',
  'orange',
  'yellow',
  'olive',
  'green',
  'teal',
  'blue',
  'violet',
  'purple',
  'magenta',
  'pink'
]

export function pickLabelColor(index: number): string {
  return LABEL_COLORS[index % LABEL_COLORS.length]
}
