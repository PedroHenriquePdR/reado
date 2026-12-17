import { parseDateKey } from './date'
import type { Translator } from './i18n'
import { firstOccurrenceOnOrAfter, nextOccurrence, rruleProblem, workdayStep, type RecurrenceMode } from './recurrence'

/**
 * The recurrence editor's model (plan E13a) and its round trip with RRULE:
 * frequency, interval, weekdays, which day of the month, and the end. The
 * "a partir da conclusão" mode is a task field, not part of the rule.
 */

export const WEEKDAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const
export type Weekday = (typeof WEEKDAYS)[number]
/** Hourly since plan E48b ("a cada 3 horas"). */
export type Frequency = 'hourly' | 'daily' | 'workdays' | 'weekly' | 'monthly' | 'yearly'

export type MonthlyRule =
  /** The day of the month of the due date (plain FREQ=MONTHLY). */
  | { kind: 'sameDay' }
  /** Day 1–30; 29 and 30 fall on the last day of shorter months. */
  | { kind: 'day'; day: number }
  | { kind: 'last' }
  /** 1st–4th or last (-1) given weekday. */
  | { kind: 'nth'; nth: 1 | 2 | 3 | 4 | -1; weekday: Weekday }

export type RecurrenceEnd =
  | { kind: 'never' }
  | { kind: 'count'; count: number }
  /** Last day (YYYY-MM-DD), inclusive. */
  | { kind: 'until'; until: string }

export interface RecurrenceSpec {
  frequency: Frequency
  interval: number
  /** Weekly only; empty means the due date's weekday. */
  weekdays: Weekday[]
  monthly: MonthlyRule
  end: RecurrenceEnd
}

const FREQ: Record<Exclude<Frequency, 'workdays'>, string> = {
  hourly: 'HOURLY',
  daily: 'DAILY',
  weekly: 'WEEKLY',
  monthly: 'MONTHLY',
  yearly: 'YEARLY'
}
const JS_DAY: Record<Weekday, number> = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 }

export function weekdayOf(dateKey: string): Weekday {
  const day = parseDateKey(dateKey).getDay()
  return WEEKDAYS.find((weekday) => JS_DAY[weekday] === day) ?? 'MO'
}

/** A new rule: weekly on the due date's weekday. */
export function defaultSpec(dueDate: string | null, todayKey: string): RecurrenceSpec {
  return {
    frequency: 'weekly',
    interval: 1,
    weekdays: [weekdayOf(dueDate ?? todayKey)],
    monthly: { kind: 'sameDay' },
    end: { kind: 'never' }
  }
}

export function specToRRule(spec: RecurrenceSpec): string {
  const parts = [`FREQ=${spec.frequency === 'workdays' ? 'DAILY' : FREQ[spec.frequency]}`]
  const interval = Math.max(1, Math.trunc(spec.interval) || 1)
  if (interval > 1 || spec.frequency === 'workdays') parts.push(`INTERVAL=${interval}`)
  if (spec.frequency === 'workdays') parts.push('BYDAY=MO,TU,WE,TH,FR')
  if (spec.frequency === 'weekly' && spec.weekdays.length > 0) {
    parts.push(`BYDAY=${WEEKDAYS.filter((day) => spec.weekdays.includes(day)).join(',')}`)
  }
  if (spec.frequency === 'monthly') {
    const monthly = spec.monthly
    if (monthly.kind === 'last' || (monthly.kind === 'day' && monthly.day >= 31)) {
      parts.push('BYMONTHDAY=-1')
    } else if (monthly.kind === 'day') {
      const day = Math.max(1, Math.trunc(monthly.day))
      if (day <= 28) {
        parts.push(`BYMONTHDAY=${day}`)
      } else {
        // 29/30: that day, or the last day of a shorter month.
        const days = Array.from({ length: day - 27 }, (_, index) => 28 + index)
        parts.push(`BYMONTHDAY=${days.join(',')}`, 'BYSETPOS=-1')
      }
    } else if (monthly.kind === 'nth') {
      parts.push(`BYDAY=${monthly.nth}${monthly.weekday}`)
    }
  }
  if (spec.end.kind === 'count') parts.push(`COUNT=${Math.max(1, Math.trunc(spec.end.count))}`)
  if (spec.end.kind === 'until') parts.push(`UNTIL=${spec.end.until.replace(/-/g, '')}T235959Z`)
  return parts.join(';')
}

