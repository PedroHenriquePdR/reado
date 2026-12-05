import * as chrono from 'chrono-node'
import { addDays, formatDateKey, parseDateKey, startOfDay } from './date'
import { firstOccurrenceOnOrAfter, monthlyDayRule } from './recurrence'
import { normalizeText as normalize } from './text'
import type { Priority, Project } from './types'

export interface QuickAddContext {
  now?: Date
  projects?: Pick<Project, 'id' | 'name'>[]
  /** Day a time alone ("às 15h") falls on; default today (plan E33). */
  baseDate?: string | null
}

/** Due date found in a text (plan E13b), and what is left of the text. */
export interface ParsedDue {
  dueDate: string | null
  dueDatetime: string | null
  /** The pieces of text that made the date ("amanhã, 15h"). */
  dueString: string | null
  recurrence: string | null
  /** The text without those pieces. */
  rest: string
  /** The whole text asks for no date ("sem data", "no date"). */
  clear: boolean
}

const NO_DATE = new Set(['sem data', 'no date', 'sem prazo', 'nenhuma'])

export interface ParsedQuickAdd {
  content: string
  dueDate: string | null
  dueDatetime: string | null
  dueString: string | null
  recurrence: string | null
  priority: Priority | null
  projectId: string | null
  projectName: string | null
  labelNames: string[]
}

