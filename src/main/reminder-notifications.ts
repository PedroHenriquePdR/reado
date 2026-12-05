import { BrowserWindow, Notification, powerMonitor } from 'electron'
import { EVENTS } from '@shared/ipc'
import type { NavigationTarget } from '@shared/types'
import { listDueReminders, markRemindersFired } from './db/reminders'
import { getSettings } from './db/settings'
import { mainT } from './i18n'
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

/** Starts the reminder checks: every 30 s, at start, and when the computer wakes up. */
export function startReminders(navigate: (target: NavigationTarget) => void): ReminderScheduler {
  const scheduler = createReminderScheduler({
    listDue: (now) => listDueReminders(now),
    markFired: (ids, firedAt) => markRemindersFired(ids, firedAt),
    canNotify: () => getSettings().notifications && Notification.isSupported(),
    show: (notice) => {
      const { title, body, target } = content(notice)
      const notification = new Notification({ title, body, silent: false })
      const release = keep(notification)
      notification.on('click', () => {
        release()
        navigate(target)
      })
      notification.on('close', release)
      notification.on('failed', release)
      notification.show()
    },
    changed: (taskIds) => {
      for (const window of BrowserWindow.getAllWindows()) {
        if (!window.isDestroyed()) window.webContents.send(EVENTS.remindersChanged, taskIds)
      }
    }
  })
  // Timers stand still while the computer sleeps: check as soon as it is back.
  powerMonitor.on('resume', scheduler.check)
  powerMonitor.on('unlock-screen', scheduler.check)
  scheduler.start()
  return scheduler
}