/** The rule as editor fields, or null when the editor cannot show it as is. */
export function rruleToSpec(rule: string): RecurrenceSpec | null {
  if (rruleProblem(rule)) return null
  const fields = new Map<string, string>()
  for (const part of rule.replace(/^RRULE:/i, '').split(';')) {
    const [key, value] = part.split('=')
    if (key && value !== undefined) fields.set(key.trim().toUpperCase(), value.trim().toUpperCase())
  }
  const frequency = (Object.keys(FREQ) as Array<keyof typeof FREQ>).find((item) => FREQ[item] === fields.get('FREQ'))
  if (!frequency) return null
  const known = new Set(['FREQ', 'INTERVAL', 'COUNT', 'UNTIL', 'WKST', 'BYDAY', 'BYMONTHDAY', 'BYSETPOS'])
  if ([...fields.keys()].some((key) => !known.has(key))) return null

  // The editor cannot express a different first weekday in a multi-week rule.
  if (fields.has('WKST') && fields.get('WKST') !== 'MO') return null
  const interval = Number(fields.get('INTERVAL') ?? '1')
  let end: RecurrenceEnd = { kind: 'never' }
  if (fields.has('COUNT')) end = { kind: 'count', count: Number(fields.get('COUNT')) }
  const until = fields.get('UNTIL')
  // The form has one end control and accepts only whole days.
  if (until && (fields.has('COUNT') || !/^\d{8}(?:T235959Z?)?$/.test(until))) return null
  if (until) end = { kind: 'until', until: `${until.slice(0, 4)}-${until.slice(4, 6)}-${until.slice(6, 8)}` }

  const byDay = fields.get('BYDAY')?.split(',') ?? []
  const byMonthDay = fields.get('BYMONTHDAY')?.split(',').map(Number) ?? []
  const bySetPos = fields.get('BYSETPOS')
  const spec: RecurrenceSpec = {
    frequency,
    interval: Number.isInteger(interval) && interval > 0 ? interval : 1,
    weekdays: [],
    monthly: { kind: 'sameDay' },
    end
  }

  if (workdayStep(rule)) return { ...spec, frequency: 'workdays' }
  if (frequency === 'weekly') {
    if (byMonthDay.length > 0 || bySetPos) return null
    if (!byDay.every((day) => (WEEKDAYS as readonly string[]).includes(day))) return null
    spec.weekdays = byDay as Weekday[]
    return spec
  }
  if (frequency === 'monthly') {
    if (byDay.length > 0) {
      const match = byDay.length === 1 && !bySetPos && byMonthDay.length === 0
        ? /^(-1|[1-4])(MO|TU|WE|TH|FR|SA|SU)$/.exec(byDay[0])
        : null
      if (!match) return null
      spec.monthly = { kind: 'nth', nth: Number(match[1]) as 1 | 2 | 3 | 4 | -1, weekday: match[2] as Weekday }
      return spec
    }
    if (byMonthDay.length === 0) return bySetPos ? null : spec
    if (!bySetPos && byMonthDay.length === 1) {
      const [day] = byMonthDay
      if (day === -1) spec.monthly = { kind: 'last' }
      else if (day >= 1 && day <= 28) spec.monthly = { kind: 'day', day }
      else return null
      return spec
    }
    // monthlyDayRule: BYMONTHDAY=28,…,N;BYSETPOS=-1
    const consecutive = byMonthDay.every((day, index) => day === 28 + index)
    if (bySetPos !== '-1' || !consecutive) return null
    const last = byMonthDay[byMonthDay.length - 1]
    spec.monthly = last >= 31 ? { kind: 'last' } : { kind: 'day', day: last }
    return spec
  }
  // Daily and yearly: no BY* parts in the editor.
  return byDay.length > 0 || byMonthDay.length > 0 || bySetPos ? null : spec
}

