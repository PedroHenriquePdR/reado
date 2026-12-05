import type { DueReminder } from './db/reminders'

/**
 * Late by more than this, a reminder was missed while the app was closed or
 * the computer slept: such reminders come together in one summary (plan E21).
 */
export const LATE_REMINDER_MS = 15 * 60_000
/** At most this many reminders show one by one in a check; the rest are summed up. */
export const MAX_SINGLE_REMINDERS = 3

export type ReminderNotice =
  | { kind: 'single'; reminder: DueReminder; late: boolean }
  | { kind: 'summary'; reminders: DueReminder[] }

export interface ReminderCheckPlan {
  notices: ReminderNotice[]
  /** Everything due: marked as fired whether it was shown or not. */
  fired: DueReminder[]
}

/**
 * What one check shows (plan E21): reminders due now one by one, up to
 * three; late ones and the overflow in a single summary. With notifications
 * off or unsupported nothing shows, and the due reminders are still marked:
 * they no longer pile up to burst out when notifications come back.
 */
export function planReminderCheck(due: DueReminder[], now: Date, canNotify: boolean): ReminderCheckPlan {
  if (due.length === 0 || !canNotify) return { notices: [], fired: due }
  const cutoff = now.getTime() - LATE_REMINDER_MS
  const isLate = (reminder: DueReminder): boolean => new Date(reminder.remindAt).getTime() < cutoff
  const current = due.filter((reminder) => !isLate(reminder))
  const grouped = [...due.filter(isLate), ...current.slice(MAX_SINGLE_REMINDERS)]
  const notices: ReminderNotice[] = current
    .slice(0, MAX_SINGLE_REMINDERS)
    .map((reminder) => ({ kind: 'single', reminder, late: false }))
  if (grouped.length === 1) notices.push({ kind: 'single', reminder: grouped[0], late: isLate(grouped[0]) })
  else if (grouped.length > 1) notices.push({ kind: 'summary', reminders: grouped })
  return { notices, fired: due }
}

export interface ReminderSchedulerDeps {
  now?: () => Date
  listDue: (now: Date) => DueReminder[]
  markFired: (ids: string[], firedAt: string) => void
  /** Notifications on in the settings and supported by the system. */
  canNotify: () => boolean
  show: (notice: ReminderNotice) => void
  /** Tasks whose reminders changed (the open task panel reloads them). */
  changed: (taskIds: string[]) => void
  log?: (message: string, error: unknown) => void
}

export interface ReminderScheduler {
  check: () => void
  start: (intervalMs?: number) => void
  stop: () => void
}

export function createReminderScheduler(deps: ReminderSchedulerDeps): ReminderScheduler {
  const now = deps.now ?? (() => new Date())
  const log = deps.log ?? ((message: string, error: unknown) => console.error(message, error))
  let timer: ReturnType<typeof setInterval> | null = null

  const check = (): void => {
    try {
      const at = now()
      const plan = planReminderCheck(deps.listDue(at), at, deps.canNotify())
      if (plan.fired.length === 0) return
      // Marked before showing: a notification that fails must not come back
      // every 30 seconds.
      deps.markFired(
        plan.fired.map((reminder) => reminder.id),
        at.toISOString()
      )
      for (const notice of plan.notices) {
        try {
          deps.show(notice)
        } catch (error) {
          log('[reminders] notification failed:', error)
        }
      }
      deps.changed([...new Set(plan.fired.map((reminder) => reminder.taskId))])
    } catch (error) {
      log('[reminders] check failed:', error)
    }
  }

  const stop = (): void => {
    if (timer) clearInterval(timer)
    timer = null
  }

  return {
    check,
    start: (intervalMs = 30_000) => {
      stop()
      check()
      timer = setInterval(check, intervalMs)
    },
    stop
  }
}
