import { parseDateKey } from './date'

/**
 * Reminders "N min before the task" (plan E21a). The antecedences are the
 * original app's: at the time, 10, 30 and 45 min, 1, 2 and 3 h, 1, 2 and 3
 * days, 1 week.
 */
export const RELATIVE_REMINDER_MINUTES = [0, 10, 30, 45, 60, 120, 180, 1_440, 2_880, 4_320, 10_080] as const

/** Backups may contain offsets that did not pass the IPC schema. */
export function relativeTimestamp(target: number, minutes: number): number | null {
  if (!Number.isSafeInteger(minutes) || minutes < 0) return null
  const time = new Date(target - minutes * 60_000).getTime()
  return Number.isFinite(time) ? time : null
}

/** When a relative reminder goes off for a task due at `dueDatetime`. */
export function relativeRemindAt(dueDatetime: string, minutes: number): string {
  return new Date(new Date(dueDatetime).getTime() - minutes * 60_000).toISOString()
}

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
export function planReminderShift<T extends {
  remindAt: string
  firedAt: string | null
  relativeMinutes?: number | null
}>(rows: T[], from: Due, to: Due, now: number): T[] | null {
  const start = dueInstant(from)
  const end = dueInstant(to)
  const target = to.dueDatetime ? new Date(to.dueDatetime).getTime() : Number.NaN
  const arm = (row: T, at: number): T => ({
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
