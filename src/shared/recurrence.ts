import { RRule, type Options } from 'rrule'
import { pad2 } from './date'

/**
 * Recurrence engine (plan E8). Pure: every function takes `now` explicitly.
 *
 * rrule computes weekdays and month days in UTC. Feeding it local instants
 * (as before) moved occurrences to the wrong day: in São Paulo a "Monday
 * 22:00" task advanced to Sunday, in Tokyo a dateless Monday task to
 * Tuesday. Here every date is "floating": the local wall-clock components
 * are written as a UTC instant, rrule works on them, and the result is read
 * back with getUTC*. The wall-clock time is kept across DST changes too.
 */

export type RecurrenceMode = 'due' | 'completion'

// Hourly since plan E48b ("a cada 3 horas"); minutes and seconds stay out.
const ALLOWED_FREQUENCIES = new Set([RRule.HOURLY, RRule.DAILY, RRule.WEEKLY, RRule.MONTHLY, RRule.YEARLY])
const FORBIDDEN_PARTS = ['DTSTART', 'BYHOUR', 'BYMINUTE', 'BYSECOND', 'TZID']

/**
 * Null when `rule` is a recurrence the app can advance: parseable, with a
 * daily/weekly/monthly/yearly FREQ, INTERVAL 1–999 and no time-of-day or
 * start parts (the task's due date/time is the anchor). Otherwise the reason.
 */
export function rruleProblem(rule: string): string | null {
  const text = rule.trim()
  if (!text) return 'A regra de recorrência está vazia'
  if (text.length > 500) return 'A regra de recorrência é longa demais'
  const upper = text.toUpperCase()
  for (const part of FORBIDDEN_PARTS) {
    if (upper.includes(`${part}=`) || upper.includes(`${part}:`)) {
      return `A regra de recorrência não pode conter ${part}`
    }
  }
  let options: Partial<Options>
  try {
    options = RRule.parseString(text)
  } catch {
    return 'Regra de recorrência inválida'
  }
  if (options.freq === undefined || !ALLOWED_FREQUENCIES.has(options.freq)) {
    return 'A recorrência precisa ser por hora, diária, semanal, mensal ou anual'
  }
  const interval = options.interval ?? 1
  if (!Number.isInteger(interval) || interval < 1 || interval > 999) {
    return 'O intervalo da recorrência deve ficar entre 1 e 999'
  }
  return null
}

export function isValidRRule(rule: string): boolean {
  return rruleProblem(rule) === null
}

/** "Every month on day N": days 29–31 fall back to the month's last day. */
export function monthlyDayRule(day: number): string {
  const clamped = Math.max(1, Math.min(31, Math.trunc(day)))
  if (clamped <= 28) return `FREQ=MONTHLY;BYMONTHDAY=${clamped}`
  const days: number[] = []
  for (let value = 28; value <= clamped; value += 1) days.push(value)
  return `FREQ=MONTHLY;BYMONTHDAY=${days.join(',')};BYSETPOS=-1`
}

interface Parts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

function localParts(date: Date): Parts {
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    hour: date.getHours(),
    minute: date.getMinutes()
  }
}

function keyParts(key: string): Pick<Parts, 'year' | 'month' | 'day'> {
  const [year, month, day] = key.split('-').map(Number)
  return { year, month, day }
}

