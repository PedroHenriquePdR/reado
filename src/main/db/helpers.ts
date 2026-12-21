import { randomUUID } from 'node:crypto'
import type Database from 'better-sqlite3'
import { AppError } from '@shared/errors'
import { LIMITS } from '@shared/limits'
import type { OfficialColor } from '@shared/palette'
import {
  actionFromLegacyLabel,
  describeHistoryAction,
  UNDOABLE_ENTITY_TYPES
} from '@shared/history-actions'
import { getSqlite } from './database'
import { reconcileFocus } from './focus'
import { deriveActivity } from '../activity'
import { recordActivity } from './activity-log'

export function nowIso(): string {
  return new Date().toISOString()
}

export function newId(): string {
  return randomUUID()
}

type Operation = 'create' | 'update' | 'delete'

interface PendingEntry {
  entityType: string
  entityId: string
  operation: Operation
  payload: unknown
}

interface HistoryScope {
  /** null: derive the action from what was recorded (see atomic()). */
  action: string | null
  args: Record<string, unknown> | undefined
  entries: PendingEntry[]
  /** The selected tasks may share one snapshot, even for a large tree. */
  taskBatch: boolean
}

/** Active mutation() scope: change_log writes are collected, not written. */
let scope: HistoryScope | null = null

function isUndoablePayload(entityType: string, payload: unknown): boolean {
  return (
    UNDOABLE_ENTITY_TYPES.has(entityType) &&
    payload !== null &&
    typeof payload === 'object' &&
    (payload as { undoable?: unknown }).undoable === true
  )
}

