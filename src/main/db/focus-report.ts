import type { FocusEntry, FocusPeriod, FocusReport } from '@shared/focus'
import { getSqlite } from './database'
import { measureFocus } from './focus'
import { sessionDays, validFocusDay, type FocusRow } from './focus-row'

/** One estimate per occurrence, fixed at its first session even if that
 * session precedes the requested period. The completion ledger is read-only. */
export function focusReport({ since, until }: FocusPeriod): FocusReport {
  const db = getSqlite()
  const included = (day: string) => (!since || day >= since) && (!until || day <= until)
  const report: FocusReport = { entries: [], elapsedMs: 0, minutes: 0, days: 0, unestimated: 0, unestimatedMs: 0 }
  const occurrences = new Map<string, FocusEntry>()
  const rows = db.prepare(`SELECT f.*, t.content, c.completed_day, c.content AS completed_content
    FROM focus_sessions f JOIN tasks t ON t.id = f.task_id
    LEFT JOIN task_completions c ON c.id = f.completion_id AND c.task_id = f.task_id
    ORDER BY f.rowid`).iterate() as Iterable<FocusRow & {
      content: string; completed_day: string | null; completed_content: string | null
    }>

  for (const row of rows) {
    const key = JSON.stringify([row.task_id, row.occurrence])
    let item = occurrences.get(key)
    if (!item) {
      item = {
        taskId: row.task_id, occurrence: row.occurrence, dueDate: row.due_date, content: row.content,
        firstDay: row.started_day, lastDay: '', elapsedMs: 0, linkedMs: 0, completedDay: null,
        estimateAmount: row.estimate_amount, estimateUnit: row.estimate_unit
      }
      occurrences.set(key, item)
    }
    if (row.completed_day) {
      item.completedDay = validFocusDay(row.completed_day) ? row.completed_day : null
      item.content = row.completed_content ?? row.content
    }
    const measured = row.state === 'running' ? measureFocus(db, row) : row
    const slices = sessionDays(measured)
    if (!slices.size) slices.set(row.started_day, 0)
    for (const [day, ms] of slices) {
      if (!included(day)) continue
      if (!item.lastDay) {
        report.entries.push(item)
        if (item.estimateUnit === 'minute') report.minutes += item.estimateAmount!
        else if (item.estimateUnit === 'day') report.days += item.estimateAmount!
        else report.unestimated++
      }
      if (day > item.lastDay) item.lastDay = day
      item.elapsedMs += ms
      if (row.completion_id) item.linkedMs += ms
      report.elapsedMs += ms
      if (item.estimateAmount === null) report.unestimatedMs += ms
    }
  }
  report.entries.reverse().sort((a, b) => b.lastDay.localeCompare(a.lastDay))
  return report
}
