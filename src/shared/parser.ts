import { parseInline } from './markdown'
import { atSameTime } from './due'
import { nextWeekDate, weekendDate, type IsoWeekday } from './schedule'
import * as chrono from 'chrono-node'
import { addDays, addMonths, formatDateKey, parseDateKey, startOfDay } from './date'
import { firstOccurrenceOnOrAfter, monthlyDayRule } from './recurrence'
import { knownNamePrefix, normalizeText as normalize } from './text'
import type { Priority, Project, Section } from './types'

export interface QuickAddContext {
  now?: Date
  projects?: Pick<Project, 'id' | 'name'>[]
  /** For "/Seção" (plan E20a). */
  sections?: Pick<Section, 'id' | 'projectId' | 'name'>[]
  /** The view's project: where "/Seção" looks without a "#Projeto". */
  defaultProjectId?: string | null
  /** A picker can replace a project mentioned in the title. Resolve
   * subsequent section names against the chosen ID until that token changes. */
  chosenProject?: { replaces: string | null; id: string | null; name?: string }
  defaultProjectName?: string | null
  /** A subtask inherits its parent's project and section. */
  fixedProject?: boolean
  /** A picker choice is independent of smart recognition in the title. */
  selectedDue?: QuickDue
  /** Resolve ! markers against the inherited schedule of a pasted line. */
  reminderBase?: QuickDue
  /** The calendar day or the current view's implicit date. */
  defaultDueDate?: string | null
  /** A particular time selected in the calendar's week. */
  defaultDueDatetime?: string | null
  /** Day a time alone ("às 15h") falls on; default today (plan E33). */
  baseDate?: string | null
  /**
   * False: dates stay in the title (plan E20h: the "smart date
   * recognition" setting, or a date given back to the title in the preview).
   */
  parseDates?: boolean
  /** Date preferences (plan E50a/b): numeric order, next week, weekend. */
  dateFormat?: 'dmy' | 'mdy'
  nextWeekDay?: IsoWeekday
  weekendStartDay?: IsoWeekday
  startOfWeek?: 'monday' | 'sunday'
}

type DatePrefs = Pick<QuickAddContext, 'dateFormat' | 'nextWeekDay' | 'weekendStartDay' | 'startOfWeek'>

/** Due date found in a text (plan E13b), and what is left of the text. */
export type QuickDue = Omit<ParsedDue, 'rest' | 'clear' | 'ambiguous'>

export interface ParsedDue {
  /** Multiple independent date/time expressions cannot be saved as a single date. */
  ambiguous?: true
  dueDate: string | null
  dueDatetime: string | null
  /** The pieces of text that made the date ("amanhã, 15h"). */
  dueString: string | null
  recurrence: string | null
  /** "every!"/"a cada!": the next date counts from the completion (plan E20e). */
  recurrenceMode: 'due' | 'completion'
  /** The text without those pieces. */
  rest: string
  /** The whole text asks for no date ("sem data", "no date"). */
  clear: boolean
}

const NO_DATE = new Set(['sem data', 'no date', 'sem prazo', 'nenhuma'])

/** A reminder typed with "!" (plan E20c): before the task, or at a time. */
export type QuickAddReminder = { relativeMinutes: number } | { remindAt: string }

/** Why a marker was not used (shown in the preview). */
/** reminderNeedsTime (E20c); recurrenceUnsupported: a form the original refuses (E48c). */
export type QuickAddIssue = 'reminderNeedsTime' | 'recurrenceUnsupported'

export interface ParsedQuickAdd {
  /** Suppress the view's implicit date after an explicit removal. */
  dateCleared?: true
  /** An explicit "no duration" also blocks inheritance when pasting. */
  durationCleared?: true
  /** Which title expression was replaced by a manual duration choice. */
  durationToken?: string
  content: string
  dueDate: string | null
  dueDatetime: string | null
  dueString: string | null
  recurrence: string | null
  recurrenceMode: 'due' | 'completion'
  priority: Priority | null
  projectId: string | null
  projectName: string | null
  /** "/Seção" found in the target project (plan E20a). */
  sectionId: string | null
  /** The name typed after "/" when it is to be created (or found). */
  sectionName: string | null
  labelNames: string[]
  /** An explicit Inbox or project root overrides the view's project or section. */
  destinationSelected?: boolean
  /** IDs selected before submission, independently of typed @tokens. */
  labelIds?: string[]
  reminders: QuickAddReminder[]
  issues: QuickAddIssue[]
  /** "{sexta}" (plan E42c): the deadline, a day. */
  deadline: string | null
  /** "for 30min", "[45m]", "9:30-10:00" (plan E43c): minutes. */
  durationAmount: number | null
}

interface RecurrenceMatch {
  rrule: string
  dueDate: string
  text: string
  index: number
  mode: 'due' | 'completion'
  /** The start time a rule brings itself ("a cada 3 horas" starts now). */
  time?: { hours: number; minutes: number }
}

interface DateMatch {
  dateKey: string
  text: string
  index: number
}

interface TimeMatch {
  hours: number
  minutes: number
  text: string
  index: number
}

const WEEKDAY_CODES: Record<string, string> = {
  domingo: 'SU',
  segunda: 'MO',
  terca: 'TU',
  quarta: 'WE',
  quinta: 'TH',
  sexta: 'FR',
  sabado: 'SA',
  sunday: 'SU',
  monday: 'MO',
  tuesday: 'TU',
  wednesday: 'WE',
  thursday: 'TH',
  friday: 'FR',
  saturday: 'SA',
  mon: 'MO',
  tue: 'TU',
  tues: 'TU',
  wed: 'WE',
  thu: 'TH',
  thur: 'TH',
  thurs: 'TH',
  fri: 'FR',
  sat: 'SA',
  sun: 'SU'
}

const JS_DAY_BY_CODE: Record<string, number> = {
  SU: 0,
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6
}

/**
 * Whole words in any language: JavaScript's \b only knows ASCII letters, so
 * "amanhã" or "às" never had a boundary (plan E33).
 */
