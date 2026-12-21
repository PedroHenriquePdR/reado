import { BrowserWindow, Notification, powerMonitor } from 'electron'
import { EVENTS } from '@shared/ipc'
import type { NavigationTarget } from '@shared/types'
import { listDueReminders, markRemindersFired } from './db/reminders'
import { getSettings } from './db/settings'
import { mainT } from './i18n'
import { broadcastFocus } from './focus'
import { performReminderAction } from './reminder-action-apply'
import {
  createActionTokens,
  REMINDER_ACTIONS,
  windowsToastXml,
  type ActionTarget,
  type ReminderAction
} from './reminder-actions'
import { createReminderScheduler, type ReminderNotice, type ReminderScheduler } from './reminder-scheduler'

/**
 * Notifications are kept alive until clicked or closed: Electron loses the
 * click of one that the garbage collector took (plan E21). Bounded, since
 * some systems never report the close.
 */
const live = new Set<Notification>()
const MAX_LIVE = 50

function keep(notification: Notification): () => void {
  live.add(notification)
  if (live.size > MAX_LIVE) {
    const oldest = live.values().next().value
    if (oldest) live.delete(oldest)
  }
  return () => {
    live.delete(notification)
  }
}

function content(notice: ReminderNotice): { title: string; body: string; target: NavigationTarget } {
  const t = mainT()
  if (notice.kind === 'single') {
    const { reminder, late } = notice
    const body = reminder.projectName
      ? t(late ? 'reminders.lateBody' : 'reminders.body', { project: reminder.projectName })
      : t(late ? 'reminders.lateBodyNoProject' : 'reminders.bodyNoProject')
    return { title: reminder.taskContent, body, target: { type: 'task', id: reminder.taskId } }
  }
  const names = notice.reminders.slice(0, 3).map((reminder) => reminder.taskContent)
  const more = notice.reminders.length - names.length
  return {
    title: t('reminders.summaryTitle', { count: notice.reminders.length }),
    body: more > 0 ? `${names.join(', ')} ${t('reminders.summaryMore', { count: more })}` : names.join(', '),
    target: { type: 'today' }
  }
}

/** Tokens of the action buttons (plan E21c): one per notification, single use, 24 h. */
export const reminderActionTokens = createActionTokens()

function actionLabels(): Record<ReminderAction, string> {
  const t = mainT()
  return {
    complete: t('reminders.actions.complete'),
    snooze30: t('reminders.actions.snooze30'),
    snooze3h: t('reminders.actions.snooze3h'),
    tomorrow9: t(getSettings().timeFormat === '12' ? 'reminders.actions.tomorrow9Am' : 'reminders.actions.tomorrow9')
  }
}

function broadcast(channel: string, ...args: unknown[]): void {
  for (const window of BrowserWindow.getAllWindows()) {
    try {
      if (!window.isDestroyed()) window.webContents.send(channel, ...args)
    } catch {
      console.warn('[reminders] could not notify a window')
    }
  }
}

/** Completes the task or snoozes its reminder, from a notification button (E21c). */
export function applyReminderAction(target: ActionTarget, action: ReminderAction): void {
  const taskId = performReminderAction(target, action)
  if (!taskId) return
  broadcastFocus()
  broadcast(EVENTS.tasksChanged)
  broadcast(EVENTS.remindersChanged, [taskId])
}

/**
 * The notification of one reminder, with the action buttons where the
 * system has them: macOS actions, Windows toast buttons (protocol links with
 * a single-use token); Linux keeps the plain notification (click only).
 */
function buildNotification(title: string, body: string, target: ActionTarget | null): Notification {
  if (!target || (process.platform !== 'darwin' && process.platform !== 'win32')) {
    return new Notification({ title, body, silent: false })
  }
  const labels = actionLabels()
  const token = reminderActionTokens.issue(target)
  if (process.platform === 'win32') {
    return new Notification({ toastXml: windowsToastXml({ title, body, token, taskId: target.taskId, labels }) })
  }
  const notification = new Notification({
    title,
    body,
    silent: false,
    actions: REMINDER_ACTIONS.map((action) => ({ type: 'button' as const, text: labels[action] }))
  })
  notification.on('action', (_event, index) => {
    const action = REMINDER_ACTIONS[index]
    const consumed = action ? reminderActionTokens.consume(token) : null
    if (action && consumed) applyReminderAction(consumed, action)
  })
  return notification
}

/**
 * A sample notification, as the original's "send a test reminder" (plan
 * E21d): shows even with reminder notifications turned off, so the user can
 * check the system's settings. False when the system has no notifications.
 */
export function showTestReminder(): boolean {
  if (!Notification.isSupported()) return false
  const t = mainT()
  const notification = new Notification({ title: t('reminders.testTitle'), body: t('reminders.testBody'), silent: false })
  const release = keep(notification)
  notification.on('close', release)
  notification.on('failed', release)
  notification.on('click', release)
  notification.show()
  return true
}

/** Starts the reminder checks: every 30 s, at start, and when the computer wakes up. */
export function startReminders(navigate: (target: NavigationTarget) => void): ReminderScheduler {
  const scheduler = createReminderScheduler({
    listDue: (now) => listDueReminders(now),
    markFired: (ids, firedAt) => markRemindersFired(ids, firedAt),
    canNotify: () => getSettings().notifications && Notification.isSupported(),
    show: (notice) => {
      const { title, body, target } = content(notice)
      const notification = buildNotification(
        title,
        body,
        notice.kind === 'single' ? { reminderId: notice.reminder.id, taskId: notice.reminder.taskId } : null
      )
      const release = keep(notification)
      notification.on('click', () => {
        release()
        navigate(target)
      })
      notification.on('close', release)
      notification.on('failed', release)
      notification.show()
    },
    changed: (taskIds) => broadcast(EVENTS.remindersChanged, taskIds)
  })
  // Timers stand still while the computer sleeps: check as soon as it is back.
  powerMonitor.on('resume', scheduler.check)
  powerMonitor.on('unlock-screen', scheduler.check)
  scheduler.start()
  return scheduler
}
