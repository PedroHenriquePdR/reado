import type Database from 'better-sqlite3'
import { describeHistoryAction } from '@shared/history-actions'
import { getSqlite } from './db/database'
import { nowIso } from './db/helpers'
import { restoreTaskSnapshots, softDeleteTaskSnapshots } from './db/tasks'
import {
  restoreProjectBundles,
  softDeleteProjectSnapshots
} from './db/project-snapshots'
import { deleteLabelBundles, restoreLabelBundles } from './db/labels'
import { deleteCompletionRows, insertCompletionRows } from './db/completions'
import {
  parseStoredHistoryPayload,
  planCompletions,
  planHistory,
  type HistoryDirection,
  type HistoryEntryRef,
  type HistoryPayload,
  type HistoryPlan,
  type StoredHistoryPayload
} from './history-payload'

export interface HistoryStatus {
  canUndo: boolean
  canRedo: boolean
}

export interface HistoryResult extends HistoryStatus {
  performed: boolean
  description: string | null
  /** Action code (see @shared/history-actions), null when nothing ran. */
  action: string | null
  /** Arguments of the action (e.g. { count }) to build the localized text. */
  actionArgs?: { count?: number } | null
  /** 'history.invalid' | 'history.applyFailed' when the entry was dropped. */
  error?: string
}

interface HistoryRow {
  id: string
  entity_id: string
  created_at: string
  payload: string
  action: string
  action_args: string | null
}

const UNDO_CANDIDATE = 'undoable = 1 AND undone_at IS NULL'
const REDO_CANDIDATE = "undoable = 1 AND undone_at IS NOT NULL AND undone_at <> 'discarded'"

export function getHistoryStatus(connection: Database.Database = getSqlite()): HistoryStatus {
  const exists = (where: string): boolean =>
    (
      connection
        .prepare(`SELECT EXISTS (SELECT 1 FROM change_log WHERE ${where}) AS found`)
        .get() as { found: number }
    ).found === 1
  return { canUndo: exists(UNDO_CANDIDATE), canRedo: exists(REDO_CANDIDATE) }
}

/**
 * Undo takes the newest step not undone yet; redo takes the oldest step of
 * the undone suffix (the one undone last).
 */
function selectRow(connection: Database.Database, direction: HistoryDirection): HistoryRow | null {
  const sql =
    direction === 'undo'
      ? `SELECT id, entity_id, created_at, payload, action, action_args FROM change_log
         WHERE ${UNDO_CANDIDATE} ORDER BY seq DESC LIMIT 1`
      : `SELECT id, entity_id, created_at, payload, action, action_args FROM change_log
         WHERE ${REDO_CANDIDATE} ORDER BY seq ASC LIMIT 1`
  return (connection.prepare(sql).get() as HistoryRow | undefined) ?? null
}

function applyPlan(plan: HistoryPlan): boolean {
  if (plan.action === 'none') return false
  if (plan.entity === 'project') {
    if (plan.action === 'restore') restoreProjectBundles(plan.projectBundles)
    else softDeleteProjectSnapshots(plan.projectBundles.map((bundle) => bundle.project.id))
  } else if (plan.entity === 'label') {
    if (plan.action === 'restore') {
      restoreLabelBundles(plan.labelBundles, { restoreLinks: plan.restoreLabelLinks })
    } else {
      deleteLabelBundles(plan.labelBundles.map((bundle) => bundle.label.id))
    }
  } else if (plan.action === 'restore') {
    restoreTaskSnapshots(plan.taskSnapshots)
  } else {
    softDeleteTaskSnapshots(plan.taskSnapshots.map((snapshot) => snapshot.id))
  }
  return true
}

function applyItem(
  payload: HistoryPayload,
  direction: HistoryDirection,
  entry: HistoryEntryRef
): boolean {
  const performed = applyPlan(planHistory(payload, direction))
  const completions = planCompletions(payload, direction, entry)
  if (completions.remove.length > 0) deleteCompletionRows(completions.remove)
  if (completions.insert.length > 0) insertCompletionRows(completions.insert)
  return performed
}

function applyPayload(
  payload: StoredHistoryPayload,
  direction: HistoryDirection,
  entry: HistoryEntryRef
): boolean {
  if (payload.entity === 'batch') {
    const items = direction === 'undo' ? [...payload.items].reverse() : payload.items
    let performed = false
    for (const item of items) performed = applyItem(item, direction, entry) || performed
    return performed
  }
  return applyItem(payload, direction, entry)
}

/** A step that cannot be applied leaves the undo stack instead of blocking it. */
function dropEntry(connection: Database.Database, id: string): void {
  connection
    .prepare("UPDATE change_log SET undoable = 0, action = 'history.invalid' WHERE id = ?")
    .run(id)
}

function parseArgs(raw: string | null): { count?: number } | null {
  if (!raw) return null
  try {
    return JSON.parse(raw) as { count?: number }
  } catch {
    return null
  }
}

function applyDirection(direction: HistoryDirection): HistoryResult {
  const connection = getSqlite()
  const row = selectRow(connection, direction)
  if (!row) {
    return { performed: false, description: null, action: null, ...getHistoryStatus(connection) }
  }

  const payload = parseStoredHistoryPayload(row.payload)
  if (!payload) {
    dropEntry(connection, row.id)
    return {
      performed: false,
      description: null,
      action: row.action,
      error: 'history.invalid',
      ...getHistoryStatus(connection)
    }
  }

  let performed = false
  try {
    // Restore, mark and foreign-key checks commit or roll back together.
    // Deferred foreign keys let snapshots be restored in any order.
    connection.transaction(() => {
      connection.pragma('defer_foreign_keys = ON')
      performed = applyPayload(payload, direction, {
        id: row.id,
        entityId: row.entity_id,
        createdAt: row.created_at
      })
      connection
        .prepare('UPDATE change_log SET undone_at = ? WHERE id = ?')
        .run(direction === 'undo' ? nowIso() : null, row.id)
    })()
  } catch (error) {
    console.error(`[history] could not ${direction} entry ${row.id}:`, error)
    dropEntry(connection, row.id)
    return {
      performed: false,
      description: null,
      action: row.action,
      error: 'history.applyFailed',
      ...getHistoryStatus(connection)
    }
  }

  const args = parseArgs(row.action_args)
  const text = describeHistoryAction(row.action, args, payload.label)
  return {
    performed,
    // pt-BR fallback; the renderer builds the localized text from action/args.
    description: `${direction === 'undo' ? 'Desfeito' : 'Refeito'}: ${text}`,
    action: row.action,
    actionArgs: args,
    ...getHistoryStatus(connection)
  }
}

export function undo(): HistoryResult {
  return applyDirection('undo')
}

export function redo(): HistoryResult {
  return applyDirection('redo')
}
