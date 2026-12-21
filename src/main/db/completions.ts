import { createHash } from 'node:crypto'
import { AppError } from '@shared/errors'
import type { CompletionListItem, CompletionQuery } from '@shared/api'
import { completionKey } from '../completion-cursor'
import { addDays, formatDateKey } from '@shared/date'
import type { CompletionRecord, Priority, ProductivityData, Task } from '@shared/types'
import {
  COMPLETION_COLUMNS as COLUMNS,
  completionRow,
  type CompletionRow
} from './completions-backfill'
import { getSqlite } from './database'
import { newId } from './helpers'
import { finishForCompletion } from './focus'

export type { CompletionRow }

/**
 * Completions log (plan E7). Each completion is a row, so a recurring task
 * counts once per occurrence and archiving or deleting a task keeps its
 * points. Rows are written by toggleTask and travel in the undo payload.
 */

export function toCompletionRecord(row: CompletionRow): CompletionRecord {
  return {
    id: row.id,
    taskId: row.task_id,
    projectId: row.project_id,
    content: row.content,
    priority: (row.priority >= 1 && row.priority <= 4 ? row.priority : 4) as Priority,
    isRecurring: row.is_recurring === 1,
    completedAt: row.completed_at,
    completedDay: row.completed_day
  }
}

export function insertCompletionRows(rows: CompletionRow[]): void {
  const insert = getSqlite().prepare(
    `INSERT OR IGNORE INTO task_completions (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
  for (const row of rows) {
    const inserted = insert.run(
      row.id,
      row.task_id,
      row.project_id,
      row.content,
      row.priority,
      row.due_date,
      row.is_recurring,
      row.completed_at,
      row.completed_day
    )
    if (inserted.changes && row.focusSessionIds?.length) {
      const link = getSqlite().prepare(`UPDATE focus_sessions SET completion_id = ?
        WHERE id = ? AND task_id = ? AND completion_id IS NULL AND ended_at IS NOT NULL`)
      for (const id of row.focusSessionIds) link.run(row.id, id, row.task_id)
    }
  }
}

export function deleteCompletionRows(ids: string[]): void {
  const remove = getSqlite().prepare('DELETE FROM task_completions WHERE id = ?')
  for (const id of ids) remove.run(id)
}

/** Records that `task` (as it was before completing) was completed now. */
export function recordCompletion(task: Task, completedAt: string): CompletionRow {
  const row = completionRow(newId(), task, completedAt)
  if (!row) throw new Error(`invalid completion instant: ${completedAt}`)
  const sessions = finishForCompletion(task.id)
  if (sessions.length) row.focusSessionIds = sessions
  insertCompletionRows([row])
  return row
}

/** Reopening a task takes back its latest completion. */
export function removeLatestCompletion(taskId: string, completedAt: string | null): CompletionRow | null {
  const row = getSqlite()
    .prepare(
      `SELECT ${COLUMNS} FROM task_completions WHERE task_id = ?
       ORDER BY (completed_at = ?) DESC, completed_at DESC, rowid DESC LIMIT 1`
    )
    .get(taskId, completedAt) as CompletionRow | undefined
  if (!row) return null
  const sessions = getSqlite().prepare('SELECT id FROM focus_sessions WHERE completion_id = ?')
    .all(row.id) as { id: string }[]
  if (sessions.length) row.focusSessionIds = sessions.map(s => s.id)
  deleteCompletionRows([row.id])
  return row
}

export function listRecurringCompletedOn(day: string): CompletionRecord[] {
  return (
    getSqlite()
      .prepare(
        `SELECT ${COLUMNS} FROM task_completions
         WHERE completed_day = ? AND is_recurring = 1 ORDER BY completed_at DESC`
      )
      .all(day) as CompletionRow[]
  ).map(toCompletionRecord)
}

const MAX_STREAK_DAYS = 3650
const RECENT_DAYS = 30

export function productivityStats(now = new Date()): ProductivityData {
  const connection = getSqlite()
  const today = formatDateKey(now)
  const totals = connection
    .prepare(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE priority WHEN 1 THEN 4 WHEN 2 THEN 3 WHEN 3 THEN 2 ELSE 1 END), 0) AS points
       FROM task_completions WHERE completed_day <= ?`
    )
    .get(today) as { total: number; points: number }
  const days = (
    connection
      .prepare(
        'SELECT DISTINCT completed_day AS day FROM task_completions WHERE completed_day <= ? ORDER BY completed_day DESC LIMIT ?'
      )
      .all(today, MAX_STREAK_DAYS) as Array<{ day: string }>
  ).map((row) => row.day)
  const cutoff = formatDateKey(addDays(now, -(RECENT_DAYS - 1)))
  const recent = (
    connection
      .prepare(
        `SELECT ${COLUMNS} FROM task_completions WHERE completed_day BETWEEN ? AND ?
         ORDER BY completed_at DESC`
      )
      .all(cutoff, today) as CompletionRow[]
  ).map(toCompletionRecord)
  // Each day's completions and karma (plan E26: streaks, weeks, the karma trend).
  const dayCounts = connection
    .prepare(
      `SELECT completed_day AS day, COUNT(*) AS count,
              SUM(CASE priority WHEN 1 THEN 4 WHEN 2 THEN 3 WHEN 3 THEN 2 ELSE 1 END) AS points
         FROM task_completions WHERE completed_day <= ? GROUP BY completed_day ORDER BY completed_day`
    )
    .all(today) as Array<{ day: string; count: number; points: number }>
  return { totalCompleted: totals.total, points: totals.points, days, recent, dayCounts, firstDay: dayCounts[0]?.day ?? null }
}

