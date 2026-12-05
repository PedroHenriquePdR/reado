import { formatDateKey, parseDateKey } from '@shared/date'
import { isOverdue, taskDueDateKey } from '@shared/due'
import type { Task } from '@shared/types'

export type DueTone = 'overdue' | 'today' | 'tomorrow' | 'nextWeek' | 'future' | 'muted'

const shortDate = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'short'
})

const longDate = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long'
})

const weekdayShort = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short'
})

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

const clock = {
  '12': new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: true }),
  '24': new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false })
}
const dateWithYear = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric'
})

/** Built once: an Intl formatter per row was a cost with 10 000 tasks (E36). */
export function formatClock(date: Date, timeFormat: '12' | '24'): string {
  return clock[timeFormat].format(date)
}

export function formatDateLabel(
  dateKey: string,
  todayKey: string,
  options: { withYear?: boolean; verbose?: boolean } = {}
): string {
  if (dateKey === todayKey) return 'Hoje'
  const today = parseDateKey(todayKey)
  const date = parseDateKey(dateKey)
  const diff = Math.round((date.getTime() - today.getTime()) / 86_400_000)
  if (diff === 1) return 'Amanhã'
  if (diff === -1) return 'Ontem'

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

export function formatDue(
  task: Pick<Task, 'dueDate' | 'dueDatetime' | 'isCompleted'>,
  now: Date,
  timeFormat: '12' | '24'
): string | null {
  const dueKey = taskDueDateKey(task)
  if (!dueKey) return null

  const todayKey = formatDateKey(now)
  const day = formatDateLabel(dueKey, todayKey)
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
  if (!dueKey) return 'muted'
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

const monthShort = new Intl.DateTimeFormat('pt-BR', { month: 'short' })
const weekdayLong = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' })

/**
 * Title of a day group, as in the original (plan E23g): "Hoje · 4 dez",
 * "Amanhã · 5 dez", "Segunda-feira · 7 dez"; the year only when it is not
 * this year ("Sexta-feira · 15 jan 2027").
 */
export function formatGroupTitle(dateKey: string, todayKey: string): string {
  const date = parseDateKey(dateKey)
  const today = parseDateKey(todayKey)
  const diff = Math.round((date.getTime() - today.getTime()) / 86_400_000)
  const label =
    diff === 0 ? 'Hoje' : diff === 1 ? 'Amanhã' : diff === -1 ? 'Ontem' : capitalize(weekdayLong.format(date))
  const month = monthShort.format(date).replace('.', '')
  const year = date.getFullYear() !== today.getFullYear() ? ` ${date.getFullYear()}` : ''
  return `${label} · ${date.getDate()} ${month}${year}`
}

export function formatShortDate(dateKey: string): string {
  return shortDate.format(parseDateKey(dateKey)).replace('.', '')
}
