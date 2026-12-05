import { addDays, formatDateKey, startOfDay } from './date'

/**
 * Quick schedule options of the task menu and the bulk bar (plans E11a,
 * E12d). Each gives a local day; the time a task had is kept by
 * normalizeDuePatch (@shared/due).
 */
export const QUICK_SCHEDULES = ['today', 'tomorrow', 'weekend', 'nextWeek', 'none'] as const

export type QuickSchedule = (typeof QUICK_SCHEDULES)[number]

/** First `weekday` (0 = Sunday) strictly after `today`. */
function nextWeekday(today: Date, weekday: number): Date {
  const days = ((weekday - today.getDay() + 7) % 7) || 7
  return addDays(today, days)
}

export function quickScheduleDate(
  option: QuickSchedule,
  now: Date,
  startOfWeek: 'monday' | 'sunday' = 'monday'
): string | null {
  const today = startOfDay(now)
  switch (option) {
    case 'today':
      return formatDateKey(today)
    case 'tomorrow':
      return formatDateKey(addDays(today, 1))
    case 'weekend':
      // The coming Saturday (on a weekend day, the next one).
      return formatDateKey(nextWeekday(today, 6))
    case 'nextWeek':
      // First day of the next calendar week.
      return formatDateKey(nextWeekday(today, startOfWeek === 'sunday' ? 0 : 1))
    case 'none':
      return null
  }
}
