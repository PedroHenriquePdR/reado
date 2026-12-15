import { addDays, formatDateKey, parseDateKey } from './date'

/**
 * Productivity goals (plan E26, decision 24): daily and weekly goals, the
 * streaks of days and weeks that met them, days off and vacation that
 * neither count nor break a streak, and the original's karma levels.
 * Pure: the main process and the renderer share it.
 */

/** 1 = Monday … 7 = Sunday, as the original. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

/** Vacation mode, on from `start` until `end` (null: still on). */
export interface VacationPeriod {
  start: string
  end: string | null
}

export interface GoalRules {
  dailyGoal: number
  weeklyGoal: number
  daysOff: Weekday[]
  vacationPeriods: VacationPeriod[]
  startOfWeek: 'monday' | 'sunday'
}

export interface Streak {
  current: number
  longest: { length: number; start: string; end: string } | null
}

/** The loop never walks more than this many days or weeks back. */
const MAX_DAYS = 3_660
const MAX_WEEKS = 530

export function isoWeekday(day: string): Weekday {
  const weekday = parseDateKey(day).getDay()
  return (weekday === 0 ? 7 : weekday) as Weekday
}

export function onVacation(day: string, periods: VacationPeriod[]): boolean {
  return periods.some((period) => day >= period.start && (period.end === null || day <= period.end))
}

/** A day that neither counts nor breaks the daily streak. */
function restDay(day: string, rules: GoalRules): boolean {
  return rules.daysOff.includes(isoWeekday(day)) || onVacation(day, rules.vacationPeriods)
}

export function weekStart(day: string, startOfWeek: GoalRules['startOfWeek']): string {
  const date = parseDateKey(day)
  const offset = startOfWeek === 'monday' ? (date.getDay() + 6) % 7 : date.getDay()
  return formatDateKey(addDays(date, -offset))
}

/**
 * Walks the units from oldest to newest: a met unit grows the run, a rest
 * unit is skipped, any other unit ends it. The newest unit, still open,
 * only adds when met.
 */
function walk(units: Array<{ key: string; end: string; met: boolean; rest: boolean }>): Streak {
  let run = 0
  let runStart = ''
  let runEnd = ''
  let longest: Streak['longest'] = null
  units.forEach((unit, index) => {
    if (unit.rest) return
    const open = index === units.length - 1
    if (unit.met) {
      if (run === 0) runStart = unit.key
      run += 1
      runEnd = unit.end
      if (!longest || run > longest.length) longest = { length: run, start: runStart, end: runEnd }
    } else if (!open) {
      run = 0
    }
  })
  return { current: run, longest }
}

export function dailyStreak(counts: Map<string, number>, rules: GoalRules, today: string): Streak {
  if (rules.dailyGoal <= 0) return { current: 0, longest: null }
  const first = [...counts.keys()].sort()[0]
  if (!first) return { current: 0, longest: null }
  const units: Array<{ key: string; end: string; met: boolean; rest: boolean }> = []
  let day = first < formatDateKey(addDays(parseDateKey(today), -MAX_DAYS)) ? formatDateKey(addDays(parseDateKey(today), -MAX_DAYS)) : first
  while (day <= today) {
    units.push({ key: day, end: day, met: (counts.get(day) ?? 0) >= rules.dailyGoal, rest: restDay(day, rules) })
    day = formatDateKey(addDays(parseDateKey(day), 1))
  }
  return walk(units)
}

export function weeklyStreak(counts: Map<string, number>, rules: GoalRules, today: string): Streak {
  if (rules.weeklyGoal <= 0) return { current: 0, longest: null }
  const first = [...counts.keys()].sort()[0]
  if (!first) return { current: 0, longest: null }
  const totals = new Map<string, number>()
  for (const [day, count] of counts) {
    if (day > today) continue
    const start = weekStart(day, rules.startOfWeek)
    totals.set(start, (totals.get(start) ?? 0) + count)
  }
  const units: Array<{ key: string; end: string; met: boolean; rest: boolean }> = []
  const last = weekStart(today, rules.startOfWeek)
  let start = weekStart(first, rules.startOfWeek)
  const floor = formatDateKey(addDays(parseDateKey(last), -7 * MAX_WEEKS))
  if (start < floor) start = floor
  while (start <= last) {
    const days = Array.from({ length: 7 }, (_, index) => formatDateKey(addDays(parseDateKey(start), index)))
    units.push({
      key: start,
      end: days[6],
      met: (totals.get(start) ?? 0) >= rules.weeklyGoal,
      // A week touched by vacation does not break the streak.
      rest: days.some((day) => day <= today && onVacation(day, rules.vacationPeriods))
    })
    start = formatDateKey(addDays(parseDateKey(start), 7))
  }
  return walk(units)
}

/** The last `count` weeks, oldest first, with their completions. */
export function lastWeeks(
  counts: Map<string, number>,
  startOfWeek: GoalRules['startOfWeek'],
  today: string,
  count: number
): Array<{ start: string; end: string; count: number }> {
  const current = weekStart(today, startOfWeek)
  return Array.from({ length: count }, (_, index) => {
    const start = formatDateKey(addDays(parseDateKey(current), -7 * (count - 1 - index)))
    const end = formatDateKey(addDays(parseDateKey(start), 6))
    let total = 0
    for (const [day, value] of counts) if (day >= start && day <= end && day <= today) total += value
    return { start, end, count: total }
  })
}

/** The original's karma levels and where each starts. */
export const KARMA_LEVELS = [
  ['beginner', 0],
  ['novice', 500],
  ['intermediate', 2_500],
  ['professional', 5_000],
  ['expert', 7_500],
  ['master', 10_000],
  ['grandmaster', 20_000],
  ['enlightened', 50_000]
] as const

export type KarmaLevel = (typeof KARMA_LEVELS)[number][0]

export function karmaLevel(points: number): { level: KarmaLevel; next: number | null; remaining: number } {
  let index = 0
  KARMA_LEVELS.forEach(([, min], position) => {
    if (points >= min) index = position
  })
  const next = KARMA_LEVELS[index + 1]?.[1] ?? null
  return { level: KARMA_LEVELS[index][0], next, remaining: next === null ? 0 : next - points }
}

/** Turning vacation on opens a period; turning it off closes the open one. */
export function toggleVacation(periods: VacationPeriod[], on: boolean, today: string): VacationPeriod[] {
  const open = periods.some((period) => period.end === null)
  if (on) return open ? periods : [...periods, { start: today, end: null }]
  return periods.map((period) => (period.end === null ? { ...period, end: today } : period))
}
