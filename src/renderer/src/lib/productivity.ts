import { addDays, formatDateKey } from '@shared/date'
import type { CompletionRecord, ProductivityData } from '@shared/types'

/**
 * Productivity from the completions log (plan E7): recurring tasks count
 * once per occurrence and archived/deleted tasks keep their points. The
 * main process aggregates (productivity:stats); this turns it into the
 * numbers of the view for a given "now".
 */

export interface DailyCompletion {
  dateKey: string
  label: string
  count: number
}

export interface KarmaStats {
  totalCompleted: number
  completedToday: number
  completedWeek: number
  points: number
  streak: number
  daily: DailyCompletion[]
}

export interface CompletionGroup {
  dateKey: string
  items: CompletionRecord[]
}

export const EMPTY_PRODUCTIVITY: ProductivityData = {
  totalCompleted: 0,
  points: 0,
  days: [],
  recent: [],
  dayCounts: [],
  firstDay: null
}

export function buildKarmaStats(
  data: ProductivityData,
  now = new Date(),
  locale = 'pt-BR'
): KarmaStats {
  const todayKey = formatDateKey(now)
  const weekStart = formatDateKey(addDays(now, -6))
  const perDay = new Map<string, number>()
  for (const record of data.recent) {
    perDay.set(record.completedDay, (perDay.get(record.completedDay) ?? 0) + 1)
  }

  // Consecutive days with at least one completion, ending today (or
  // yesterday when nothing was completed yet today).
  const days = new Set(data.days)
  let streak = 0
  let cursor = days.has(todayKey) ? now : addDays(now, -1)
  while (days.has(formatDateKey(cursor)) && streak < data.days.length) {
    streak += 1
    cursor = addDays(cursor, -1)
  }

  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' })
  const daily = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(now, index - 6)
    const dateKey = formatDateKey(date)
    return {
      dateKey,
      label: weekday.format(date).replace('.', ''),
      count: perDay.get(dateKey) ?? 0
    }
  })

  return {
    totalCompleted: data.totalCompleted,
    completedToday: perDay.get(todayKey) ?? 0,
    completedWeek: data.recent.filter(
      (record) => record.completedDay >= weekStart && record.completedDay <= todayKey
    ).length,
    points: data.points,
    streak,
    daily
  }
}

export function groupCompletedByDay(
  records: CompletionRecord[],
  days = 30,
  now = new Date()
): CompletionGroup[] {
  const cutoff = formatDateKey(addDays(now, -(days - 1)))
  const groups = new Map<string, CompletionRecord[]>()
  for (const record of [...records].sort((a, b) => (a.completedAt < b.completedAt ? 1 : -1))) {
    if (record.completedDay < cutoff) continue
    const list = groups.get(record.completedDay) ?? []
    list.push(record)
    groups.set(record.completedDay, list)
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([dateKey, items]) => ({ dateKey, items }))
}
