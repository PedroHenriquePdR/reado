import { snoozeReminder } from './db/reminders'
import { getTask, toggleTask } from './db/tasks'
import { snoozeUntil, type ActionTarget, type ReminderAction } from './reminder-actions'

/**
 * What a notification button does (plan E21c): completes the task (one
 * undo step, as from the list) or snoozes it with a one-off reminder.
 * Returns the task id, or null when the task no longer exists.
 */
export function performReminderAction(target: ActionTarget, action: ReminderAction, now = new Date()): string | null {
  const task = getTask(target.taskId)
  if (!task) return null
  if (action === 'complete') {
    if (!task.isCompleted) toggleTask({ id: task.id, completed: true })
  } else {
    snoozeReminder(task.id, snoozeUntil(action, now))
  }
  return task.id
}
