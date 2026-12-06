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

/** 1 = Monday … 7 = Sunday, as the original's settings. */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

/** Preferences that move "Próxima semana" and "Fim de semana" (plan E50b). */
export interface SchedulePrefs {
  nextWeekDay?: IsoWeekday
  weekendStartDay?: IsoWeekday
}

const jsDay = (day: IsoWeekday): number => day % 7

/**
 * "Próxima semana" (plan E50b): the chosen weekday of the next calendar week
 * (by the start of the week). Default Monday, as before.
 */
export function nextWeekDate(now: Date, weekday: IsoWeekday = 1, startOfWeek: 'monday' | 'sunday' = 'monday'): string {
  const today = startOfDay(now)
  const offset = startOfWeek === 'monday' ? (today.getDay() + 6) % 7 : today.getDay()
  const nextStart = addDays(today, 7 - offset)
  const startDay = startOfWeek === 'monday' ? 1 : 0
  return formatDateKey(addDays(nextStart, (jsDay(weekday) - startDay + 7) % 7))
}

/** "Fim de semana" (plan E50b): the next chosen weekday; default Saturday. */
export function weekendDate(now: Date, weekday: IsoWeekday = 6): string {
  return formatDateKey(nextWeekday(startOfDay(now), jsDay(weekday)))
}

export function quickScheduleDate(
  option: QuickSchedule,
  now: Date,
  startOfWeek: 'monday' | 'sunday' = 'monday',
  prefs: SchedulePrefs = {}
): string | null {
  const today = startOfDay(now)
  switch (option) {
    case 'today':
      return formatDateKey(today)
    case 'tomorrow':
      return formatDateKey(addDays(today, 1))
    case 'weekend':
      // The coming weekend day of the preferences (Saturday by default).
      return weekendDate(today, prefs.weekendStartDay)
    case 'nextWeek':
      // The chosen day of the next calendar week (Monday by default).
      return nextWeekDate(today, prefs.nextWeekDay, startOfWeek)
    case 'none':
      return null
  }
}
