import { formatDateKey } from './date'
import type { Task } from './types'

/** Local day (YYYY-MM-DD) a task is due, or null when it has no date. */
export function taskDueDateKey(task: Pick<Task, 'dueDate' | 'dueDatetime'>): string | null {
  if (task.dueDate) return task.dueDate
  if (task.dueDatetime) {
    const date = new Date(task.dueDatetime)
    if (!Number.isNaN(date.getTime())) return formatDateKey(date)
  }
  return null
}

/**
 * Overdue considers the time (plan E6d): a task due today at 09:00 is
 * overdue at 10:00; one without a time only from the next day on. Completed
 * tasks are never overdue. Used by filters and by the due date color.
 */
export function isOverdue(
  task: Pick<Task, 'dueDate' | 'dueDatetime' | 'isCompleted'>,
  now: Date
): boolean {
  if (task.isCompleted) return false
  if (task.dueDatetime) {
    const due = new Date(task.dueDatetime).getTime()
    if (!Number.isNaN(due)) return due < now.getTime()
  }
  const key = taskDueDateKey(task)
  return key !== null && key < formatDateKey(now)
}