/** SQLite can reuse a rowid after deletion. Never continue from a different
 * occurrence, or mark a missing anchor as the end of the report. */
function fingerprint({ completed_at, id }: Pick<CompletionRow, 'completed_at' | 'id'>): string {
  return createHash('sha256').update(JSON.stringify([completed_at, id])).digest('hex')
}

/**
 * Completions for the "Concluídas" view (plan E44f), newest first: one row
 * per completion, so a recurring task shows once per occurrence. `projectId`
 * null is the Inbox; undefined is every project. `since` is a day key.
 */
export function listCompletions(input: CompletionQuery): CompletionListItem[] {
  const where: string[] = []
  const params: unknown[] = []
  if (input.projectId === null) where.push('project_id IS NULL')
  else if (input.projectId !== undefined) {
    where.push('project_id = ?')
    params.push(input.projectId)
  }
  if (input.since) {
    where.push('completed_day >= ?')
    params.push(input.since)
  }
  if (input.until) {
    where.push('completed_day <= ?')
    params.push(input.until)
  }
  if (input.since || input.until) {
    // Normalize invalid legacy days (e.g. February 31) only for comparison.
    where.push("date(completed_day, '+0 days') = completed_day AND completed_day >= '1000-01-01'")
  }
  let before = input.before
  if (before && 'legacyRow' in before) {
    const row = getSqlite().prepare('SELECT completed_at, id FROM task_completions WHERE rowid = ?')
      .get(before.legacyRow) as Pick<CompletionRow, 'completed_at' | 'id'> | undefined
    if (!row || fingerprint(row) !== before.fingerprint) {
      throw new AppError('report.staleCursor', 'A lista de conclusões mudou.')
    }
    before = { completedAt: row.completed_at, id: row.id }
  }
  if (before) {
    where.push('(completed_at, id) < (?, ?)')
    params.push(before.completedAt, before.id)
  }
  const rows = getSqlite()
    .prepare(
      `SELECT rowid AS legacyRow, ${COLUMNS} FROM task_completions ${where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY completed_at DESC, id DESC LIMIT ?`
    )
    .all(...params, Math.min(Math.max(input.limit ?? 500, 1), 2_000)) as Array<CompletionRow & { legacyRow: number }>
  return rows.map(row => {
    const item = toCompletionRecord(row)
    const key = completionKey.safeParse({ id: item.id, completedAt: item.completedAt })
    const cursor = key.success ? key.data : { legacyRow: row.legacyRow, fingerprint: fingerprint(row) }
    return { ...item, cursor }
  })
}
