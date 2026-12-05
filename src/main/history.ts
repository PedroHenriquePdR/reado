import type Database from 'better-sqlite3'
import { getSqlite } from './db/database'
import { nowIso } from './db/helpers'
import { restoreTaskSnapshots, softDeleteTaskSnapshots } from './db/tasks'
import {
  restoreProjectBundles,
  softDeleteProjectSnapshots
} from './db/project-snapshots'
import { deleteLabelBundles, restoreLabelBundles } from './db/labels'
import {
  parseHistoryPayload,
  planHistory,
  type HistoryDirection
} from './history-payload'

export interface HistoryStatus {
  canUndo: boolean
  canRedo: boolean
}

export interface HistoryResult extends HistoryStatus {
  performed: boolean
  description: string | null
}

interface HistoryRow {
  id: string
  payload: string
}

const UNDOABLE_FILTER =
  "entity_type IN ('task', 'project', 'label') AND payload LIKE '%\"undoable\":true%'"

function count(connection: Database.Database, where: string): number {
  const row = connection
    .prepare(`SELECT COUNT(*) AS count FROM change_log WHERE ${UNDOABLE_FILTER} AND ${where}`)
    .get() as { count: number } | undefined
  return row?.count ?? 0
}

export function getHistoryStatus(): HistoryStatus {
  const connection = getSqlite()
  return {
    canUndo: count(connection, 'undone_at IS NULL') > 0,
    canRedo:
      count(connection, "undone_at IS NOT NULL AND undone_at != 'discarded'") > 0
  }
}

function selectRow(
  connection: Database.Database,
  direction: HistoryDirection
): HistoryRow | null {
  const where =
    direction === 'undo'
      ? 'undone_at IS NULL'
      : "undone_at IS NOT NULL AND undone_at != 'discarded'"
  const order = direction === 'undo' ? 'created_at DESC, rowid DESC' : 'undone_at DESC, rowid DESC'
  const row = connection
    .prepare(
      `SELECT id, payload FROM change_log
       WHERE ${UNDOABLE_FILTER} AND ${where}
       ORDER BY ${order}
       LIMIT 1`
    )
    .get() as HistoryRow | undefined
  return row ?? null
}

function applyDirection(direction: HistoryDirection): HistoryResult {
  const connection = getSqlite()
  const row = selectRow(connection, direction)
  if (!row) {
    return {
      performed: false,
      description: null,
      ...getHistoryStatus()
    }
  }

  const payload = parseHistoryPayload(row.payload)
  if (!payload) {
    return {
      performed: false,
      description: null,
      ...getHistoryStatus()
    }
  }

  const plan = planHistory(payload, direction)
  if (plan.action !== 'none') {
    if (plan.entity === 'project') {
      if (plan.action === 'restore') {
        restoreProjectBundles(plan.projectBundles)
      } else {
        softDeleteProjectSnapshots(plan.projectBundles.map((bundle) => bundle.project.id))
      }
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
  }

  connection
    .prepare('UPDATE change_log SET undone_at = ? WHERE id = ?')
    .run(direction === 'undo' ? nowIso() : null, row.id)

  return {
    performed: plan.action !== 'none',
    description: `${direction === 'undo' ? 'Desfeito' : 'Refeito'}: ${payload.label}`,
    ...getHistoryStatus()
  }
}

export function undo(): HistoryResult {
  return applyDirection('undo')
}

export function redo(): HistoryResult {
  return applyDirection('redo')
}
