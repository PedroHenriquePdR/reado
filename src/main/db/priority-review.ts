import type Database from 'better-sqlite3'
import type { PriorityReview } from '@shared/types'
import { parseStoredHistoryPayload } from '../history-payload'
import { getSqlite, PRIORITY_REVIEW_CUTOFF_KEY } from './database'
import { mutation } from './helpers'
import { getSetting } from './settings'
import { bulkTasks, listTasks } from './tasks'

/**
 * P1 review assistant (plan E29.3, optional — never runs by itself). Before
 * 0.3.1 a task created without a priority was stored as P1. The candidates
 * are open P1 tasks created before this data got the fix (the v11 mark)
 * whose priority was never set to P1 by an edit still in the undo journal.
 * A task the user created with "p1" cannot be told apart, so the user picks.
 */

function readCutoff(): string | null {
  const raw = getSetting(PRIORITY_REVIEW_CUTOFF_KEY)
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as unknown
    return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : null
  } catch {
    return null
  }
}

/** Tasks whose priority an edit (not undone) changed to P1. */
function chosenP1(connection: Database.Database): Set<string> {
  const entries = connection
    .prepare(
      `SELECT payload FROM change_log
       WHERE undone_at IS NULL AND action IN ('task.update', 'task.priority')`
    )
    .all() as Array<{ payload: string }>
  const ids = new Set<string>()
  for (const entry of entries) {
    const payload = parseStoredHistoryPayload(entry.payload)
    if (!payload) continue
    const items = payload.entity === 'batch' ? payload.items : [payload]
    for (const item of items) {
      if (item.entity === 'project' || item.entity === 'label' || item.entity === 'comment') continue
      const before = new Map((item.before ?? []).map((snapshot) => [snapshot.id, snapshot]))
      for (const after of item.after ?? []) {
        const previous = before.get(after.id)
        if (after.priority === 1 && previous && previous.priority !== 1) ids.add(after.id)
      }
    }
  }
  return ids
}

export function listPriorityReview(): PriorityReview {
  const connection = getSqlite()
  const cutoff = readCutoff()
  const historyEntries = (
    connection.prepare('SELECT COUNT(*) AS n FROM change_log').get() as { n: number }
  ).n
  const chosen = chosenP1(connection)
  const candidates = listTasks().filter(
    (task) =>
      task.priority === 1 &&
      !task.isCompleted &&
      (cutoff === null || task.createdAt < cutoff) &&
      !chosen.has(task.id)
  )
  return { candidates, cutoff, historyEntries }
}

/** Turns the chosen tasks into P4 in one undo step. */
export function resetPriorities(ids: string[]): { count: number } {
  return mutation('task.priorityReview', () => bulkTasks({ action: 'priority', ids, priority: 4 }), {
    count: ids.length
  })
}
