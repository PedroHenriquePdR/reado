import { RRule, type Options } from 'rrule'
import { pad2 } from './date'
import { effectiveDatetime, storedClock } from './floating-time'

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

/** A day without a time includes the whole final day in the local calendar. */
function ruleOptions(text: string): Partial<Options> {
  const options = RRule.parseString(text.replace(/(UNTIL=\d{8})(?=;|$)/i, '$1T235959Z'))
  // The editor also serializes an inclusive day as T235959Z.
  if (/UNTIL=\d{8}(?:T235959Z?)?(?=;|$)/i.test(text)) options.until?.setUTCMilliseconds(999)
  return options
}

function validUntil(raw: string): boolean {
  const parts = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})Z?)?$/i.exec(raw)
  if (!parts) return false
  const [, y, m, d, h = '00', min = '00', sec = '00'] = parts
  const stamp = `${y}-${m}-${d}T${h}:${min}:${sec}.000Z`
  const date = new Date(stamp)
  return Number.isFinite(date.getTime()) && date.toISOString() === stamp
}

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
  // The library merges multi-line inputs. We persist just one RRULE
  // and rewrite its count in place when a task is completed.
  const body = upper.replace(/^RRULE:/, '')
  if (/[:\r\n]/.test(body)) return 'Regra de recorrência inválida'
  const fields = body.split(';')
  const counts = fields.filter(field => field.startsWith('COUNT=')).map(field => field.slice(6))
  if (counts.length > 1 || counts.some(value => !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1)) {
    return 'A quantidade de ocorrências deve ser um inteiro positivo'
  }
  const ends = fields.filter(field => field.startsWith('UNTIL=')).map(field => field.slice(6))
  if (ends.length > 1 || ends.some(value => !validUntil(value))) {
    return 'A data final da repetição é inválida'
  }
  let options: Partial<Options>
  try {
    options = ruleOptions(text)
    // Parsing accepts invalid positions and weekdays that would throw
    // only when opening the calendar or completing the task.
    if (fields.some(field => field.startsWith('BY'))) new RRule(options)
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

function asInstant(date: Date): Date {
  const parts = fromFloating(date)
  return new Date(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute,
    date.getUTCSeconds(), date.getUTCMilliseconds())
}

/** Count each effective occurrence once. A spring gap can map two
 * slots to one instant. A repeated hour never adds an extra slot.
 * Compare elapsed time in day-sized blocks, stopping at the limit
 * without constructing the individual dates of a long overdue series. */
function hourlyCount(origin: Date, slots: number, step: number, limit: number): number {
  const block = Math.max(1, Math.floor(86_400_000 / step))
  let total = 1
  let previous = asInstant(origin).getTime()
  for (let first = 1; first < slots && total < limit; first += block) {
    const size = Math.min(slots - first, block)
    const last = new Date(origin.getTime() + (first + size - 1) * step)
    const end = asInstant(last).getTime()
    total += Math.min(size, Math.max(0, Math.ceil((end - previous) / step)))
    previous = end
  }
  return total
}

/** During a clock change, a missing hour can be normalized beyond UNTIL. */
function laterThan(until: Date | null | undefined, instant: string | null): boolean {
  if (!until || !instant) return false
  const date = new Date(instant)
  return floating(localParts(date), date.getSeconds(), date.getMilliseconds()) > until
}

/** Check after resolving the first occurrence. An ended series without
 * a start is not a dateless task. The picker also accepts drafts. */
export function invalidSeriesStart(rule: string, due: DueState): boolean {
  return due.dueDate ? pastRecurrenceEnd(rule, due) : /UNTIL=/i.test(rule)
}

/** The picker can retain the existing rule when only the day or time changes. */
export function pastRecurrenceEnd(rule: string, due: DueState): boolean {
  if (!due.dueDate || !/UNTIL=/i.test(rule)) return false
  try {
    const until = ruleOptions(rule.trim()).until
    if (!until) return false
    return due.dueDatetime ? laterThan(until, effectiveDatetime(due))
      : floating({ ...keyParts(due.dueDate), hour: 0, minute: 0 }) > until
  } catch {
    // Invalid legacy rules can still be removed in the editor.
    return false
  }
}

function withCount(rule: string, count: number): string {
  return rule.replace(/COUNT=\d+/i, `COUNT=${count}`)
}

/** "every N workday" (plan E48b, Todoist help): DAILY, INTERVAL and the five weekdays. */
const WORKDAY_STEP = /^FREQ=DAILY;INTERVAL=(\d{1,3});BYDAY=MO,TU,WE,TH,FR$/i

export function workdayStep(rule: string): number | null {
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
  dueLocalTime?: string | null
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
  const options = ruleOptions(input.rrule.trim())
  const today = { ...localParts(input.now), hour: 0, minute: 0 }

  const dueInstant = input.dueDatetime ? new Date(input.dueDatetime) : null
  const hasTime = Boolean(dueInstant && Number.isFinite(dueInstant.getTime()))
  const due: Parts =
    dueInstant && !Number.isNaN(dueInstant.getTime())
      ? localParts(dueInstant)
      : input.dueDate
        ? { ...keyParts(input.dueDate), hour: 0, minute: 0 }
        : today
  // A daily or slower series returns to its saved time after a spring
  // gap. Use the original clock before comparing the next day to UNTIL.
  const clock = options.freq === RRule.HOURLY ? null : storedClock(input)
  if (clock) {
    due.hour = Number(clock.slice(0, 2))
    due.minute = Number(clock.slice(3, 5))
  }
  const atClock = (day: string): string | null => clock ? new Date(`${day}T${clock}`).toISOString() : null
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
    const parts = { ...keyParts(key), hour: due.hour, minute: due.minute }
    const dueDatetime = atClock(key)
    if (options.until && (floating(parts) > options.until || laterThan(options.until, dueDatetime))) return null
    return {
      dueDate: key,
      dueDatetime,
      rrule: count !== null ? withCount(input.rrule, count) : input.rrule
    }
  }

  // Every N hours (plan E48b): counted from the task's time, or from now
  // with every!; the next one is in the future and keeps its own time.
  if (options.freq === RRule.HOURLY) {
    const nowParts = localParts(input.now)
    // With no time, use the current clock. Keep a future due day when
    // a rule was entered on a date-only task or its time was removed.
    const start = mode === 'completion' ? nowParts : hasTime ? due
      : keyOf(due) > keyOf(today) ? { ...due, hour: nowParts.hour, minute: nowParts.minute } : nowParts
    const exact = mode === 'due' && hasTime ? dueInstant : null
    const origin = floating(start, exact?.getSeconds(), exact?.getMilliseconds())
    const now = floating(nowParts, input.now.getSeconds(), input.now.getMilliseconds())
    const base = new Date(Math.max(origin.getTime(), now.getTime()))
    // During a spring gap the prior clock slot can still be in the future.
    const pending = (date: Date | null): date is Date =>
      Boolean(date && date > origin && date <= now && asInstant(date) > input.now)
    const count = options.count ?? null
    if (count !== null && count <= 1) return null

    let next: Date
    let used = 1
    if (Object.keys(options).every(key => ['freq', 'interval', 'count', 'until'].includes(key))) {
      // Civil clock, even across a change of UTC offset. Jump over a long
      // overdue series without materializing one date for every hour.
      const hours = (options.interval ?? 1) * 3_600_000
      used = Math.floor((base.getTime() - origin.getTime()) / hours) + 1
      if (used > 1 && pending(new Date(origin.getTime() + (used - 1) * hours))) used -= 1
      next = new Date(origin.getTime() + used * hours)
      if ((options.until && next > options.until) || next.getUTCFullYear() > 9999) return null
      if (count !== null && used > 1) used = hourlyCount(origin, used, hours, count)
    } else {
      // Imported rules may skip whole weekdays or months.
      const rule = new RRule({ ...options, count: null, dtstart: origin })
      const prior = rule.before(base, true)
      const date = pending(prior) ? prior : rule.after(base, false)
      if (!date) return null
      next = date
      if (count !== null && mode === 'due') {
        const seen = new Set([asInstant(origin).getTime()])
        rule.between(origin, date, false, value => {
          seen.add(asInstant(value).getTime())
          return seen.size < count
        })
        used = seen.size
      }
    }
    if (count !== null && used >= count) return null
    const parts = fromFloating(next)
    let instant = asInstant(next)
    if (laterThan(options.until, instant.toISOString())) return null
    if (instant <= input.now) {
      // During the repeated hour Date picks the first instance, which
      // can already be in the past. Keep the same clock with the new offset.
      const offset = input.now.getTimezoneOffset() - instant.getTimezoneOffset()
      const later = new Date(instant.getTime() + offset * 60_000)
      if (later <= input.now || floating(localParts(later), later.getSeconds(), later.getMilliseconds()).getTime() !== next.getTime()) return null
      instant = later
    }
    return {
      dueDate: keyOf(parts),
      dueDatetime: instant.toISOString(),
      rrule: count !== null ? withCount(input.rrule, count - used) : input.rrule
    }
  }

  const count = options.count ?? null
  if (count !== null && count <= 1) return null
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
      // The occurrence completed now counts even after its due date
      // was moved off the weekday(s) in the rule.
      const used = 1 + rule.between(floating(anchor), next, false).length
      if (used >= count) return null
      rrule = withCount(input.rrule, count - used)
    }
  }

  const parts = fromFloating(next)
  const dueDatetime = atClock(keyOf(parts))
  if (laterThan(options.until, dueDatetime)) return null
  return { dueDate: keyOf(parts), dueDatetime, rrule }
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
  const options = ruleOptions(input.rrule.trim())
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
  const dueDatetime = input.time ? toLocalIso({ ...parts, hour: start.hour, minute: start.minute }) : null
  if (laterThan(options.until, dueDatetime)) return null
  return { dueDate: keyOf(parts), dueDatetime }
}