function keyOf(parts: Pick<Parts, 'year' | 'month' | 'day'>): string {
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`
}

/** Wall-clock components written as a UTC instant (what rrule works on). */
function floating(parts: Parts, second = 0, millisecond = 0): Date {
  return new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, second, millisecond)
  )
}

function fromFloating(date: Date): Parts {
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes()
  }
}

/** Local wall-clock instant for floating parts, as stored in due_datetime. */
function toLocalIso(parts: Parts): string {
  return new Date(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute).toISOString()
}

function withCount(rule: string, count: number): string {
  return rule.replace(/COUNT=\d+/i, `COUNT=${count}`)
}

/** "every N workday" (plan E48b, Todoist help): DAILY, INTERVAL and the five weekdays. */
const WORKDAY_STEP = /^FREQ=DAILY;INTERVAL=(\d{1,3});BYDAY=MO,TU,WE,TH,FR$/i

function workdayStep(rule: string): number | null {
  const match = WORKDAY_STEP.exec(rule.replace(/;(?:COUNT=\d+|UNTIL=[^;]+)/gi, '').trim())
  return match ? Number(match[1]) : null
}

function isWorkday(parts: Pick<Parts, 'year' | 'month' | 'day'>): boolean {
  const weekday = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay()
  return weekday !== 0 && weekday !== 6
}

/** Weekdays strictly after the anchor, through the local day of completion. */
function elapsedWorkdays(anchor: Parts, today: Parts): number {
  const start = floating({ ...anchor, hour: 0, minute: 0 })
  const days = Math.max(0, (floating(today).getTime() - start.getTime()) / 86_400_000)
  let result = 5 * Math.floor(days / 7)
  for (let day = 1; day <= days % 7; day += 1) {
    const weekday = (start.getUTCDay() + day) % 7
    if (weekday !== 0 && weekday !== 6) result += 1
  }
  return result
}

function addWorkdays(key: string, count: number): string {
  const date = new Date(`${key}T00:00:00Z`)
  // Keep the final weekday in the loop, including when starting on a weekend.
  const weeks = Math.floor((count - 1) / 5)
  date.setUTCDate(date.getUTCDate() + weeks * 7)
  let left = count - weeks * 5
  while (left > 0) {
    date.setUTCDate(date.getUTCDate() + 1)
    if (isWorkday({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() })) left -= 1
  }
  return keyOf({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() })
}

export interface DueState {
  dueDate: string | null
  dueDatetime: string | null
}

export interface NextDue {
  dueDate: string
  dueDatetime: string | null
  /** The rule to store from now on (COUNT decremented). */
  rrule: string
}

/**
 * Next due date after completing a recurring task, or null when the series
 * is over (COUNT exhausted, UNTIL passed) or the rule cannot be advanced.
 *
 * - mode 'due' (default): the first occurrence strictly after
 *   max(due day, today). Completing early advances one step; completing an
 *   overdue task jumps to the future instead of another past date.
 * - mode 'completion' ("a partir da conclusão", Todoist's every!): the
 *   pattern restarts from today at the task's time.
 */
export function nextOccurrence(input: DueState & {
  rrule: string
  mode?: RecurrenceMode
  now: Date
}): NextDue | null {
  if (rruleProblem(input.rrule)) return null
  const mode = input.mode ?? 'due'
  const options = RRule.parseString(input.rrule)
  const today = { ...localParts(input.now), hour: 0, minute: 0 }

  const hasTime = Boolean(input.dueDatetime)
  const dueInstant = input.dueDatetime ? new Date(input.dueDatetime) : null
  const due: Parts =
    dueInstant && !Number.isNaN(dueInstant.getTime())
      ? localParts(dueInstant)
      : input.dueDate
        ? { ...keyParts(input.dueDate), hour: 0, minute: 0 }
        : today
  const anchor = mode === 'completion' ? { ...today, hour: due.hour, minute: due.minute } : due

  // Every N working days (plan E48b): the series stays anchored at its
  // date (completion mode: today), and the next one is after today.
  const step = workdayStep(input.rrule)
  if (step && step > 1) {
    const advances = Math.floor(elapsedWorkdays(anchor, today) / step) + 1
    const count = options.count == null ? null : options.count - advances
    if (count !== null && count <= 0) return null
    const key = addWorkdays(keyOf(anchor), step * advances)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null
    const parts = keyParts(key)
    if (options.until && floating({ ...parts, hour: due.hour, minute: due.minute }) > options.until) return null
    return {
      dueDate: key,
      dueDatetime: hasTime ? toLocalIso({ ...parts, hour: due.hour, minute: due.minute }) : null,
      rrule: count !== null ? withCount(input.rrule, count) : input.rrule
    }
  }

  // Every N hours (plan E48b): counted from the task's time, or from now
  // with every!; the next one is in the future and keeps its own time.
  if (options.freq === RRule.HOURLY) {
    const nowParts = localParts(input.now)
    const start = mode === 'completion' || !hasTime ? nowParts : due
    const rule = new RRule({ ...options, count: null, dtstart: floating(start) })
    const base = mode === 'completion' ? nowParts : [floating(due), floating(nowParts)].sort((a, b) => a.getTime() - b.getTime())[1]
    const next = rule.after(base instanceof Date ? base : floating(base), false)
    if (!next) return null
    const parts = fromFloating(next)
    const count = options.count ?? null
    if (count !== null && count <= 1) return null
    return {
      dueDate: keyOf(parts),
      dueDatetime: toLocalIso(parts),
      rrule: count !== null ? withCount(input.rrule, count - 1) : input.rrule
    }
  }

  const count = options.count ?? null
  if (mode === 'completion' && count !== null && count <= 1) return null
  const rule = new RRule({
    ...options,
    // In completion mode COUNT counts completions, not occurrences from today.
    count: mode === 'completion' ? null : count,
    dtstart: floating(anchor)
  })

  const baseKey =
    mode === 'completion' ? keyOf(today) : [keyOf(due), keyOf(today)].sort().at(-1)!
  const endOfBase = floating({ ...keyParts(baseKey), hour: 23, minute: 59 }, 59, 999)
  const next = rule.after(endOfBase, false)
  if (!next) return null

  let rrule = input.rrule
  if (count !== null) {
    if (mode === 'completion') {
      rrule = withCount(input.rrule, count - 1)
    } else {
      // Occurrences from the current due date up to `next`; what is left of
      // the series starts at `next`.
      const index = rule.all((date) => date.getTime() <= next.getTime()).length - 1
      rrule = withCount(input.rrule, count - index)
    }
  }

  const parts = fromFloating(next)
  return {
    dueDate: keyOf(parts),
    dueDatetime: hasTime ? toLocalIso({ ...parts, hour: due.hour, minute: due.minute }) : null,
    rrule
  }
}

/**
 * First occurrence on or after today, for a recurrence created without a
 * date (or for the first due date of "todo mês dia 31"). `time` keeps a
 * wall-clock time when the task has one.
 */
export function firstOccurrenceOnOrAfter(input: {
  rrule: string
  now: Date
  time?: { hour: number; minute: number } | null
}): { dueDate: string; dueDatetime: string | null } | null {
  if (rruleProblem(input.rrule)) return null
  const options = RRule.parseString(input.rrule)
  const today = { ...localParts(input.now), hour: 0, minute: 0 }
  const start = {
    ...today,
    hour: input.time?.hour ?? 0,
    minute: input.time?.minute ?? 0
  }
  // An interval in workdays starts on the next working day. Applying the
  // calendar interval before BYDAY would make Saturday + 3 start on Tuesday.
  const firstDay = workdayStep(input.rrule) && !isWorkday(start)
    ? { ...start, ...keyParts(addWorkdays(keyOf(start), 1)) }
    : start
  const rule = new RRule({ ...options, dtstart: floating(firstDay) })
  const first = rule.after(floating(today), true)
  if (!first) return null
  const parts = fromFloating(first)
  return {
    dueDate: keyOf(parts),
    dueDatetime: input.time ? toLocalIso({ ...parts, hour: start.hour, minute: start.minute }) : null
  }
}
