import type { ReminderTime } from './db/reminders'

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