function words(pattern: string, flags = 'iu'): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}_])(?:${pattern})(?![\\p{L}\\p{N}_])`, flags)
}

const WEEKDAY_NAMES = 'segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo'
const WEEKDAY_ITEM = `(?:${WEEKDAY_NAMES})s?(?:-feiras?)?`
const EN_WEEKDAYS = 'sunday|monday|tuesday|wednesday|thursday|friday|saturday'
/** Full English names first, then the short ones ("every mon, fri"; E48b). */
const EN_WEEKDAY_ITEM = `(?:${EN_WEEKDAYS}|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)`
const WEEK_ORDER = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']
const MONTH_NAMES =
  'janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro'
const MONTH_INDEX: Record<string, number> = {
  janeiro: 0,
  fevereiro: 1,
  marco: 2,
  abril: 3,
  maio: 4,
  junho: 5,
  julho: 6,
  agosto: 7,
  setembro: 8,
  outubro: 9,
  novembro: 10,
  dezembro: 11
}

/** English month names, for the forms below (plan E48a). */
const EN_MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const EN_MONTH_NAMES = `${EN_MONTHS.join('|')}|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec`
const ANY_MONTH = `${MONTH_NAMES}|${EN_MONTH_NAMES}`
const PT_WEEKDAY_INDEX: Record<string, number> = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 }

function monthIndex(name: string): number {
  const key = normalize(name)
  if (key in MONTH_INDEX) return MONTH_INDEX[key]
  return EN_MONTHS.findIndex((month) => month.startsWith(key.slice(0, 3)))
}

function weekdayIndex(name: string): number {
  const key = normalize(name).replace(/-feira$/, '')
  if (key in PT_WEEKDAY_INDEX) return PT_WEEKDAY_INDEX[key]
  return EN_WEEKDAYS.split('|').indexOf(key)
}

/** The given month this year, or next year once it is over. */
function nextMonth(now: Date, fits: (year: number) => Date): Date {
  const thisYear = fits(now.getFullYear())
  return thisYear >= startOfDay(now) ? thisYear : fits(now.getFullYear() + 1)
}

function nthWeekday(year: number, month: number, weekday: number, nth: number): Date {
  if (nth < 0) {
    const last = new Date(year, month + 1, 0)
    return addDays(last, -((last.getDay() - weekday + 7) % 7))
  }
  const first = new Date(year, month, 1)
  return addDays(first, ((weekday - first.getDay() + 7) % 7) + 7 * (nth - 1))
}

const ORDINALS: Record<string, number> = {
  primeiro: 1, primeira: 1, first: 1, '1st': 1,
  segundo: 2, segunda: 2, second: 2, '2nd': 2,
  terceiro: 3, terceira: 3, third: 3, '3rd': 3,
  quarto: 4, quarta: 4, fourth: 4, '4th': 4,
  quinto: 5, quinta: 5, fifth: 5, '5th': 5,
  ultimo: -1, ultima: -1, last: -1
}

function ordinal(raw: string): number | null {
  const key = normalize(raw).replace(/[ºª°]$/, '')
  if (/^[1-5]$/.test(key)) return Number(key)
  return ORDINALS[key] ?? null
}

/**
 * Forms of the original's dateist the rest of the parser does not read
 * (plan E48a, Todoist help): the end, the middle and the last day of a
 * month, the nth weekday of a month, "someday" (two months later) and
 * "later this week" (a ReaDo rule: two days on, within the week).
 */
function extractExtraDate(text: string, now: Date): { rest: string; match: { dateKey: string; text: string } | null } {
  const hit = (match: RegExpExecArray, date: Date) => ({
    rest: stripDateSpan(text, match.index, match[0].length),
    match: { dateKey: formatDateKey(date), text: match[0].trim() }
  })
  const endOfMonth = words('(?:no\\s+)?fim\\s+do\\s+m[eê]s|(?:the\\s+)?end\\s+of(?:\\s+the)?\\s+month').exec(text)
  if (endOfMonth) return hit(endOfMonth, new Date(now.getFullYear(), now.getMonth() + 1, 0))

  const middle = words(`(?:em\\s+)?meados\\s+de\\s+(${ANY_MONTH})|mid[-\\s]+(${ANY_MONTH})`).exec(text)
  if (middle) {
    const month = monthIndex(middle[1] ?? middle[2])
    if (month >= 0) return hit(middle, nextMonth(now, (year) => new Date(year, month, 15)))
  }

  const lastDay = words(`(?:o\\s+)?[uú]ltimo\\s+dia\\s+de\\s+(${ANY_MONTH})|(?:the\\s+)?last\\s+day\\s+of\\s+(${ANY_MONTH})`).exec(text)
  if (lastDay) {
    const month = monthIndex(lastDay[1] ?? lastDay[2])
    if (month >= 0) return hit(lastDay, nextMonth(now, (year) => new Date(year, month + 1, 0)))
  }

  const ptNth = words(
    `(?:a\\s+|o\\s+)?([1-5][ºª°]?|primeir[oa]|segund[oa]|terceir[oa]|quart[oa]|quint[oa]|[uú]ltim[oa])\\s+(${WEEKDAY_NAMES})(?:-feira)?\\s+de\\s+(${MONTH_NAMES})`
  ).exec(text)
  const enNth = words(`(1st|2nd|3rd|4th|5th|first|second|third|fourth|fifth|last)\\s+(${EN_WEEKDAYS})\\s+(?:(?:in|of)\\s+)?(${EN_MONTH_NAMES})`).exec(text)
  const nth = ptNth ?? enNth
  if (nth) {
    const position = ordinal(nth[1])
    const weekday = weekdayIndex(nth[2])
    const month = monthIndex(nth[3])
    if (position !== null && weekday >= 0 && month >= 0) {
      return hit(nth, nextMonth(now, (year) => nthWeekday(year, month, weekday, position)))
    }
  }

  // "Dez 31", "Abr 2", "Fev 9 2027": how the original's CSV writes a date.
  const short = words('(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\\.?\\s+(\\d{1,2})(?:\\s+(\\d{4}))?').exec(text)
  if (short) {
    const month = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'].indexOf(short[1].toLowerCase())
    const day = Number(short[2])
    const fits = (year: number): Date => new Date(year, month, day)
    const date = short[3] ? fits(Number(short[3])) : nextMonth(now, fits)
    if (month >= 0 && day >= 1 && day <= 31 && date.getMonth() === month) return hit(short, date)
  }

  // "+1 dia", "-2 dias": the original's relative dates of a CSV (plan E49).
  const offset = /(?<![\p{L}\p{N}_])([+-])(\d{1,4})\s*(dias?|days?)(?![\p{L}\p{N}_])/iu.exec(text)
  if (offset) {
    const amount = Number(offset[2]) * (offset[1] === '-' ? -1 : 1)
    return hit(offset, addDays(now, amount))
  }

  const someday = words('algum\\s+dia|someday').exec(text)
  if (someday) return hit(someday, addMonths(now, 2))

  const later = words('ainda\\s+esta\\s+semana|later\\s+this\\s+week').exec(text)
  if (later) {
    // Two days on, but not past Sunday (on the weekend: Sunday).
    const sunday = addDays(now, (7 - now.getDay()) % 7)
    const twoDays = addDays(now, 2)
    return hit(later, twoDays > sunday ? sunday : twoDays)
  }
  return { rest: text, match: null }
}

/**
 * Parts of the day with no clock time (plan E48a, Todoist help): morning
 * 9:00, afternoon 12:00, evening 19:00 and night 22:00.
 */
function extractDayPart(text: string, withDate: boolean): { rest: string; match: TimeMatch | null } {
  // Only next to a date, as the help's examples ("tom night"): a name such
  // as "Jantar à noite" or "Movie night" keeps its words (E33).
  if (!withDate) return { rest: text, match: null }
  const parts: Array<[string, number]> = [
    ['(?:de|pela|na)\\s+manh[ãa]|(?:in\\s+the\\s+)?morning', 9],
    ['(?:à|a|de|pela|na)\\s+tarde|(?:in\\s+the\\s+)?afternoon', 12],
    ['(?:à|a|de|pela|na)\\s+noite|(?:in\\s+the\\s+)?evening', 19],
    ['(?:at\\s+)?night', 22]
  ]
  for (const [pattern, hours] of parts) {
    const match = words(pattern).exec(text)
    if (match) return { rest: stripDateSpan(text, match.index, match[0].length), match: { hours, minutes: 0, text: match[0].trim(), index: match.index } }
  }
  return { rest: text, match: null }
}

/** Every weekday named in `text`, in week order ("segundas e quartas"). */
function weekdayCodes(text: string): string[] {
  const codes = new Set<string>()
  for (const match of text.matchAll(new RegExp(`${WEEKDAY_NAMES}|${EN_WEEKDAY_ITEM}`, 'giu'))) {
    const code = WEEKDAY_CODES[normalize(match[0])]
    if (code) codes.add(code)
  }
  return WEEK_ORDER.filter((code) => codes.has(code))
}

/** Weekly on the given days, starting on the nearest of them. */
function weeklyOn(codes: string[], now: Date): { rrule: string; dueDate: Date } {
  const first = codes
    .map((code) => nextWeekday(now, code))
    .sort((a, b) => a.getTime() - b.getTime())[0]
  return { rrule: `FREQ=WEEKLY;BYDAY=${codes.join(',')}`, dueDate: first ?? startOfDay(now) }
}

/**
 * Removes a date or a time from the text together with the "até"/"para"
 * that introduced it: "Pagar até sexta" is "Pagar" (plan E33).
 */
function stripDateSpan(text: string, index: number, length: number): string {
  const lead = /(?:^|\s)(?:até|para|pra|by)\s+$/iu.exec(text.slice(0, index))
  const start = lead ? lead.index + (/^\s/.test(lead[0]) ? 1 : 0) : index
  return `${text.slice(0, start)} ${text.slice(index + length)}`
}

/**
 * The next date with that day of the month ("dia 15"), in that month when
 * one is given ("dia 15 de março"), in that year when one is given.
 */
function dayOfMonthDate(day: number, month: number | null, year: number | null, now: Date): Date | null {
  if (day < 1 || day > 31) return null
  const today = startOfDay(now)
  // Months ahead for a day alone; years ahead (29 de fevereiro) for a month.
  for (let offset = 0; offset < (month === null ? 12 : 9); offset++) {
    const candidate =
      month === null
        ? new Date(today.getFullYear(), today.getMonth() + offset, day)
        : new Date(year ?? today.getFullYear() + offset, month, day)
    const valid = candidate.getDate() === day && (month === null || candidate.getMonth() === month)
    if (valid && (year !== null || candidate >= today)) return candidate
    if (year !== null) return null
  }
  return null
}

function nextWeekday(now: Date, code: string, forceNext = false): Date {
  const target = JS_DAY_BY_CODE[code]
  const current = now.getDay()
  let diff = (target - current + 7) % 7
  if (forceNext && diff === 0) diff = 7
  const result = startOfDay(now)
  result.setDate(result.getDate() + diff)
  return result
}

function nextBusinessDay(now: Date): Date {
  const result = startOfDay(now)
  while (result.getDay() === 0 || result.getDay() === 6) {
    result.setDate(result.getDate() + 1)
  }
  return result
}

function intervalRule(interval: number, unit: string): string {
  const name = normalize(unit)
  const freq = /^(dia|day)/.test(name) ? 'DAILY' : /^(semana|week)/.test(name) ? 'WEEKLY' : /^(mes|month)/.test(name) ? 'MONTHLY' : 'YEARLY'
  return interval > 1 ? `FREQ=${freq};INTERVAL=${interval}` : `FREQ=${freq}`
}

/** Keep the same day if it exists, otherwise use the end of the target month. */
function offsetMonths(now: Date, amount: number): Date {
  const end = new Date(now.getFullYear(), now.getMonth() + amount + 1, 0)
  end.setDate(Math.min(now.getDate(), end.getDate()))
  return end
}

const DAY_ORDINAL = '(?:1st|2nd|3rd|(?:[4-9]|1[0-9]|20|2[4-9]|30)th|21st|22nd|23rd|31st)'

function firstDue(rrule: string, now: Date): { rrule: string; dueDate: Date } | null {
  const first = firstOccurrenceOnOrAfter({ rrule, now })
  return first ? { rrule, dueDate: parseDateKey(first.dueDate) } : null
}

/** Detects recurring expressions and returns an RRULE plus the first due date. */
export function detectRecurrence(text: string, now = new Date()): RecurrenceMatch | null {
  const patterns: Array<{
    regex: RegExp
    build: (match: RegExpMatchArray) => {
      rrule: string
      dueDate: Date
      mode?: 'due' | 'completion'
      time?: { hours: number; minutes: number }
    } | null
  }> = [
    {
      // "a cada 3 horas", "every 2 hours", "a cada hora": from now (plan E48b).
      regex: words('a\\s+cada!?\\s+(?:(\\d{1,3})\\s+)?horas?|every!?\\s+(?:(\\d{1,3})\\s+)?hours?'),
      build: (match) => {
        const interval = Number(match[1] ?? match[2] ?? 1)
        if (!interval) return null
        return {
          rrule: interval > 1 ? `FREQ=HOURLY;INTERVAL=${interval}` : 'FREQ=HOURLY',
          dueDate: startOfDay(now),
          time: { hours: now.getHours(), minutes: now.getMinutes() }
        }
      }
    },
    {
      // "a cada 3 dias úteis", "every 3 workdays": every N working days
      // from today (Todoist help: "every 3 workday"); plan E48b.
      regex: words('(?:a\\s+)?cada!?\\s+(\\d{1,3})\\s+dias\\s+[uú]teis|every!?\\s+(\\d{1,3})\\s+(?:workdays?|working\\s+days|business\\s+days)'),
      build: (match) => {
        const interval = Number(match[1] ?? match[2])
        if (!interval) return null
        const day = startOfDay(now)
        return {
          // Every 1 working day is the plain working-days rule.
          rrule: interval === 1 ? 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' : `FREQ=DAILY;INTERVAL=${interval};BYDAY=MO,TU,WE,TH,FR`,
          dueDate: day.getDay() === 0 || day.getDay() === 6 ? nextBusinessDay(now) : day
        }
      }
    },
    {
      regex: words('tod[oa]\\s+trimestre|a\\s+cada\\s+trimestre|trimestralmente|every!?\\s+quarter|quarterly'),
      build: () => ({ rrule: 'FREQ=MONTHLY;INTERVAL=3', dueDate: startOfDay(now) })
    },
    {
      // "every other monday": every second week on that day.
      regex: words(`every!?\\s+other\\s+(${EN_WEEKDAY_ITEM})`),
      build: (match) => {
        const weekly = weeklyOn(weekdayCodes(match[1]), now)
        return { rrule: weekly.rrule.replace('FREQ=WEEKLY', 'FREQ=WEEKLY;INTERVAL=2'), dueDate: weekly.dueDate }
      }
    },
    {
      regex: words('dia\\s+sim,?\\s+dia\\s+n[ãa]o|semana\\s+sim,?\\s+semana\\s+n[ãa]o|every!?\\s+other\\s+(day|week|month|year)'),
      build: (match) => {
        const unit = normalize(match[1] ?? (match[0].toLowerCase().startsWith('semana') ? 'week' : 'day'))
        const freq = unit === 'week' ? 'WEEKLY' : unit === 'month' ? 'MONTHLY' : unit === 'year' ? 'YEARLY' : 'DAILY'
        return { rrule: `FREQ=${freq};INTERVAL=2`, dueDate: startOfDay(now) }
      }
    },
    {
      regex: words('tod[oa]\\s+(?:o\\s+)?[uú]ltimo\\s+dia\\s+do\\s+m[eê]s|every!?\\s+last\\s+day(?:\\s+of(?:\\s+the)?\\s+month)?'),
      build: () => {
        const rrule = 'FREQ=MONTHLY;BYMONTHDAY=-1'
        const first = firstOccurrenceOnOrAfter({ rrule, now })
        return { rrule, dueDate: first ? parseDateKey(first.dueDate) : startOfDay(now) }
      }
    },
    {
      // "todo 3º dia útil", "every 3rd workday", "every last workday": the
      // nth working day of each month (the help's "every last workday").
      regex: words(
        'tod[oa]\\s+(?:o\\s+)?(?:([1-5])[ºª°]?|([uú]ltimo))\\s+dia\\s+[uú]til|every!?\\s+(1st|2nd|3rd|4th|5th|first|second|third|fourth|fifth|last)\\s+(?:workday|working\\s+day|business\\s+day)'
      ),
      build: (match) => {
        const position = match[2] ? -1 : match[1] ? Number(match[1]) : (ordinal(match[3]) ?? 1)
        const rrule = `FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=${position}`
        const first = firstOccurrenceOnOrAfter({ rrule, now })
        return { rrule, dueDate: first ? parseDateKey(first.dueDate) : startOfDay(now) }
      }
    },
    {
      regex: words(`tod[oa]\\s+(?:dia\\s+)?(\\d{1,2})\\s+de\\s+(${MONTH_NAMES})`),
      build: (match) => {
        const day = Number(match[1])
        const month = monthIndex(match[2])
        if (!dayOfMonthDate(day, month, null, now)) return null
        return firstDue(`FREQ=YEARLY;BYMONTH=${month + 1};BYMONTHDAY=${day}`, now)
      }
    },
    {
      regex: words(
        `tod[oa]\\s+(?:a\\s+|o\\s+)?([1-5][ªº°]|primeir[oa]|segund[oa]|terceir[oa]|quart[oa]|quint[oa]|[uú]ltim[oa])\\s+(${WEEKDAY_NAMES})(?:-feira)?` +
          `|every!?\\s+(1st|2nd|3rd|4th|5th|first|second|third|fourth|fifth|last)\\s+(${EN_WEEKDAYS})`
      ),
      build: (match) => {
        const position = ordinal(match[1] ?? match[3])
        const code = WEEKDAY_CODES[normalize(match[2] ?? match[4])]
        return position && code ? firstDue(`FREQ=MONTHLY;BYDAY=${position}${code}`, now) : null
      }
    },
    {
      regex: words(`every!?\\s+(${DAY_ORDINAL})\\s+(day|week|month|year)`),
      build: (match) => ({ rrule: intervalRule(parseInt(match[1], 10), match[2]), dueDate: startOfDay(now) })
    },
    {
      // "every 10th chapter" is prose. A standalone ordinal can precede a clock or a series bound.
      regex: words(`every!?\\s+(${DAY_ORDINAL})(?=\\s*(?:$|[,.:;!?]|(?:at\\s+)?\\d|(?:start(?:ing)?|until|ending|for)\\b))`),
      build: (match) => firstDue(monthlyDayRule(parseInt(match[1], 10)), now)
    },
    {
      // "todo mês dia 15" and, as the original exports it, "todo dia 15" /
      // "todo dia 6º" (every month on that day, not every day).
      regex: words('(?:(?:todo|todos|todas)\\s+(?:os\\s+)?(?:mês|mes)\\s+(?:no\\s+)?dia|todo\\s+dia)\\s+(\\d{1,2})[ºª°]?'),
      build: (match) => {
        // Days 29–31 fall back to the month's last day (E8e); the first due
        // date comes from the same rule ("dia 31" in December is the 31st).
        if (Number(match[1]) < 1 || Number(match[1]) > 31) return null
        const rrule = monthlyDayRule(Number(match[1]))
        const first = firstOccurrenceOnOrAfter({ rrule, now })
        return {
          rrule,
          dueDate: first ? parseDateKey(first.dueDate) : startOfDay(now)
        }
      }
    },
    {
      // "toda terça", "todas as segundas e quartas", "todos os sábados"
      regex: words(
        `(?:toda|todo|todas|todos|(?:a\\s+)?cada!?)\\s+(?:as\\s+|os\\s+)?${WEEKDAY_ITEM}(?:(?:\\s*,\\s*|\\s+e\\s+)(?:as\\s+|os\\s+|a\\s+|o\\s+)?${WEEKDAY_ITEM})*`
      ),
      build: (match) => weeklyOn(weekdayCodes(match[0]), now)
    },
    {
      // "every monday", "every monday and thursday"
      regex: words(`every!?\\s+${EN_WEEKDAY_ITEM}(?:(?:\\s*,\\s*|\\s+and\\s+)${EN_WEEKDAY_ITEM})*`),
      build: (match) => weeklyOn(weekdayCodes(match[0]), now)
    },
    {
      regex: words('every!?\\s+(?:workday|weekday|working\\s+day|business\\s+day)|(?:a\\s+)?cada!?\\s+dia\\s+[uú]til|todos?\\s+(?:os\\s+)?dias?\\s+(?:[uú]til|[uú]teis)|dias?\\s+(?:[uú]til|[uú]teis)'),
      build: () => ({
        rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
        dueDate: nextBusinessDay(now)
      })
    },
    {
      // Keep the introducer: "viagem de 2 semanas" is a duration.
      regex: words(
        '(?:a\\s+)?cada!?\\s+(?:(\\d{1,3})\\s+)?(dias?|semanas?|meses|m[eê]s|anos?)' +
          '|de\\s+(\\d{1,3})\\s+em\\s+\\3\\s+(dias|semanas|meses|anos)' +
          '|every!?\\s+(\\d{1,3})\\s+(days?|weeks?|months?|years?)'
      ),
      build: (match) => {
        const interval = Number(match[1] ?? match[3] ?? match[5] ?? 1)
        if (!interval) return null
        return { rrule: intervalRule(interval, match[2] ?? match[4] ?? match[6]), dueDate: startOfDay(now) }
      }
    },
    {
      regex: words('todos\\s+os\\s+dias|todo\\s+dia|diariamente|every!?\\s+day|daily'),
      build: () => ({ rrule: 'FREQ=DAILY', dueDate: startOfDay(now) })
    },
    {
      regex: words('toda\\s+semana|semanalmente|every!?\\s+week|weekly'),
      build: () => ({ rrule: 'FREQ=WEEKLY', dueDate: startOfDay(now) })
    },
    {
      regex: words('todo\\s+m[eê]s|mensalmente|every!?\\s+month|monthly'),
      build: () => ({ rrule: 'FREQ=MONTHLY', dueDate: startOfDay(now) })
    },
    {
      regex: words('todo\\s+ano|anualmente|every!?\\s+year|yearly|annually'),
      build: () => ({ rrule: 'FREQ=YEARLY', dueDate: startOfDay(now) })
    },
    {
      // "depois de 3 dias", "after 2 weeks": every! N days (plan E20e).
      regex: words(
        'depois\\s+de\\s+(\\d{1,3})\\s+(dias?|semanas?|meses|m[eê]s|anos?)|after\\s+(\\d{1,3})\\s+(days?|weeks?|months?|years?)'
      ),
      build: (match) => {
        const interval = Number(match[1] ?? match[3])
        if (!interval) return null
        return {
          rrule: intervalRule(interval, match[2] ?? match[4]),
          dueDate: startOfDay(now),
          mode: 'completion' as const
        }
      }
    }
  ]

  for (const pattern of patterns) {
    const match = text.match(pattern.regex)
    if (!match || match.index === undefined) continue
    const built = pattern.build(match)
    // A rejected full match (e.g. February 31) must not fall back to a shorter rule.
    if (!built) return null
    return {
      rrule: built.rrule,
      dueDate: formatDateKey(built.dueDate),
      text: match[0],
      index: match.index,
      // "every!" / "a cada!": from the completion (plan E20e).
      mode: built.mode ?? (match[0].includes('!') ? 'completion' : 'due'),
      ...(built.time ? { time: built.time } : {})
    }
  }

  return null
}

/** Protect quoted names through the earlier reminder, duration and date
 * recognizers. A pair of double quotes represents one literal quote. */
function protectNames(input: string) {
  const names: string[] = []
  let marker = '\uE004'
  while (input.includes(marker)) marker += '\uE005'
  const text = input.replace(/(^|\s)([#№/@])"((?:[^"]|"")+)"/gu, (_, space: string, sigil: string, value: string) => {
    const index = names.push(value) - 1
    return space + sigil + '"' + marker + index + marker + '"'
  })
  const pattern = new RegExp(marker + '(\\d+)' + marker, 'g')
  const restore = (s: string) => s.replace(pattern, (_, index: string) => names[Number(index)])
  const name = (s: string) => restore(s).replaceAll('""', '"').trim()
  return { text, restore, name }
}

/** One project parser for completion, section suggestions and the saved task. */
export function extractProjects(text: string, projects: readonly Pick<Project, 'name'>[]): { content: string; projectName: string | null } {
  let projectName: string | null = null
  let content = ''
  let offset = 0
  const pattern = /(^|\s)[#№](?:"((?:[^"]|"")+)"|(?=[\p{N}_-]*\p{L})([\p{L}\p{N}_-]+))/gu
  for (let hit = pattern.exec(text); hit; hit = pattern.exec(text)) {
    const start = hit.index + hit[1].length
    const name = hit[2]?.trim().replaceAll('""', '"') ?? knownNamePrefix(text.slice(start + 1), projects) ?? hit[3]
    if (!projectName) projectName = hit[2] ? name : name.replace(/\s+/gu, ' ')
    content += text.slice(offset, start)
    offset = hit[2] ? pattern.lastIndex : start + 1 + name.length
    pattern.lastIndex = offset
  }
  return { content: content + text.slice(offset), projectName }
}

/** An explicit suggestion replaces the other marker of its kind. Keep
 * formatted text, quoted labels and literal issue numbers intact. */
export function omitDestination(input: string, sigil: '#' | '/', projects: readonly Pick<Project, 'name'>[]): string {
  const formatted = protectFormatting(input)
  const names = protectNames(formatted?.text ?? input)
  const rest = sigil === '#' ? extractProjects(names.text, projects).content
    : names.text.replace(/(^|\s)\/(?:"[^"]+"|(?=[\p{N}_-]*\p{L})[\p{L}\p{N}_-]+)/gu, '$1')
  const title = names.restore(rest)
  return formatted?.restore(title) ?? title
}

function splitTokens(text: string, projects: Pick<Project, 'name'>[]): {
  content: string
  projectName: string | null
  sectionName: string | null
  sectionToken: string | null
  labelNames: string[]
  priority: Priority | null
} {
  const { projectName, content: rest } = extractProjects(text, projects)
  let content = rest
  let sectionName: string | null = null
  let sectionToken: string | null = null
  const labelNames: string[] = []

  // "/Seção" and /"Seção com espaço" (plan E20a): at the start of a word and
  // with a letter, so "27/1" and URLs stay in the text.
  content = content.replace(
    /(^|\s)\/(?:"([^"]+)"|(?=[\p{N}_-]*\p{L})([\p{L}\p{N}_-]+))/u,
    (full: string, space: string, quoted: string | undefined, plain: string | undefined) => {
      sectionName = (quoted ?? plain ?? '').trim()
      sectionToken = full.slice(space.length)
      return space
    }
  )

  const addLabel = (name: string): void => {
    if (!labelNames.some((label) => normalize(label) === normalize(name))) labelNames.push(name)
  }
  content = content.replace(/(^|\s)@"([^"]+)"/gu, (_full, space: string, name: string) => {
    addLabel(name.trim())
    return space
  })
  // "@mercado", and "%mercado" as in the original (plan E20g): "%" at the
  // start of a word and followed by a letter, so "50%" stays in the text.
  content = content.replace(
    /(^|\s)(?:@([\p{L}\p{N}_-]+)|%(\p{L}[\p{L}\p{N}_-]*))/gu,
    (_full, space: string, at: string | undefined, percent: string | undefined) => {
      addLabel((at ?? percent) as string)
      return space
    }
  )

  let priority: Priority | null = null
  content = content.replace(
    /(^|\s)(?:p([1-4])|!!?([1-4]))(?=\s|$)/gi,
    (_full, space: string, p: string | undefined, bang: string | undefined) => {
      // p1–p4 and !!1–!!4 as in the original; !1–!4 kept as an alias (decision 20).
      if (!priority) {
        priority = Number(p ?? bang) as Priority
      }
      return space
    }
  )

  return { content, projectName, sectionName, sectionToken, labelNames, priority }
}

function stripSpan(text: string, index: number, length: number): string {
  return `${text.slice(0, index)} ${text.slice(index + length)}`
}

function cleanupContent(text: string): string {
  return text
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:?]|!(?!\d))/g, '$1')
    .trim()
}

function findProject(
  name: string | null,
  projects: Pick<Project, 'id' | 'name'>[]
): { id: string | null; name: string | null } {
  if (!name) return { id: null, name: null }
  const found = projects.find((project) => normalize(project.name) === normalize(name))
  return { id: found?.id ?? null, name }
}

/** "da tarde"/"da noite" after an hour: "às 3 da tarde" is 15h. */
const PERIOD = '(?:\\s+(da\\s+manh[ãa]|da\\s+tarde|da\\s+noite))?'

/**
 * A time written explicitly (plan E33): "às 15h", "15h", "15:30", "3pm",
 * "ao meio-dia", "às 3 da tarde". "as 2 toalhas" (no accent, no "h", not
 * at the end) and "2h de leitura" (a duration) are not times.
 */
function extractTime(text: string): { rest: string; match: TimeMatch | null } {
  const found = (index: number, length: number, hours: number, minutes: number, raw: string) => ({
    rest: stripDateSpan(text, index, length),
    match: { hours, minutes, text: raw.trim(), index }
  })

  const noon = words('(?:(?:ao|a|à|at)\\s+)?(?:meio[-\\s]dia|noon)').exec(text)
  if (noon) return found(noon.index, noon[0].length, 12, 0, noon[0])
  const midnight = words('(?:(?:à|a|at)\\s+)?(?:meia[-\\s]noite|midnight)').exec(text)
  if (midnight) return found(midnight.index, midnight[0].length, 0, 0, midnight[0])

  const after = (match: RegExpMatchArray): string => text.slice((match.index ?? 0) + match[0].length)
  const candidates: Array<{
    regex: RegExp
    /** Capture groups of the hour, the minutes, am/pm and "da tarde". */
    hour: number
    minutes: number[]
    meridiem?: number
    period?: number
    accept: (match: RegExpMatchArray) => boolean
  }> = [
    {
      // "3pm", "às 3pm", "at 11:30am"
      regex: words('(?:(?:às|as|at)\\s*)?(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)', 'giu'),
      hour: 1,
      minutes: [2],
      meridiem: 3,
      accept: () => true
    },
    {
      // "às 15", "às 15h", "as 15:30", "at 3"; a plain "as 2" counts only at the end
      regex: words(`(às|as|at)\\s*(\\d{1,2})(?::(\\d{2}))?\\s*(h|hs|horas?)?${PERIOD}`, 'giu'),
      hour: 2,
      minutes: [3],
      period: 5,
      accept: (match) =>
        match[1].toLowerCase() !== 'as' ||
        Boolean(match[3] || match[4] || match[5]) ||
        /^[\s.,;!?]*$/.test(after(match))
    },
    {
      // "15h", "15h30", "3h da tarde"; "2h de leitura" is a duration
      regex: words(`(\\d{1,2})(?::(\\d{2}))?\\s*(?:h|hs)(\\d{2})?${PERIOD}`, 'giu'),
      hour: 1,
      minutes: [2, 3],
      period: 4,
      accept: (match) => !/^\s+de\s+\p{L}/iu.test(after(match))
    },
    {
      regex: words(`(\\d{1,2}):(\\d{2})${PERIOD}`, 'giu'),
      hour: 1,
      minutes: [2],
      period: 3,
      accept: () => true
    }
  ]

  for (const candidate of candidates) {
    for (const match of text.matchAll(candidate.regex)) {
      if (match.index === undefined || !candidate.accept(match)) continue
      let hours = Number(match[candidate.hour])
      const captured = candidate.minutes.map((group) => match[group]).filter(Boolean)
      if (captured.length > 1) continue
      const minutes = Number(captured[0] ?? 0)
      if (candidate.meridiem !== undefined) {
        if (hours < 1 || hours > 12) continue
        const suffix = (match[candidate.meridiem] ?? '').toLowerCase()
        if (suffix === 'pm' && hours < 12) hours += 12
        if (suffix === 'am' && hours === 12) hours = 0
      }
      const period = normalize(match[candidate.period ?? -1] ?? '')
      if ((period.endsWith('tarde') || period.endsWith('noite')) && hours < 12) hours += 12
      if (!Number.isFinite(hours) || !Number.isFinite(minutes) || hours > 23 || minutes > 59) continue
      return found(match.index, match[0].length, hours, minutes, match[0])
    }
  }

  return { rest: text, match: null }
}

function extractRelativeDateTime(
  text: string,
  now: Date
): { rest: string; match: { date: Date; text: string; index: number } | null } {
  const patterns: Array<{ regex: RegExp; build: (match: RegExpMatchArray) => Date }> = [
    {
      regex: words('(?:em|daqui\\s+a|dentro\\s+de)\\s+(\\d{1,3})\\s+(minutos?|mins?|horas?)'),
      build: (match) => {
        const amount = Number(match[1])
        const unit = normalize(match[2])
        const date = new Date(now)
        if (unit.startsWith('min')) date.setMinutes(date.getMinutes() + amount)
        else date.setHours(date.getHours() + amount)
        return date
      }
    },
    {
      regex: words('(?:em|daqui\\s+a)\\s+meia\\s+hora'),
      build: () => new Date(now.getTime() + 30 * 60_000)
    }
  ]

  for (const pattern of patterns) {
    const result = pattern.regex.exec(text)
    if (!result || result.index === undefined) continue
    return {
      rest: stripSpan(text, result.index, result[0].length),
      match: {
        date: pattern.build(result),
        text: result[0].trim(),
        index: result.index
      }
    }
  }

  return { rest: text, match: null }
}

/**
 * "3/2" and "3/2/2027" by the date format of the preferences (plan E50a):
 * day first by default; an impossible date tries the other order.
 */
function extractNumericDate(text: string, now: Date, format: 'dmy' | 'mdy'): { rest: string; match: DateMatch | null } {
  const found = /(?<![\p{L}\p{N}_/])(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?![\p{L}\p{N}_/])/u.exec(text)
  if (!found) return { rest: text, match: null }
  // "Comer 1/2 pizza" is a fraction (E33): a date ends the text or comes
  // before a time or a quick add token.
  const after = text.slice(found.index + found[0].length).trimStart()
  if (after && !/^(?:às|as|at|\d|[#@!{%*/\[,;.])/iu.test(after)) return { rest: text, match: null }
  const first = Number(found[1])
  const second = Number(found[2])
  const year = found[3] ? (found[3].length === 2 ? 2000 + Number(found[3]) : Number(found[3])) : null
  const build = (day: number, month: number): Date | null => {
    if (month < 1 || month > 12 || day < 1 || day > 31) return null
    const fits = (y: number): Date => new Date(y, month - 1, day)
    const date = year !== null ? fits(year) : nextMonth(now, fits)
    return date.getDate() === day ? date : null
  }
  const date = format === 'mdy' ? (build(second, first) ?? build(first, second)) : (build(first, second) ?? build(second, first))
  if (!date) return { rest: text, match: null }
  return {
    rest: stripDateSpan(text, found.index, found[0].length),
    match: { dateKey: formatDateKey(date), text: found[0], index: found.index }
  }
}

function extractRelativeDate(
  text: string,
  now: Date,
  prefs: DatePrefs = {}
): { rest: string; match: DateMatch | null } {
  const phrasePatterns: Array<{ regex: RegExp; build: () => Date }> = [
    {
      // The chosen day of the next week (plan E50b; Monday by default).
      regex: words('pr[oó]xima\\s+semana|semana\\s+que\\s+vem|next\\s+week'),
      build: () => parseDateKey(nextWeekDate(now, prefs.nextWeekDay, prefs.startOfWeek))
    },
    {
      regex: words('pr[oó]ximo\\s+m[eê]s|m[eê]s\\s+que\\s+vem|next\\s+month'),
      build: () => offsetMonths(now, 1)
    },
    {
      regex: words('pr[oó]ximo\\s+ano|ano\\s+que\\s+vem|next\\s+year'),
      build: () => offsetMonths(now, 12)
    },
    {
      // The weekend day of the preferences (plan E50b; Saturday by default).
      regex: words('fim\\s+de\\s+semana|final\\s+de\\s+semana|(?:this\\s+)?weekend'),
      build: () => parseDateKey(weekendDate(now, prefs.weekendStartDay))
    }
  ]

  for (const pattern of phrasePatterns) {
    const result = pattern.regex.exec(text)
    if (!result || result.index === undefined) continue
    return {
      rest: stripDateSpan(text, result.index, result[0].length),
      match: {
        dateKey: formatDateKey(pattern.build()),
        text: result[0].trim(),
        index: result.index
      }
    }
  }

  const regex = words('(?:em|daqui\\s+a|dentro\\s+de|in)\\s+(\\d{1,3})\\s+(dias?|days?|semanas?|weeks?|meses|m[eê]s|months?|anos?|years?)')
  const result = regex.exec(text)
  if (!result || result.index === undefined) return { rest: text, match: null }

  const amount = Number(result[1])
  const unit = normalize(result[2])
  let date = startOfDay(now)
  if (/^(dia|day)/.test(unit)) date = addDays(date, amount)
  else if (/^(semana|week)/.test(unit)) date = addDays(date, amount * 7)
  else date = offsetMonths(date, /^(mes|month)/.test(unit) ? amount : amount * 12)

  return {
    rest: stripDateSpan(text, result.index, result[0].length),
    match: {
      dateKey: formatDateKey(date),
      text: result[0].trim(),
      index: result.index
    }
  }
}

function extractNamedDate(
  text: string,
  now: Date
): { rest: string; match: DateMatch | null } {
  const regex = words('(depois\\s+de\\s+amanh[ãa]|antes\\s+de\\s+ontem|hoje|amanh[ãa]|ontem)')
  const result = regex.exec(text)
  if (!result || result.index === undefined) return { rest: text, match: null }

  const value = normalize(result[1])
  let date = startOfDay(now)
  if (value === 'amanha') date = addDays(date, 1)
  else if (value === 'ontem') date = addDays(date, -1)
  else if (value.startsWith('depois')) date = addDays(date, 2)
  else if (value.startsWith('antes')) date = addDays(date, -2)

  return {
    rest: stripDateSpan(text, result.index, result[0].length),
    match: {
      dateKey: formatDateKey(date),
      text: result[0].trim(),
      index: result.index
    }
  }
}

function extractWeekday(
  text: string,
  now: Date
): { rest: string; match: DateMatch | null } {
  // "sábado", "no sábado", "neste domingo", "próxima segunda", "sexta que vem"
  const regex = words(
    `(?:(próxima|proxima|próximo|proximo|nesta|neste|nessa|nesse|esta|este|essa|esse|na|no)\\s+)?(${WEEKDAY_NAMES})(?:-feira)?(?:\\s+que\\s+vem)?`
  )
  const result = regex.exec(text)
  if (!result || result.index === undefined) return { rest: text, match: null }

  const qualifier = normalize(result[1] ?? '')
  const forceNext =
    qualifier === 'proxima' || qualifier === 'proximo' || result[0].toLowerCase().includes('que vem')
  const code = WEEKDAY_CODES[normalize(result[2])]
  const date = nextWeekday(now, code, forceNext)

  return {
    rest: stripDateSpan(text, result.index, result[0].length),
    match: {
      dateKey: formatDateKey(date),
      text: result[0].trim(),
      index: result.index
    }
  }
}

/**
 * Parses Todoist-style quick add syntax:
 * "Comprar leite amanhã às 18h @mercado p2 #Pessoal"
 */
/** "dia 15", "no dia 15", "até o dia 15", "dia 15 de março [de 2027]" (plan E33). */
function extractDayOfMonth(
  text: string,
  now: Date
): { rest: string; match: DateMatch | null } {
  const regex = words(
    `(?:(?:no|o)\\s+)?dia\\s+(\\d{1,2})(?:\\s+de\\s+(${MONTH_NAMES})(?:\\s+de\\s+(\\d{4}))?)?` +
      `|(?:on\\s+)?the\\s+(${DAY_ORDINAL})(?=\\s*(?:$|[,.:;!?]|(?:at\\s+)?\\d))`,
    'giu'
  )
  for (const result of text.matchAll(regex)) {
    if (result.index === undefined) continue
    // "dia 2 da viagem" counts the days of something, not the calendar.
    if (!result[2] && /^\s+(?:da|do|das|dos)\s/i.test(text.slice(result.index + result[0].length))) continue
    const date = dayOfMonthDate(
      parseInt(result[1] ?? result[4], 10),
      result[2] ? MONTH_INDEX[normalize(result[2])] : null,
      result[3] ? Number(result[3]) : null,
      now
    )
    if (!date) continue
    return {
      rest: stripDateSpan(text, result.index, result[0].length),
      match: { dateKey: formatDateKey(date), text: result[0].trim(), index: result.index }
    }
  }
  return { rest: text, match: null }
}

/** Abbreviations chrono reads as weekdays that are ordinary words ("Ter paciência"). */
const WORD_NOT_WEEKDAY = /^(?:ter|sex|dom|sun|sat|wed)\.?$/i

/**
 * chrono finds dates in ordinary words (plan E33): "Ter paciência", "1/2",
 * "de 2", "2h", "à noite". Only a result with a certain day or weekday counts.
 */
function isRealDate(result: chrono.ParsedResult): boolean {
  const text = result.text.trim()
  if (WORD_NOT_WEEKDAY.test(text)) return false
  // "1/2" is a fraction; "1/05" and "15/12" are dates.
  if (/^\d\/\d$/.test(text)) return false
  if (/^(?:(?:de|em|no|na|o|a|as|às|at|on)\s+)?\d{1,2}$/i.test(text)) return false
  // chrono reads "2h" as "in 2 hours"; "em 2 horas" has its own extractor.
  if (/^\d{1,3}\s*(?:h|hs|horas?|min|mins|minutos?)$/i.test(text)) return false
  return result.start.isCertain('day') || result.start.isCertain('weekday')
}

/**
 * Date, time and recurrence written in `text` ("amanhã 15h", "toda segunda",
 * "dia 10"), in Portuguese or English. Shared by quick add and the date
 * picker (plan E13b).
 */
/** A date written in full at the start of `text` ("31 dez", "jan 6"): its key and length. */
function leadingDate(text: string, now: Date, prefs?: DatePrefs): { dateKey: string; length: number } | null {
  // A bound is one short date, never a second recurrence or a free-form title.
  const parts = text.split(/(\s+)/, 19)
  for (let count = parts.length; count > 0; count -= 1) {
    const candidate = parts.slice(0, count).join('').trim()
    if (!candidate) continue
    if (detectRecurrence(candidate, now)) continue
    const parsed = parsePickerDue(candidate, { now, prefs, dateOnly: true })
    if (parsed?.dueDate) {
      return { dateKey: parsed.dueDate, length: parts.slice(0, count).join('').length }
    }
  }
  return null
}

const UNTIL_WORDS = words('at[ée]|until|ending|terminando\\s+em')
const STARTING_WORDS = words('a\\s+partir\\s+de|come[çc]ando(?:\\s+(?:em|a\\s+partir\\s+de))?|iniciando(?:\\s+em)?|start(?:ing)?(?:\\s+on)?')
const COUNT_WORDS = words('(?:por|for)\\s+(\\d{1,3})\\s+(?:vezes|times)')
const LENGTH_WORDS = words(
  '(?:por|durante|for)\\s+(\\d{1,3})\\s+(dias?|days?|semanas?|weeks?|meses|m[eê]s|months?|anos?|years?)'
)

function untilRule(dateKey: string): string {
  return `UNTIL=${dateKey.replace(/-/g, '')}T235959Z`
}

/**
 * Start and end of a recurrence (plan E20f): "até/until/ending X" → UNTIL,
 * "a partir de/starting X" → the first date on or after X, "por N vezes" →
 * COUNT, "por/durante/for N meses" → UNTIL N months from now.
 */
function extractRecurrenceBounds(
  text: string,
  recurrence: RecurrenceMatch,
  now: Date,
  prefs?: DatePrefs
): { rest: string; rrule: string; dueDate: string; text: string; invalid: boolean } {
  let invalid = false
  let rest = text
  let rrule = recurrence.rrule
  let dueDate = recurrence.dueDate
  const pieces: string[] = []

  const count = rest.match(COUNT_WORDS)
  if (count?.index !== undefined && Number(count[1]) > 0) {
    rrule = `${rrule};COUNT=${Number(count[1])}`
    pieces.push(count[0])
    rest = stripSpan(rest, count.index, count[0].length)
  } else {
    const length = rest.match(LENGTH_WORDS)
    if (length?.index !== undefined && Number(length[1]) > 0) {
      const amount = Number(length[1])
      const unit = normalize(length[2])
      const end = startOfDay(now)
      if (/^(dia|day)/.test(unit)) end.setDate(end.getDate() + amount)
      else if (/^(semana|week)/.test(unit)) end.setDate(end.getDate() + amount * 7)
      else if (/^(mes|month)/.test(unit)) end.setMonth(end.getMonth() + amount)
      else end.setFullYear(end.getFullYear() + amount)
      rrule = `${rrule};${untilRule(formatDateKey(end))}`
      pieces.push(length[0])
      rest = stripSpan(rest, length.index, length[0].length)
    }
  }

  for (const [regex, apply] of [
    [UNTIL_WORDS, (dateKey: string) => (rrule = `${rrule};${untilRule(dateKey)}`)],
    [
      STARTING_WORDS,
      (dateKey: string) => {
        const first = firstOccurrenceOnOrAfter({ rrule, now: parseDateKey(dateKey) })
        if (first) dueDate = first.dueDate
        else invalid = true
      }
    ]
  ] as const) {
    const match = rest.match(regex)
    if (match?.index === undefined) continue
    const after = rest.slice(match.index + match[0].length)
    const spaces = after.length - after.trimStart().length
    const date = leadingDate(after.trimStart(), now, prefs)
    if (!date) continue
    apply(date.dateKey)
    const span = match[0].length + spaces + date.length
    pieces.push(rest.slice(match.index, match.index + span).trim())
    rest = stripSpan(rest, match.index, span)
  }

  const end = /;UNTIL=(\d{8})/.exec(rrule)?.[1]
  if (end && end < dueDate.replace(/-/g, '')) invalid = true
  if ((rrule.match(/;(?:COUNT|UNTIL)=/g)?.length ?? 0) > 1) invalid = true
  return { rest, rrule, dueDate, text: pieces.join(' '), invalid }
}

export function parseDue(
  text: string,
  options: { now?: Date; baseDate?: string | null; prefs?: DatePrefs } = {}
): ParsedDue {
  const now = options.now ?? new Date()
  let working = text.replace(/\s{2,}/g, ' ').trim()
  if (NO_DATE.has(normalize(working))) {
    return {
      dueDate: null,
      dueDatetime: null,
      dueString: null,
      recurrence: null,
      recurrenceMode: 'due',
      rest: '',
      clear: true
    }
  }

  const recurrence = detectRecurrence(working, now)
  let recurrenceText: string | null = null
  let invalidBounds = false
  if (recurrence) {
    recurrenceText = recurrence.text
    working = stripSpan(working, recurrence.index, recurrence.text.length)
    // "até 31 dez", "a partir de 4 jan", "por 5 vezes": only with a
    // recurrence, and before the dates, so they do not become the due date.
    const bounds = extractRecurrenceBounds(working, recurrence, now, options.prefs)
    invalidBounds = bounds.invalid
    working = bounds.rest
    recurrence.rrule = bounds.rrule
    recurrence.dueDate = bounds.dueDate
    if (bounds.text) recurrenceText = `${recurrenceText} ${bounds.text}`
  }

  const extractedExtra = extractExtraDate(working, now)
  working = extractedExtra.rest

  const extractedRelativeDateTime = extractRelativeDateTime(working, now)
  working = extractedRelativeDateTime.rest

  const extractedNumeric = extractNumericDate(working, now, options.prefs?.dateFormat ?? 'dmy')
  working = extractedNumeric.rest

  const extractedRelative = extractRelativeDate(working, now, options.prefs ?? {})
  working = extractedRelative.rest

  const extractedNamed = extractNamedDate(working, now)
  working = extractedNamed.rest

  const extractedWeekday = extractWeekday(working, now)
  working = extractedWeekday.rest

  const extractedDay = extractDayOfMonth(working, now)
  working = extractedDay.rest

  // The time after the dates: in "as 15 amanhã" it ends the text once
  // "amanhã" is out.
  const extractedTime = extractTime(working)
  working = extractedTime.rest
  // "de manhã", "à tarde"… only with no clock time ("3 da tarde" is one).
  const datedSoFar = Boolean(
    recurrence ||
      extractedExtra.match ||
      extractedRelativeDateTime.match ||
      extractedRelative.match ||
      extractedNamed.match ||
      extractedWeekday.match ||
      extractedDay.match ||
      // chrono reads "tomorrow" later on; ask it now whether a day is there.
      [...chrono.pt.casual.parse(working, now, { forwardDate: true }), ...chrono.en.casual.parse(working, now, { forwardDate: true })].some(
        (result) => isRealDate(result) && result.start.isCertain('day')
      )
  )
  const extractedPart = extractedTime.match ? { rest: working, match: null } : extractDayPart(working, datedSoFar)
  working = extractedPart.rest
  const time = extractedTime.match ?? extractedPart.match

  let chronoDate: Date | null = null
  let chronoText: string | null = null
  let chronoExplicitDay = false

  const ptResults = chrono.pt.casual.parse(working, now, { forwardDate: true })
  const enResults = chrono.en.casual.parse(working, now, { forwardDate: true })
  const chronoResult = [...ptResults, ...enResults].find(isRealDate)
  let chronoTime: { hours: number; minutes: number } | null = null
  if (chronoResult) {
    chronoDate = chronoResult.start.date()
    chronoText = chronoResult.text
    chronoExplicitDay = chronoResult.start.isCertain('day')
    if (chronoExplicitDay && chronoResult.start.isCertain('hour')) {
      chronoTime = { hours: chronoDate.getHours(), minutes: chronoDate.getMinutes() }
    }
    working = stripDateSpan(working, chronoResult.index, chronoResult.text.length)
  }

  let dueDate =
    recurrence?.dueDate ??
    (extractedRelativeDateTime.match
      ? formatDateKey(extractedRelativeDateTime.match.date)
      : null) ??
    extractedExtra.match?.dateKey ??
    extractedNumeric.match?.dateKey ??
    extractedNamed.match?.dateKey ??
    extractedRelative.match?.dateKey ??
    extractedWeekday.match?.dateKey ??
    extractedDay.match?.dateKey ??
    null

  if (chronoDate && !extractedRelativeDateTime.match) {
    if (!dueDate || chronoExplicitDay) {
      dueDate = formatDateKey(chronoDate)
    }
  }

  // chrono's time counts only when it was certain together with the day.
  const finalTime =
    time ??
    (recurrence?.time ? { ...recurrence.time, text: '', index: 0 } : null) ??
    (chronoTime ? { ...chronoTime, text: '', index: 0 } : null)
  if (!dueDate && finalTime) {
    dueDate = options.baseDate ?? formatDateKey(now)
    // A time alone that already passed today means tomorrow (Todoist help).
    if (!options.baseDate && finalTime.hours * 60 + finalTime.minutes <= now.getHours() * 60 + now.getMinutes()) {
      dueDate = formatDateKey(addDays(now, 1))
    }
  }

  let dueDatetime: string | null = extractedRelativeDateTime.match
    ? extractedRelativeDateTime.match.date.toISOString()
    : null
  if (dueDate && finalTime) {
    const date = parseDateKey(dueDate)
    date.setHours(finalTime.hours, finalTime.minutes, 0, 0)
    dueDatetime = date.toISOString()
  }

  const dueString =
    [
      recurrenceText,
      extractedRelativeDateTime.match?.text,
      extractedExtra.match?.text,
      extractedNumeric.match?.text,
      extractedNamed.match?.text,
      extractedRelative.match?.text,
      extractedWeekday.match?.text,
      extractedDay.match?.text,
      chronoText,
      time?.text
    ]
      .filter(Boolean)
      .join(', ') || null

  const dates = [recurrence, extractedRelativeDateTime.match, extractedExtra.match, extractedNumeric.match,
    extractedNamed.match, extractedRelative.match, extractedWeekday.match, extractedDay.match, chronoResult]
  const clocks = [extractedRelativeDateTime.match, time, chronoTime]
  const ambiguous = invalidBounds || Boolean(chronoResult?.end) ||
    dates.filter(Boolean).length > 1 || clocks.filter(Boolean).length > 1

  return {
    ...(ambiguous ? { ambiguous: true as const } : {}),
    dueDate,
    dueDatetime,
    dueString,
    recurrence: recurrence?.rrule ?? null,
    recurrenceMode: recurrence?.mode ?? 'due',
    rest: working.replace(/\s+/g, ' ').trim(),
    clear: false
  }
}

type ReminderSpec =
  | { kind: 'before'; minutes: number }
  | { kind: 'at'; instant: Date }
  | { kind: 'time'; hours: number; minutes: number }

const REMINDER_UNITS: Record<string, number> = { m: 1, min: 1, h: 60, d: 1_440, s: 10_080, w: 10_080 }

/** Hour of "3pm", "15", "às 15h30". */
function clockTime(hours: number, minutes: number, meridiem?: string): { hours: number; minutes: number } | null {
  let hour = hours
  if (meridiem) {
    const pm = meridiem.toLowerCase() === 'pm'
    if (hour < 1 || hour > 12) return null
    hour = (hour % 12) + (pm ? 12 : 0)
  }
  return hour <= 23 && minutes <= 59 ? { hours: hour, minutes } : null
}

/**
 * Reminders typed with "!" (plan E20c, decision 20), taken out before the
 * dates so "!amanhã" does not become the due date:
 * - before the task: "!30ma", "!1ha", "!1da", "!1sa" (pt) and "!30mb",
 *   "!1hb", "!1db", "!1wb" (en);
 * - in N: "!15m", "!2h", "!em 30 min", "!in 30 min";
 * - at a time: "!15:00", "!3pm", "!às 15h";
 * - presets: "!depois"/"!later", "!amanhã"/"!tomorrow", "!próxima semana"/"!nextweek".
 * "!1"–"!4" alone stay priorities (a reminder always has a unit or a word).
 */
function extractReminders(text: string, now: Date): { rest: string; specs: Array<ReminderSpec & { index: number }> } {
  let rest = text
  const specs: Array<ReminderSpec & { index: number }> = []
  const take = (regex: RegExp, build: (match: RegExpExecArray) => ReminderSpec | null): void => {
    rest = rest.replace(regex, (...args: unknown[]) => {
      const match = args.slice(0, -2) as unknown as RegExpExecArray
      const full = match[0]
      const index = args[args.length - 2] as number
      const spec = build(match)
      if (!spec || (spec.kind === 'before' && spec.minutes > 10_080)) return full
      specs.push({ ...spec, index })
      // Keep the length, so the other indexes stay valid.
      return `${match[1]}${' '.repeat(full.length - match[1].length)}`
    })
  }
  const end = '(?=\\s|$)'
  take(new RegExp(`(^|\\s)!(\\d{1,4})(m|min|h|d|s|w)(a|b)${end}`, 'giu'), (match) => ({
    kind: 'before',
    minutes: Number(match[2]) * REMINDER_UNITS[match[3].toLowerCase()]
  }))
  take(
    new RegExp(`(^|\\s)!(?:em|in)\\s+(\\d{1,4})\\s*(m|min|minutos?|minutes?|h|horas?|hours?)${end}`, 'giu'),
    (match) => {
      const minutes = Number(match[2]) * (match[3].toLowerCase().startsWith('h') ? 60 : 1)
      return { kind: 'at', instant: new Date(now.getTime() + minutes * 60_000) }
    }
  )
  take(new RegExp(`(^|\\s)!(\\d{1,4})(m|min|h)${end}`, 'giu'), (match) => {
    const minutes = Number(match[2]) * (match[3].toLowerCase() === 'h' ? 60 : 1)
    return { kind: 'at', instant: new Date(now.getTime() + minutes * 60_000) }
  })
  take(new RegExp(`(^|\\s)!(\\d{1,2}):(\\d{2})${end}`, 'giu'), (match) => {
    const time = clockTime(Number(match[2]), Number(match[3]))
    return time ? { kind: 'time', ...time } : null
  })
  take(new RegExp(`(^|\\s)!(\\d{1,2})\\s?(am|pm)${end}`, 'giu'), (match) => {
    const time = clockTime(Number(match[2]), 0, match[3])
    return time ? { kind: 'time', ...time } : null
  })
  take(new RegExp(`(^|\\s)![àa]s\\s+(\\d{1,2})(?:h(\\d{2})?|:(\\d{2}))?${end}`, 'giu'), (match) => {
    const time = clockTime(Number(match[2]), Number(match[3] ?? match[4] ?? 0))
    return time ? { kind: 'time', ...time } : null
  })
  take(new RegExp(`(^|\\s)!(depois|later)${end}`, 'giu'), () => {
    const at = new Date(now.getTime() + 4 * 3_600_000)
    if (at.getMinutes() > 0 || at.getSeconds() > 0) at.setHours(at.getHours() + 1, 0, 0, 0)
    return { kind: 'at', instant: at }
  })
  take(new RegExp(`(^|\\s)!(amanh[ãa]|tomorrow)${end}`, 'giu'), () => {
    const at = startOfDay(addDays(now, 1))
    at.setHours(9, 0, 0, 0)
    return { kind: 'at', instant: at }
  })
  take(new RegExp(`(^|\\s)!(pr[óo]xima\\s+semana|next\\s*week)${end}`, 'giu'), () => {
    const at = nextWeekday(now, 'MO', true)
    at.setHours(9, 0, 0, 0)
    return { kind: 'at', instant: at }
  })
  specs.sort((a, b) => a.index - b.index)
  return { rest, specs }
}

/**
 * "{data}" sets the deadline, "{sem prazo}" / "{no deadline}" says there is
 * none (plan E42c, as in the original). Only the day counts; a repetition is
 * not a deadline, and braces around anything else stay in the title.
 */
function extractDeadline(text: string, now: Date): { rest: string; deadline: string | null } {
  let deadline: string | null = null
  const rest = text.replace(/(^|\s)\{([^{}]+)\}(?=\s|$)/gu, (whole, lead: string, inner: string) => {
    const value = inner.trim()
    if (/^(sem prazo|no deadline)$/iu.test(value)) return lead
    const parsed = parseDue(value, { now })
    if (!parsed.dueDate || parsed.recurrence || parsed.rest.trim()) return whole
    deadline = parsed.dueDate
    return lead
  })
  return { rest: rest.replace(/\s{2,}/g, ' ').trim(), deadline }
}

const HOUR_UNITS = '(?:h|hr|hrs|hora|horas|hour|hours)'
const MINUTE_UNITS = '(?:m|min|mins|minuto|minutos|minute|minutes)'

/**
 * What the original refuses (plan E48c, Todoist help): "every day except",
 * different times in one rule ("every mon at 8pm, tue at 9pm") and two
 * patterns ("every monday every 1 hour"). The task still saves; the
 * preview warns that the rule was not understood as written.
 */
function unsupportedRecurrence(text: string, now: Date): boolean {
  if (!detectRecurrence(text, now)) return false
  const count = (pattern: string): number => [...text.matchAll(new RegExp(words(pattern).source, 'giu'))].length
  return count('exceto|except') > 0 || count('(?:at|às|as)\\s+\\d{1,2}(?::\\d{2})?(?:\\s*(?:am|pm|h))?') >= 2 || count('every!?|a\\s+cada!?|tod[oa]s?') >= 2
}

/**
 * A duration in the text (plan E43c, as in the original): "for 1h 30m",
 * "por 30min", "[45m]", "sem duração", or a range of times ("9:30-10:00",
 * "das 21:00 às 22:30"), which also sets the start time. Only 1–1,439
 * minutes count; "por 3 meses" (the end of a repetition) is not one.
 */
function extractDuration(text: string): { rest: string; durationAmount: number | null; cleared: boolean; token?: string } {
  let durationAmount: number | null = null
  const valid = (minutes: number): boolean => minutes >= 1 && minutes <= 1_439
  let rest = text.replace(/(^|\s)(no duration|sem dura[çc][ãa]o)(?=\s|$)/giu, '$1')
  const cleared = rest !== text
  let token: string | undefined
  const take = (pattern: RegExp, read: (match: RegExpExecArray) => { minutes: number; replace: string } | null): void => {
    if (durationAmount !== null) return
    const match = pattern.exec(rest)
    if (!match) return
    const result = read(match)
    if (!result || !valid(result.minutes)) return
    durationAmount = result.minutes
    token = match[0].trim()
    rest = `${rest.slice(0, match.index)}${match[1] ?? ''}${result.replace}${rest.slice(match.index + match[0].length)}`
  }
  const clock = (hours: string, minutes: string | undefined): number => Number(hours) * 60 + Number(minutes ?? 0)
  const at = (hours: string, minutes: string | undefined): string => `às ${hours}:${(minutes ?? '00').padStart(2, '0')}`
  // Ranges set the start time too.
  take(/(^|\s)(?:das|from)\s+(\d{1,2})(?:[:h](\d{2}))?h?\s+(?:às|as|to)\s+(\d{1,2})(?:[:h](\d{2}))?h?(?=\s|$)/iu, (match) => ({
    minutes: clock(match[4], match[5]) - clock(match[2], match[3]),
    replace: at(match[2], match[3])
  }))
  take(/(^|\s)(\d{1,2})[:h](\d{2})?\s*[-–]\s*(\d{1,2})[:h](\d{2})?(?=\s|$)/iu, (match) => ({
    minutes: clock(match[4], match[5]) - clock(match[2], match[3]),
    replace: at(match[2], match[3])
  }))
  take(new RegExp(`(^|\\s)(?:for|por)\\s+(\\d+)\\s*${HOUR_UNITS}(?:\\s*(\\d+)\\s*${MINUTE_UNITS})?(?=\\s|$)`, 'iu'), (match) => ({
    minutes: Number(match[2]) * 60 + Number(match[3] ?? 0),
    replace: ''
  }))
  take(new RegExp(`(^|\\s)(?:for|por)\\s+(\\d+)\\s*${MINUTE_UNITS}(?=\\s|$)`, 'iu'), (match) => ({ minutes: Number(match[2]), replace: '' }))
  take(/(^|\s)\[(?:(\d+)h)?\s*(?:(\d+)m)?\]/iu, (match) =>
    match[2] || match[3] ? { minutes: Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0), replace: '' } : null
  )
  return { rest: rest.replace(/\s{2,}/g, ' ').trim(), durationAmount, cleared, token }
}

// In a subtask, #Hoje is literal text. Keep the entire name, including
// quoted dates, out of every recognizer until the title is assembled.
function protectDestinations(input: string): { text: string; restore: (title: string) => string } {
  let marker = '\uE000'
  while (input.includes(marker)) marker += '\uE001'
  const tokens: string[] = []
  const text = input.replace(/(^|\s)([#№/](?:"[^"]+"|[\p{L}\p{N}_-]+))/gu, (_, space: string, token: string) => {
    tokens.push(token)
    return space + marker
  })
  return {
    text,
    restore(title) {
      let i = 0
      return title.replaceAll(marker, () => tokens[i++])
    }
  }
}

// Do not take a date, priority, project, etc. out of a formatted title.
// Quoted names are already handled as a whole by splitTokens.
function protectFormatting(input: string): { text: string; restore: (title: string) => string } | null {
  if (!/[*_`~\[]/.test(input)) return null
  const quoted = Array.from(input.matchAll(/(?:^|\s)[#№/@]"(?:[^"]|"")*"/g))
  let marker = '\uE002'
  while (input.includes(marker)) marker += '\uE003'
  const fields: string[] = []
  let at = 0
  let text = ''
  parseInline(input, (from, to) => {
    if (quoted.some(match => from >= match.index && from < match.index + match[0].length)) return
    text += input.slice(at, from) + marker + fields.length + marker
    fields.push(input.slice(from, to))
    at = to
  })
  if (!fields.length) return null
  const pattern = new RegExp(marker + '(\\d+)' + marker, 'g')
  return {
    text: text + input.slice(at),
    restore: title => title.replace(pattern, (_, index: string) => fields[Number(index)])
  }
}

export function parseQuickAdd(input: string, context: QuickAddContext = {}): ParsedQuickAdd {
  const now = context.now ?? new Date()
  const projects = context.projects ?? []
  const formatted = protectFormatting(input)
  const names = protectNames(formatted?.text ?? input)
  const raw = names.text
  const literals = context.fixedProject ? protectDestinations(raw) : null
  let working = (literals?.text ?? raw).replace(/\s{2,}/g, ' ').trim()

  const extractedDeadline = extractDeadline(working, now)
  working = extractedDeadline.rest

  const extractedReminders = extractReminders(working, now)
  working = extractedReminders.rest

  // After the reminders: "!30m" stays a reminder, as in the original.
  const extractedDuration = extractDuration(working)
  working = extractedDuration.rest

  const parts = splitTokens(working, projects)
  const { sectionToken, priority } = parts
  const projectName = parts.projectName && names.name(parts.projectName)
  const sectionName = parts.sectionName && names.name(parts.sectionName)
  const labelNames = [...new Map(parts.labelNames.map(names.name).map(name => [normalize(name), name])).values()]
  working = parts.content

  const detected: ParsedDue =
    context.parseDates === false
      ? { dueDate: null, dueDatetime: null, dueString: null, recurrence: null, recurrenceMode: 'due', rest: working, clear: false }
      : parseDue(working, {
          now,
          baseDate: context.baseDate ?? context.defaultDueDate,
          prefs: {
            dateFormat: context.dateFormat,
            nextWeekDay: context.nextWeekDay,
            weekendStartDay: context.weekendStartDay,
            startOfWeek: context.startOfWeek
          }
        })
  // "sem data" alone clears a date in the picker; in quick add it is a title.
  if (!detected.clear) working = detected.rest
  const day = detected.dueDate ?? context.defaultDueDate ?? null
  const due = context.selectedDue ?? {
    ...detected,
    dueDate: day,
    dueDatetime: detected.dueDatetime ?? (day && context.defaultDueDatetime
      ? atSameTime(day, context.defaultDueDatetime)
      : null)
  }
  const project = findProject(projectName, projects)

  // The section lives in the target project: the one typed, or the view's.
  // Without a project (the Inbox has no sections) the text stays in the title.
  const selected = context.chosenProject
  const useSelected = selected && (!project.name || selected.replaces === project.name)
  const targetProjectId = useSelected ? selected.id : project.id ?? (project.name ? null : context.defaultProjectId ?? null)
  const targetName = useSelected ? selected.name : project.name ?? context.defaultProjectName
  let sectionId: string | null = null
  let resolvedSectionName: string | null = null
  if (sectionName && (targetProjectId || targetName)) {
    const wanted = normalize(sectionName)
    const section = targetProjectId
      ? context.sections?.find((item) => item.projectId === targetProjectId && normalize(item.name) === wanted)
      : undefined
    sectionId = section?.id ?? null
    resolvedSectionName = section?.name ?? sectionName
  } else if (sectionToken) {
    working = `${working} ${sectionToken}`
  }

  const reminders: QuickAddReminder[] = []
  const issues: QuickAddIssue[] = []
  if (unsupportedRecurrence(literals?.text ?? raw, now)) issues.push('recurrenceUnsupported')
  const reminderDue = !due.dueDate && !due.recurrence && context.reminderBase ? context.reminderBase : due
  for (const spec of extractedReminders.specs) {
    if (spec.kind === 'before') {
      // Only for a task with a time, as in the original.
      if (reminderDue.dueDatetime) reminders.push({ relativeMinutes: spec.minutes })
      else if (!issues.includes('reminderNeedsTime')) issues.push('reminderNeedsTime')
    } else if (spec.kind === 'at') {
      reminders.push({ remindAt: spec.instant.toISOString() })
    } else {
      // At a time: on the task's day, or today.
      const day = reminderDue.dueDate ? parseDateKey(reminderDue.dueDate) : startOfDay(now)
      day.setHours(spec.hours, spec.minutes, 0, 0)
      reminders.push({ remindAt: day.toISOString() })
    }
  }

  const content = names.restore(cleanupContent(literals?.restore(working) ?? working))
  return {
    content: formatted?.restore(content) ?? content,
    ...(context.selectedDue?.dueDate === null ? { dateCleared: true as const } : {}),
    dueDate: due.dueDate,
    dueDatetime: due.dueDatetime,
    dueString: due.dueString,
    recurrence: due.recurrence,
    recurrenceMode: due.recurrenceMode,
    priority,
    projectId: project.id,
    projectName: project.name,
    sectionId,
    sectionName: resolvedSectionName,
    labelNames,
    reminders,
    issues,
    deadline: extractedDeadline.deadline,
    ...(extractedDuration.token ? { durationToken: extractedDuration.token } : {}),
    ...(extractedDuration.cleared && !extractedDuration.durationAmount ? { durationCleared: true as const } : {}),
    durationAmount: extractedDuration.durationAmount
  }
}

export function parsePickerDue(
  text: string,
  options: { now?: Date; baseDate?: string | null; prefs?: DatePrefs; dateOnly?: boolean; deadline?: boolean }
): ParsedDue | null {
  const clearDeadline = options.deadline && /^no\s+deadline$/i.test(text.trim())
  const parsed = parseDue(clearDeadline ? 'no date' : text, options)
  if (parsed.clear) return parsed
  if (!parsed.dueDate || parsed.rest || parsed.ambiguous) return null
  if ((options.dateOnly || options.deadline) && (parsed.dueDatetime || parsed.recurrence)) return null
  return parsed
}