interface RecurrenceMatch {
  rrule: string
  dueDate: string
  text: string
  index: number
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
  saturday: 'SA'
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

/** Every weekday named in `text`, in week order ("segundas e quartas"). */
function weekdayCodes(text: string): string[] {
  const codes = new Set<string>()
  for (const match of text.matchAll(new RegExp(`${WEEKDAY_NAMES}|${EN_WEEKDAYS}`, 'giu'))) {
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

/** Detects recurring expressions and returns an RRULE plus the first due date. */
export function detectRecurrence(text: string, now = new Date()): RecurrenceMatch | null {
  const patterns: Array<{
    regex: RegExp
    build: (match: RegExpMatchArray) => { rrule: string; dueDate: Date }
  }> = [
    {
      regex: words('(?:todo|todos|todas)\\s+(?:os\\s+)?(?:mês|mes)\\s+(?:no\\s+)?dia\\s+(\\d{1,2})'),
      build: (match) => {
        // Days 29–31 fall back to the month's last day (E8e); the first due
        // date comes from the same rule ("dia 31" in December is the 31st).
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
        `(?:toda|todo|todas|todos)\\s+(?:as\\s+|os\\s+)?${WEEKDAY_ITEM}(?:(?:\\s*,\\s*|\\s+e\\s+)(?:as\\s+|os\\s+|a\\s+|o\\s+)?${WEEKDAY_ITEM})*`
      ),
      build: (match) => weeklyOn(weekdayCodes(match[0]), now)
    },
    {
      // "every monday", "every monday and thursday"
      regex: words(`every\\s+(?:${EN_WEEKDAYS})(?:(?:\\s*,\\s*|\\s+and\\s+)(?:${EN_WEEKDAYS}))*`),
      build: (match) => weeklyOn(weekdayCodes(match[0]), now)
    },
    {
      // "a cada 2 semanas", "a cada mês", "de 3 em 3 dias". "Viagem de 2
      // semanas" is a length, not a recurrence (plan E33).
      regex: words(
        'a\\s+cada\\s+(?:(\\d{1,3})\\s+)?(dias?|semanas?|meses|m[eê]s|anos?)|de\\s+(\\d{1,3})\\s+em\\s+\\3\\s+(dias|semanas|meses|anos)'
      ),
      build: (match) => {
        const interval = Math.max(1, Number(match[1] ?? match[3] ?? 1))
        const unit = normalize(match[2] ?? match[4])
        const freq = unit.startsWith('dia')
          ? 'DAILY'
          : unit.startsWith('semana')
            ? 'WEEKLY'
            : unit.startsWith('mes')
              ? 'MONTHLY'
              : 'YEARLY'
        return {
          rrule: interval > 1 ? `FREQ=${freq};INTERVAL=${interval}` : `FREQ=${freq}`,
          dueDate: startOfDay(now)
        }
      }
    },
    {
      regex: words('todos?\\s+(?:os\\s+)?dias?\\s+(?:[uú]til|[uú]teis)|dias?\\s+(?:[uú]til|[uú]teis)'),
      build: () => ({
        rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
        dueDate: nextBusinessDay(now)
      })
    },
    {
      regex: words('todos\\s+os\\s+dias|todo\\s+dia|diariamente|every\\s+day|daily'),
      build: () => ({ rrule: 'FREQ=DAILY', dueDate: startOfDay(now) })
    },
    {
      regex: words('toda\\s+semana|semanalmente|every\\s+week|weekly'),
      build: () => ({ rrule: 'FREQ=WEEKLY', dueDate: startOfDay(now) })
    },
    {
      regex: words('todo\\s+m[eê]s|mensalmente|every\\s+month|monthly'),
      build: () => ({ rrule: 'FREQ=MONTHLY', dueDate: startOfDay(now) })
    },
    {
      regex: words('todo\\s+ano|anualmente|every\\s+year|yearly|annually'),
      build: () => ({ rrule: 'FREQ=YEARLY', dueDate: startOfDay(now) })
    }
  ]

  for (const pattern of patterns) {
    const match = text.match(pattern.regex)
    if (!match || match.index === undefined) continue
    const built = pattern.build(match)
    return {
      rrule: built.rrule,
      dueDate: formatDateKey(built.dueDate),
      text: match[0],
      index: match.index
    }
  }

  return null
}

function splitTokens(text: string): {
  content: string
  projectName: string | null
  labelNames: string[]
  priority: Priority | null
} {
  let content = text
  let projectName: string | null = null
  const labelNames: string[] = []

  // #"Meu projeto" and @"café da manhã" take names with spaces (E33).
  content = content.replace(/(^|\s)#"([^"]+)"/gu, (_full, space: string, name: string) => {
    if (!projectName) projectName = name.trim()
    return space
  })
  // A project name has a letter: "#42" stays in the text.
  content = content.replace(/(^|\s)#(?=[\p{N}_-]*\p{L})([\p{L}\p{N}_-]+)/gu, (_full, space: string, name: string) => {
    if (!projectName) projectName = name
    return space
  })

  const addLabel = (name: string): void => {
    if (!labelNames.some((label) => normalize(label) === normalize(name))) labelNames.push(name)
  }
  content = content.replace(/(^|\s)@"([^"]+)"/gu, (_full, space: string, name: string) => {
    addLabel(name.trim())
    return space
  })
  content = content.replace(/(^|\s)@([\p{L}\p{N}_-]+)/gu, (_full, space: string, name: string) => {
    addLabel(name)
    return space
  })

  let priority: Priority | null = null
  content = content.replace(
    /(^|\s)(?:p([1-4])|!([1-4]))(?=\s|$)/gi,
    (_full, space: string, p: string | undefined, bang: string | undefined) => {
      if (!priority) {
        priority = Number(p ?? bang) as Priority
      }
      return space
    }
  )

  return { content, projectName, labelNames, priority }
}

function stripSpan(text: string, index: number, length: number): string {
  return `${text.slice(0, index)} ${text.slice(index + length)}`
}