/** Every write goes through here: one change_log row with the next `seq`. */
function writeEntry(
  connection: Database.Database,
  entry: PendingEntry & { action: string; args?: Record<string, unknown> },
  taskBatch = false
): string {
  const id = newId()
  const undoable = isUndoablePayload(entry.entityType, entry.payload)
  const payload = JSON.stringify(entry.payload)
  // The journal can prune even the newest step if it alone exceeds the
  // budget. Reject the action while SQLite can still roll back the batch.
  if (undoable && payload.length > HISTORY_MAX_PAYLOAD) {
    if (entry.action === 'filter.create' || entry.action === 'filter.duplicate') {
      throw new AppError('filter.undoLimit', 'Reordenar esses filtros ultrapassa o limite do histórico')
    }
    if (taskBatch || entry.action === 'task.duplicate' || entry.action === 'task.archive') {
      throw new AppError('task.undoLimit', 'Essa ação ultrapassa o limite do histórico. Selecione menos tarefas por vez.')
    }
  }
  const seq =
    ((connection.prepare('SELECT MAX(seq) AS seq FROM change_log').get() as { seq: number | null })
      .seq ?? 0) + 1
  connection
    .prepare(
      `INSERT INTO change_log (
         id, entity_type, entity_id, operation, payload, created_at,
         undoable, action, action_args, seq
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      entry.entityType,
      entry.entityId,
      entry.operation,
      payload,
      nowIso(),
      undoable ? 1 : 0,
      entry.action,
      entry.args ? JSON.stringify(entry.args) : null,
      seq
    )

  // Activity (plan E25e): the events this change makes.
  recordActivity(
    connection,
    deriveActivity(entry.entityType, entry.operation, entry.payload, entry.action, entry.entityId),
    nowIso()
  )

  // A new undoable action invalidates the redo stack. The partial index
  // change_log_redo_idx makes this proportional to the redo stack only.
  if (undoable) {
    connection
      .prepare(
        "UPDATE change_log SET undone_at = 'discarded' WHERE undone_at IS NOT NULL AND undone_at <> 'discarded'"
      )
      .run()
  }
  if (seq % HISTORY_PRUNE_EVERY === 0) pruneHistory(connection)
  return id
}

/**
 * Records a change. Inside a mutation() the entry is collected and the
 * whole action becomes a single change_log row (one undo step).
 */
export function logChange(
  connection: Database.Database,
  entityType: string,
  entityId: string,
  operation: Operation,
  payload: unknown
): string {
  if (scope) {
    scope.entries.push({ entityType, entityId, operation, payload })
    return ''
  }
  if (entityType === 'task' || entityType === 'project' || entityType === 'section') reconcileFocus(connection)
  const label = (payload as { label?: unknown } | null)?.label
  const count = payloadCount(payload)
  return writeEntry(connection, {
    entityType,
    entityId,
    operation,
    payload,
    action: actionFromLegacyLabel(label),
    args: count > 1 ? { count } : undefined
  })
}

/** How many records a snapshot payload touches (for "Arquivar tarefas"). */
function payloadCount(payload: unknown): number {
  if (payload === null || typeof payload !== 'object') return 1
  const { before, after } = payload as { before?: unknown; after?: unknown }
  return Math.max(
    Array.isArray(before) ? before.length : 0,
    Array.isArray(after) ? after.length : 0,
    1
  )
}

function derivedAction(entry: PendingEntry): string {
  return actionFromLegacyLabel((entry.payload as { label?: unknown } | null)?.label)
}

function flushScope(connection: Database.Database, own: HistoryScope): void {
  const undoable = own.entries.filter((entry) =>
    isUndoablePayload(entry.entityType, entry.payload)
  )
  for (const entry of own.entries) {
    if (undoable.includes(entry)) continue
    writeEntry(connection, { ...entry, action: derivedAction(entry) })
  }
  if (undoable.length === 0) return
  if (undoable.length === 1) {
    const count = payloadCount(undoable[0].payload)
    writeEntry(connection, {
      ...undoable[0],
      action: own.action ?? derivedAction(undoable[0]),
      args: own.args ?? (count > 1 ? { count } : undefined)
    }, own.taskBatch)
    return
  }
  const action = own.action ?? derivedAction(undoable[0])
  const args = own.args ?? { count: undoable.length }
  writeEntry(connection, {
    entityType: 'batch',
    entityId: undoable[0].entityId,
    operation: 'update',
    action,
    args,
    payload: {
      undoable: true,
      entity: 'batch',
      action,
      label: describeHistoryAction(action, args as { count?: number }),
      items: undoable.map((entry) => entry.payload)
    }
  }, own.taskBatch)
}

/**
 * Runs `fn` in one transaction and records everything it changes as a single
 * history entry with the given action code (e.g. 'task.complete' for a bulk
 * completion), so one Ctrl+Z undoes the whole action. Nested calls join the
 * outer action.
 */
export function mutation<T>(
  action: string | null,
  fn: () => T,
  args?: Record<string, unknown>,
  options?: { taskBatch: true }
): T {
  if (scope) {
    // Nested: join the outer action; an inner code names an anonymous outer one.
    if (scope.action === null) {
      if (options?.taskBatch) scope.taskBatch = true
      if (action !== null) {
        scope.action = action
        scope.args = args
      }
    }
    return fn()
  }
  const connection = getSqlite()
  const own: HistoryScope = { action, args, entries: [], taskBatch: !!options?.taskBatch }
  scope = own
  try {
    return connection.transaction(() => {
      const result = fn()
      // Close the scope before writing so writeEntry/prune run unscoped.
      scope = null
      reconcileFocus(connection)
      flushScope(connection, own)
      return result
    })()
  } finally {
    scope = null
  }
}

/**
 * Runs `fn` atomically (one transaction, one undo step) without naming the
 * action: the code comes from what `fn` records. Used for every IPC write.
 */
export function atomic<T>(fn: () => T): T {
  return mutation(null, fn)
}

/** Undo steps kept (the redo stack is never pruned). */
export const HISTORY_KEEP_UNDO = 500
/** Upper bound for the payloads of undo steps, in UTF-16 code units. */
export const HISTORY_MAX_PAYLOAD = LIMITS.historyPayload
/** Informational (non-undoable) entries kept. */
export const HISTORY_KEEP_INFO = 2000
const HISTORY_PRUNE_EVERY = 100

/**
 * Keeps the undo journal bounded: drops entries that can never be used
 * again (discarded redo, invalid), undo steps beyond HISTORY_KEEP_UNDO or
 * HISTORY_MAX_PAYLOAD, and old informational entries. Entries that were
 * undone and can still be redone are never touched.
 */
export function pruneHistory(connection: Database.Database = getSqlite()): number {
  let removed = 0
  const run = connection.transaction(() => {
    removed += connection
      .prepare(
        "DELETE FROM change_log WHERE undone_at = 'discarded' OR action = 'history.invalid'"
      )
      .run().changes

    removed += connection
      .prepare(
        `DELETE FROM change_log WHERE undoable = 1 AND undone_at IS NULL AND seq < (
           SELECT MIN(seq) FROM (
             SELECT seq FROM change_log WHERE undoable = 1 AND undone_at IS NULL
             ORDER BY seq DESC LIMIT ?
           )
         )`
      )
      .run(HISTORY_KEEP_UNDO).changes

    const steps = connection
      .prepare(
        `SELECT seq, length(payload) AS size FROM change_log
         WHERE undoable = 1 AND undone_at IS NULL ORDER BY seq DESC`
      )
      .all() as Array<{ seq: number; size: number }>
    let total = 0
    let cutoff: number | null = null
    for (const step of steps) {
      total += step.size
      if (total > HISTORY_MAX_PAYLOAD) {
        cutoff = step.seq
        break
      }
    }
    if (cutoff !== null) {
      removed += connection
        .prepare('DELETE FROM change_log WHERE undoable = 1 AND undone_at IS NULL AND seq <= ?')
        .run(cutoff).changes
    }

    removed += connection
      .prepare(
        `DELETE FROM change_log WHERE undoable = 0 AND seq < (
           SELECT MIN(seq) FROM (
             SELECT seq FROM change_log WHERE undoable = 0 ORDER BY seq DESC LIMIT ?
           )
         )`
      )
      .run(HISTORY_KEEP_INFO).changes
  })
  run()
  return removed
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

/** Colors given to labels created on the fly (official names, E39). */
const LABEL_COLORS: readonly OfficialColor[] = [
  'charcoal',
  'red',
  'orange',
  'yellow',
  'olive_green',
  'green',
  'teal',
  'blue',
  'violet',
  'grape',
  'magenta',
  'salmon'
]

export function pickLabelColor(index: number): string {
  return LABEL_COLORS[index % LABEL_COLORS.length]
}
