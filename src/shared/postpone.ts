import { addDays, formatDateKey, parseDateKey, startOfDay } from './date'
import { AppError } from './errors'
import { taskDueDateKey } from './due'
import { nextOccurrence } from './recurrence'
import type { Task } from './types'

/**
 * "Adiar" (plan E40a), as in the original: a recurring task goes to its next
 * occurrence after today; any other goes to tomorrow when it is due today,
 * overdue or has no date, and one day later when it is in the future. The
 * time stays except when the next occurrence is set by the hour.
 */
export function postponeDue(
  task: Pick<Task, 'dueDate' | 'dueDatetime' | 'dueLocalTime' | 'isRecurring' | 'recurrence' | 'recurrenceMode'>,
  now: Date
): { dueDate: string; dueDatetime?: string } {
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
      dueLocalTime: task.dueLocalTime,
      now
    })
    if (!next) throw new AppError('task.noNext', 'A série não tem uma próxima ocorrência')
    // Postponing never records a completion or consumes its count.
    if (/FREQ=HOURLY/i.test(task.recurrence) && next.dueDatetime) {
      return { dueDate: next.dueDate, dueDatetime: next.dueDatetime }
    }
    return { dueDate: next.dueDate }
  }
  const dueDate = !due || due <= today ? tomorrow : formatDateKey(addDays(parseDateKey(due), 1))
  if (dueDate.length !== 10) throw new AppError('task.postponeLimit', 'Não foi possível adiar além do limite de datas')
  return { dueDate }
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