function cleanupContent(text: string): string {
  return text
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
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
      const minutes = Number(candidate.minutes.map((group) => match[group]).find(Boolean) ?? 0)
      if (candidate.meridiem !== undefined) {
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

function extractRelativeDate(
  text: string,
  now: Date
): { rest: string; match: DateMatch | null } {
  const phrasePatterns: Array<{ regex: RegExp; build: () => Date }> = [
    {
      regex: words('pr[oó]xima\\s+semana|semana\\s+que\\s+vem'),
      build: () => addDays(startOfDay(now), 7)
    },
    {
      regex: words('pr[oó]ximo\\s+m[eê]s|m[eê]s\\s+que\\s+vem'),
      build: () => {
        const date = startOfDay(now)
        date.setMonth(date.getMonth() + 1)
        return date
      }
    },
    {
      regex: words('pr[oó]ximo\\s+ano|ano\\s+que\\s+vem'),
      build: () => {
        const date = startOfDay(now)
        date.setFullYear(date.getFullYear() + 1)
        return date
      }
    },
    {
      regex: words('fim\\s+de\\s+semana|final\\s+de\\s+semana'),
      build: () => nextWeekday(now, 'SA')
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

  const regex = words('(?:em|daqui\\s+a|dentro\\s+de)\\s+(\\d{1,3})\\s+(dias?|semanas?|meses|m[eê]s|anos?)')
  const result = regex.exec(text)
  if (!result || result.index === undefined) return { rest: text, match: null }

  const amount = Number(result[1])
  const unit = normalize(result[2])
  let date = startOfDay(now)
  if (unit.startsWith('dia')) date = addDays(date, amount)
  else if (unit.startsWith('semana')) date = addDays(date, amount * 7)
  else if (unit.startsWith('mes')) {
    date = new Date(date.getFullYear(), date.getMonth() + amount, date.getDate())
  } else {
    date = new Date(date.getFullYear() + amount, date.getMonth(), date.getDate())
  }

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
    `(?:(?:no|o)\\s+)?dia\\s+(\\d{1,2})(?:\\s+de\\s+(${MONTH_NAMES})(?:\\s+de\\s+(\\d{4}))?)?`,
    'giu'
  )
  for (const result of text.matchAll(regex)) {
    if (result.index === undefined) continue
    // "dia 2 da viagem" counts the days of something, not the calendar.
    if (!result[2] && /^\s+(?:da|do|das|dos)\s/i.test(text.slice(result.index + result[0].length))) continue
    const date = dayOfMonthDate(
      Number(result[1]),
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
export function parseDue(
  text: string,
  options: { now?: Date; baseDate?: string | null } = {}
): ParsedDue {
  const now = options.now ?? new Date()
  let working = text.replace(/\s{2,}/g, ' ').trim()
  if (NO_DATE.has(normalize(working))) {
    return { dueDate: null, dueDatetime: null, dueString: null, recurrence: null, rest: '', clear: true }
  }

  const recurrence = detectRecurrence(working, now)
  let recurrenceText: string | null = null
  if (recurrence) {
    recurrenceText = recurrence.text
    working = stripSpan(working, recurrence.index, recurrence.text.length)
  }

  const extractedRelativeDateTime = extractRelativeDateTime(working, now)
  working = extractedRelativeDateTime.rest

  const extractedRelative = extractRelativeDate(working, now)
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
  const time = extractedTime.match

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
  const finalTime = time ?? (chronoTime ? { ...chronoTime, text: '', index: 0 } : null)
  if (!dueDate && finalTime) {
    dueDate = options.baseDate ?? formatDateKey(now)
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
      extractedNamed.match?.text,
      extractedRelative.match?.text,
      extractedWeekday.match?.text,
      extractedDay.match?.text,
      chronoText,
      time?.text
    ]
      .filter(Boolean)
      .join(', ') || null

  return {
    dueDate,
    dueDatetime,
    dueString,
    recurrence: recurrence?.rrule ?? null,
    rest: working.replace(/\s+/g, ' ').trim(),
    clear: false
  }
}

export function parseQuickAdd(input: string, context: QuickAddContext = {}): ParsedQuickAdd {
  const now = context.now ?? new Date()
  const projects = context.projects ?? []
  let working = input.replace(/\s{2,}/g, ' ').trim()

  const { content: withoutTokens, projectName, labelNames, priority } = splitTokens(working)
  working = withoutTokens

  const due = parseDue(working, { now, baseDate: context.baseDate })
  // "sem data" alone clears a date in the picker; in quick add it is a title.
  if (!due.clear) working = due.rest
  const project = findProject(projectName, projects)

  return {
    content: cleanupContent(working),
    dueDate: due.dueDate,
    dueDatetime: due.dueDatetime,
    dueString: due.dueString,
    recurrence: due.recurrence,
    priority,
    projectId: project.id,
    projectName: project.name,
    labelNames
  }
}
