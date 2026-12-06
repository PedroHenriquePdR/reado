import { dailyStreak, karmaLevel, lastWeeks, weeklyStreak, type GoalRules, type KarmaLevel, type Streak } from '@shared/goals'
import { addDays, formatDateKey } from '@shared/date'
import type { AppSettings, ProductivityData } from '@shared/types'

/**
 * Productivity from the completions log (plan E7): recurring tasks count
 * once per occurrence and archived/deleted tasks keep their points. The
 * main process aggregates (productivity:stats); this turns it into the
 * numbers of the view for a given "now".
 */

export const EMPTY_PRODUCTIVITY: ProductivityData = {
  totalCompleted: 0,
  points: 0,
  days: [],
  recent: [],
  dayCounts: [],
  firstDay: null
}

export interface GoalStats {
  daily: { done: number; goal: number; met: boolean; streak: Streak }
  weekly: { done: number; goal: number; met: boolean; streak: Streak }
  /** The last 7 days, oldest first, with each project's part (plan E26e). */
  last7: Array<{ day: string; count: number; byProject: Array<{ projectId: string | null; count: number }> }>
  /** The last 4 weeks by the chosen start of week. */
  weeks: Array<{ start: string; end: string; count: number }>
  karma: { points: number; level: KarmaLevel; next: number | null; remaining: number; trend: Array<{ day: string; total: number }> }
}

/** What the original's productivity tabs show (plan E26): Diário, Semanal and Karma. */
export function buildGoalStats(data: ProductivityData, settings: AppSettings, now = new Date()): GoalStats {
  const today = formatDateKey(now)
  const counts = new Map(data.dayCounts.map((item) => [item.day, item.count]))
  for (const record of data.recent) if (!counts.has(record.completedDay)) counts.set(record.completedDay, 0)
  // The recent log is the source for the last days (it has the projects).
  const recentCounts = new Map<string, number>()
  for (const record of data.recent) recentCounts.set(record.completedDay, (recentCounts.get(record.completedDay) ?? 0) + 1)
  for (const [day, count] of recentCounts) counts.set(day, count)
  const rules: GoalRules = {
    dailyGoal: settings.dailyGoal,
    weeklyGoal: settings.weeklyGoal,
    daysOff: settings.daysOff,
    vacationPeriods: settings.vacationPeriods,
    startOfWeek: settings.startOfWeek
  }
  const weeks = lastWeeks(counts, settings.startOfWeek, today, 4)
  const doneToday = counts.get(today) ?? 0
  const doneWeek = weeks[weeks.length - 1].count

  const last7 = Array.from({ length: 7 }, (_, index) => {
    const day = formatDateKey(addDays(now, index - 6))
    const parts = new Map<string | null, number>()
    for (const record of data.recent) {
      if (record.completedDay === day) parts.set(record.projectId, (parts.get(record.projectId) ?? 0) + 1)
    }
    return {
      day,
      count: counts.get(day) ?? 0,
      byProject: [...parts.entries()].map(([projectId, count]) => ({ projectId, count })).sort((a, b) => b.count - a.count)
    }
  })

  // The karma at the end of each of the last 7 days: today's total minus
  // what came after that day.
  const pointsAfter = (day: string): number =>
    data.dayCounts.filter((item) => item.day > day).reduce((sum, item) => sum + item.points, 0)
  const trend = last7.map(({ day }) => ({ day, total: Math.max(0, data.points - pointsAfter(day)) }))

  return {
    daily: { done: doneToday, goal: settings.dailyGoal, met: settings.dailyGoal > 0 && doneToday >= settings.dailyGoal, streak: dailyStreak(counts, rules, today) },
    weekly: { done: doneWeek, goal: settings.weeklyGoal, met: settings.weeklyGoal > 0 && doneWeek >= settings.weeklyGoal, streak: weeklyStreak(counts, rules, today) },
    last7,
    weeks,
    karma: { points: data.points, ...karmaLevel(data.points), trend }
  }
}

/**
 * The goal a completion just met (plan E26d): the day's count reached the
 * daily goal exactly, or else the week's reached the weekly one. Null with
 * the celebrations off or the goal at 0, and on any later completion.
 */
export function goalReached(data: ProductivityData, settings: AppSettings, now = new Date()): 'daily' | 'weekly' | null {
  if (!settings.celebrations) return null
  const today = formatDateKey(now)
  const counts = new Map(data.dayCounts.map((item) => [item.day, item.count]))
  if (settings.dailyGoal > 0 && (counts.get(today) ?? 0) === settings.dailyGoal) return 'daily'
  const week = lastWeeks(counts, settings.startOfWeek, today, 1)[0]
  if (settings.weeklyGoal > 0 && week.count === settings.weeklyGoal) return 'weekly'
  return null
}
