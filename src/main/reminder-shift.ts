import { parseDateKey } from '@shared/date'
import type { ReminderTime } from './db/reminders'

type Due = { dueDate: string | null; dueDatetime: string | null }

function dueInstant(due: Due): number | null {
  if (due.dueDatetime) {
    const time = new Date(due.dueDatetime).getTime()
    if (!Number.isNaN(time)) return time
  }
  return due.dueDate ? parseDateKey(due.dueDate).getTime() : null
}

/**
 * What a new due date does to the task's reminders (E8i, E21, E21a):
 * - absolute ones move by as much as the due date moved, so "30 min before"
 *   set by hand stays 30 min before (needs a date before and after);
 * - relative ones ("N min before") are recomputed from the new time; without
 *   a time they stay as they are, suspended (they do not go off, see
 *   listDueReminders), and come back when the task gets a time again.
 * A reminder still ahead is re-armed; one moved into the past counts as gone
 * off. Returns null when nothing changes (no undo step).
 */
export function planReminderShift(rows: ReminderTime[], from: Due, to: Due, now: number): ReminderTime[] | null {
  const start = dueInstant(from)
  const end = dueInstant(to)
  const target = to.dueDatetime ? new Date(to.dueDatetime).getTime() : Number.NaN
  const arm = (row: ReminderTime, at: number): ReminderTime => ({
    ...row,
    remindAt: new Date(at).toISOString(),
    firedAt: at > now ? null : (row.firedAt ?? new Date(now).toISOString())
  })

  let changed = false
  const after = rows.map((row) => {
    let next = row
    if (row.relativeMinutes !== null && row.relativeMinutes !== undefined) {
      if (!Number.isNaN(target)) next = arm(row, target - row.relativeMinutes * 60_000)
    } else if (start !== null && end !== null && start !== end) {
      const at = new Date(row.remindAt).getTime()
      if (!Number.isNaN(at)) next = arm(row, at + (end - start))
    }
    if (next.remindAt !== row.remindAt || next.firedAt !== row.firedAt) changed = true
    return next
  })
  return changed ? after : null
}
