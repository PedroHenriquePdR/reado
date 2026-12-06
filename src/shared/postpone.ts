import { addDays, formatDateKey, parseDateKey, startOfDay } from './date'
import { taskDueDateKey } from './due'
import { nextOccurrence } from './recurrence'
import type { Task } from './types'

/**
 * "Adiar" (plan E40a), as in the original: a recurring task goes to its next
 * occurrence after today; any other goes to tomorrow when it is due today,
 * overdue or has no date, and one day later when it is in the future. The
 * time stays (the caller only changes the day).
 */
export function postponeDate(
  task: Pick<Task, 'dueDate' | 'dueDatetime' | 'isRecurring' | 'recurrence' | 'recurrenceMode'>,
  now: Date
): string {
  const today = formatDateKey(startOfDay(now))
  const tomorrow = formatDateKey(addDays(startOfDay(now), 1))
  const due = taskDueDateKey(task)
  if (task.isRecurring && task.recurrence && due) {
    // The first occurrence after max(due, today), from the due rule (not the completion).
    const next = nextOccurrence({
      rrule: task.recurrence,
      mode: 'due',
      dueDate: due,
      dueDatetime: task.dueDatetime,
      now
    })
    if (next?.dueDate) return next.dueDate
  }
  if (!due || due <= today) return tomorrow
  return formatDateKey(addDays(parseDateKey(due), 1))
}

/** Tasks starting with "* " cannot be completed (plan E40c, as in the original). */
export const UNCOMPLETABLE_PREFIX = '* '

export function isUncompletable(content: string): boolean {
  return content.startsWith(UNCOMPLETABLE_PREFIX)
}

/** The title as shown: without the "* " of an uncompletable task. */
export function taskDisplayContent(content: string): string {
  return isUncompletable(content) ? content.slice(UNCOMPLETABLE_PREFIX.length) : content
}
