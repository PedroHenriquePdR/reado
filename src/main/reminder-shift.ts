import { relativeTimestamp } from '@shared/reminders'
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
      const at = relativeTimestamp(target, row.relativeMinutes)
      if (at !== null) next = arm(row, at)
    } else if (start !== null && end !== null && start !== end) {
      const at = new Date(row.remindAt).getTime()
      if (!Number.isNaN(at)) next = arm(row, at + (end - start))
    }
    if (next.remindAt !== row.remindAt || next.firedAt !== row.firedAt) changed = true
    return next
  })
  return changed ? after : null
}

/**
 * Only include changed reminders. An untouched absolute reminder may go off
 * between the edit and its undo. Replaying its old firedAt would fire twice.
 * Automatic reminders use logical deletion so their id and minutes survive.
 */
export function reminderChanges(
  before: ReminderTime[],
  after: ReminderTime[],
  timestamp: string
): { before: ReminderTime[]; after: ReminderTime[] } | null {
  const old = new Map(before.map((row) => [row.id, row]))
  const changes: { before: ReminderTime[]; after: ReminderTime[] } = { before: [], after: [] }
  for (const row of after) {
    const previous = old.get(row.id)
    old.delete(row.id)
    if (!previous) {
      changes.before.push({ ...row, deletedAt: timestamp })
      changes.after.push({ ...row, deletedAt: null })
    } else if (previous.remindAt !== row.remindAt || previous.firedAt !== row.firedAt) {
      changes.before.push(previous)
      changes.after.push(row)
    }
  }
  for (const row of old.values()) {
    changes.before.push({ ...row, deletedAt: null })
    changes.after.push({ ...row, deletedAt: timestamp })
  }
  return changes.before.length ? changes : null
}