/** "Toda semana: seg, qua · até 31/12/2026", in the interface language. */
export function describeSpec(spec: RecurrenceSpec, t: Translator): string {
  const weekdayName = (day: Weekday, style: 'short' | 'long'): string =>
    new Intl.DateTimeFormat(t.language, { weekday: style })
      .format(new Date(2026, 0, 4 + JS_DAY[day]))
      .replace('.', '')
  const n = spec.interval
  let text: string
  if (spec.frequency === 'hourly') {
    text = t('recurrence.describe.hourly', { count: n })
  } else if (spec.frequency === 'daily') {
    text = t('recurrence.describe.daily', { count: n })
  } else if (spec.frequency === 'workdays') {
    text = t('recurrence.describe.workdayStep', { count: n })
  } else if (spec.frequency === 'weekly') {
    const workdays = ['MO', 'TU', 'WE', 'TH', 'FR'] as const
    if (n === 1 && spec.weekdays.length === 5 && workdays.every((day) => spec.weekdays.includes(day))) {
      text = t('recurrence.describe.workdays')
    } else {
      text = t('recurrence.describe.weekly', { count: n })
      if (spec.weekdays.length > 0) {
        const days = WEEKDAYS.filter((day) => spec.weekdays.includes(day)).map((day) => weekdayName(day, 'short'))
        text = `${text}: ${days.join(', ')}`
      }
    }
  } else if (spec.frequency === 'monthly') {
    text = t('recurrence.describe.monthly', { count: n })
    const monthly = spec.monthly
    if (monthly.kind === 'day') text = `${text}, ${t('recurrence.describe.monthDay', { day: monthly.day })}`
    if (monthly.kind === 'last') text = `${text}, ${t('recurrence.describe.lastDay')}`
    if (monthly.kind === 'nth') {
      const weekday = weekdayName(monthly.weekday, 'long')
      // Portuguese: segunda…sexta-feira are feminine, sábado and domingo masculine.
      const gender = monthly.weekday === 'SA' || monthly.weekday === 'SU' ? 'm' : 'f'
      const ordinal = t.dynamic(`recurrence.ordinal.${gender}${monthly.nth === -1 ? 'Last' : monthly.nth}`)
      text = `${text}, ${t.dynamic(`recurrence.describe.nthWeekday.${gender}`, { ordinal, weekday })}`
    }
  } else {
    text = t('recurrence.describe.yearly', { count: n })
  }
  if (spec.end.kind === 'count') text = `${text} · ${t('recurrence.describe.times', { count: spec.end.count })}`
  if (spec.end.kind === 'until') {
    const date = new Intl.DateTimeFormat(t.language, { day: 'numeric', month: 'short', year: 'numeric' }).format(
      parseDateKey(spec.end.until)
    )
    text = `${text} · ${t('recurrence.describe.until', { date })}`
  }
  return text
}

/**
 * The next `count` due dates of `rule`, starting at the task's due date
 * (or the first occurrence from today), for the editor's preview.
 */
export function previewDates(rule: string, dueDate: string | null, now: Date, count = 3, mode: RecurrenceMode = 'due'): string[] {
  if (rruleProblem(rule)) return []
  const first = dueDate ?? firstOccurrenceOnOrAfter({ rrule: rule, now })?.dueDate ?? null
  if (!first) return []
  const dates = [first]
  // Hours repeat the day: the preview lists days, so the first is enough.
  if (/FREQ=HOURLY/i.test(rule)) return dates
  let state = { rrule: rule, dueDate: first }
  while (dates.length < count) {
    const next = nextOccurrence({
      rrule: state.rrule,
      mode,
      dueDate: state.dueDate,
      dueDatetime: null,
      // Assume an overdue first occurrence is completed today, and later
      // occurrences on their respective due dates.
      now: new Date(Math.max(now.getTime(), parseDateKey(state.dueDate).getTime()))
    })
    if (!next) break
    dates.push(next.dueDate)
    state = { rrule: next.rrule, dueDate: next.dueDate }
  }
  return dates
}
