import { addDays, addMonths, formatDateKey, parseDateKey } from '@shared/date'

/**
 * Month grid of the date picker (plan E13b): 6 weeks × 7 days, starting on
 * the configured first day of the week (0 = Sunday, 1 = Monday).
 */
export function monthGrid(year: number, month: number, weekStartsOn: 0 | 1): string[][] {
  const first = new Date(year, month, 1)
  const start = addDays(first, -((first.getDay() - weekStartsOn + 7) % 7))
  return Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => formatDateKey(addDays(start, week * 7 + day)))
  )
}

/** The day `days` away (arrow keys move by 1 and 7). */
export function shiftDay(dayKey: string, days: number): string {
  return formatDateKey(addDays(parseDateKey(dayKey), days))
}

/** The same day `months` away, clamped to the end of shorter months. */
export function shiftMonth(dayKey: string, months: number): string {
  const date = parseDateKey(dayKey)
  const target = addMonths(new Date(date.getFullYear(), date.getMonth(), 1), months)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(date.getDate(), lastDay))
  return formatDateKey(target)
}

/** Short weekday names in grid order (e.g. "seg" … "dom"). */
export function weekdayNames(weekStartsOn: 0 | 1, locale: string): string[] {
  const format = new Intl.DateTimeFormat(locale, { weekday: 'short' })
  // 4 Jan 2026 is a Sunday.
  return Array.from({ length: 7 }, (_, index) =>
    format.format(new Date(2026, 0, 4 + ((weekStartsOn + index) % 7))).replace('.', '')
  )
}
