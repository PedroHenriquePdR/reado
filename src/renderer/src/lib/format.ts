import { formatDateKey, parseDateKey } from '@shared/date'
import { isOverdue, taskDueDateKey } from '@shared/due'
import type { Task } from '@shared/types'
import { intlLocale, uiT } from './locale'
import { isCalendarDay } from './calendarGrid'

export type DueTone = 'overdue' | 'today' | 'tomorrow' | 'nextWeek' | 'future' | 'muted'

/**
 * Formatters of the interface language (plan E27c2), built once per
 * language: an Intl formatter per row was a cost with 10 000 tasks (E36).
 */
interface Formatters {
  shortDate: Intl.DateTimeFormat
  longDate: Intl.DateTimeFormat
  weekdayShort: Intl.DateTimeFormat
  dateWithYear: Intl.DateTimeFormat
  monthShort: Intl.DateTimeFormat
  weekdayLong: Intl.DateTimeFormat
  clock: Record<'12' | '24', Intl.DateTimeFormat>
}
const cache = new Map<string, Formatters>()

/** Intl instances remember the system zone from when they were built. */
export function resetDateFormatters(): void {
  cache.clear()
}

function formatters(): Formatters {
  const locale = intlLocale()
  let found = cache.get(locale)
  if (!found) {
    found = {
      shortDate: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }),
      longDate: new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }),
      weekdayShort: new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' }),
      dateWithYear: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }),
      monthShort: new Intl.DateTimeFormat(locale, { month: 'short' }),
      weekdayLong: new Intl.DateTimeFormat(locale, { weekday: 'long' }),
      clock: {
        '12': new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hour12: true }),
        '24': new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hour12: false })
      }
    }
    cache.set(locale, found)
  }
  return found
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

export { taskDueDateKey }

export function completedDateKey(task: Pick<Task, 'completedAt'>): string | null {
  if (!task.completedAt) return null
  const date = new Date(task.completedAt)
  if (Number.isNaN(date.getTime())) return null
  return formatDateKey(date)
}

export function formatClock(date: Date, timeFormat: '12' | '24'): string {
  return formatters().clock[timeFormat].format(date)
}

export function formatDateLabel(
  dateKey: string,
  todayKey: string,
  options: { withYear?: boolean; verbose?: boolean } = {}
): string {
  const t = uiT()
  if (!isCalendarDay(dateKey)) return t('views.invalidDate')
  if (dateKey === todayKey) return t('dates.today')
  const today = parseDateKey(todayKey)
  const date = parseDateKey(dateKey)
  const diff = Math.round((date.getTime() - today.getTime()) / 86_400_000)
  if (diff === 1) return t('dates.tomorrow')
  if (diff === -1) return t('dates.yesterday')

  const { longDate, dateWithYear, weekdayShort } = formatters()
  if (options.verbose) {
    const formatted = longDate.format(date)
    return capitalize(formatted)
  }

  const needsYear = options.withYear || date.getFullYear() !== today.getFullYear()
  if (needsYear) {
    return dateWithYear.format(date).replace('.', '')
  }

  return weekdayShort.format(date).replace('.', '')
}

/**
 * A task row's date, as the original (plan E62): "Hoje", "Amanhã", "Ontem";
 * the weekday in the next 7 days; else the month first, "dez 20", with the
 * year outside the current one ("fev 23 2024").
 */
export function formatRowDate(dateKey: string, todayKey: string): string {
  const t = uiT()
  if (!isCalendarDay(dateKey)) return t('views.invalidDate')
  const today = parseDateKey(todayKey)
  const date = parseDateKey(dateKey)
  const diff = Math.round((date.getTime() - today.getTime()) / 86_400_000)
  if (diff === 0) return t('dates.today')
  if (diff === 1) return t('dates.tomorrow')
  if (diff === -1) return t('dates.yesterday')
  const { monthShort, weekdayLong } = formatters()
  if (diff > 1 && diff <= 7) return capitalize(weekdayLong.format(date))
  const year = date.getFullYear() !== today.getFullYear() ? ` ${date.getFullYear()}` : ''
  return `${monthShort.format(date).replace('.', '')} ${date.getDate()}${year}`
}

export function formatDue(
  task: Pick<Task, 'dueDate' | 'dueDatetime' | 'isCompleted'>,
  now: Date,
  timeFormat: '12' | '24'
): string | null {
  const dueKey = taskDueDateKey(task)
  if (!dueKey) return null

  const todayKey = formatDateKey(now)
  const day = formatRowDate(dueKey, todayKey)
  if (task.dueDatetime) {
    const date = new Date(task.dueDatetime)
    if (!Number.isNaN(date.getTime())) {
      return `${day} ${formatClock(date, timeFormat)}`
    }
  }
  return day
}

export function dueTone(
  task: Pick<Task, 'dueDate' | 'dueDatetime' | 'isCompleted'>,
  now: Date
): DueTone {
  if (task.isCompleted) return 'muted'
  const dueKey = taskDueDateKey(task)
  if (!dueKey || !isCalendarDay(dueKey)) return 'muted'
  // A time that has passed is overdue even today (plan E6d).
  if (isOverdue(task, now)) return 'overdue'
  // Calendar days, as the original colors them: tomorrow orange, the next
  // 7 days purple, later the default (E39f).
  const days = calendarDaysBetween(formatDateKey(now), dueKey)
  if (days <= 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days <= 7) return 'nextWeek'
  return 'future'
}

function calendarDaysBetween(fromKey: string, toKey: string): number {
  const from = parseDateKey(fromKey)
  const to = parseDateKey(toKey)
  const utc = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.round((utc(to) - utc(from)) / 86_400_000)
}


/**
 * Title of a day group, as the installed original (checked after v0.9.0):
 * "dez 12 · Sábado", and "dez 6 · Hoje · Domingo" for today (also Amanhã and
 * Ontem); the year only when it is not this year ("jan 15 2027 · Sexta-feira").
 */
export function formatGroupTitle(dateKey: string, todayKey: string): string {
  if (!isCalendarDay(dateKey)) return uiT()('views.invalidDate')
  const date = parseDateKey(dateKey)
  const today = parseDateKey(todayKey)
  const diff = Math.round((date.getTime() - today.getTime()) / 86_400_000)
  const t = uiT()
  const { monthShort, weekdayLong } = formatters()
  const relative =
    diff === 0 ? t('dates.today') : diff === 1 ? t('dates.tomorrow') : diff === -1 ? t('dates.yesterday') : null
  const weekday = capitalize(weekdayLong.format(date))
  const month = monthShort.format(date).replace('.', '')
  const year = date.getFullYear() !== today.getFullYear() ? ` ${date.getFullYear()}` : ''
  // The month first in both languages, as the original ("dez 6", "Dec 6").
  const day = `${month} ${date.getDate()}${year}`
  return relative ? `${day} · ${relative} · ${weekday}` : `${day} · ${weekday}`
}

export function formatShortDate(dateKey: string): string {
  return formatters().shortDate.format(parseDateKey(dateKey)).replace('.', '')
}
