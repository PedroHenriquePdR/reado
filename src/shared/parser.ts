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
      regex:
        /\b(?:todo|todos|todas)\s+(?:os\s+)?(?:mês|mes)\s+(?:no\s+)?dia\s+(\d{1,2})\b/i,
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
      regex:
        /\b(?:toda|todos|todas)\s+(?:as\s+)?(segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo)(?:-feira)?\b/i,
      build: (match) => {
        const code = WEEKDAY_CODES[normalize(match[1])]
        return {
          rrule: `FREQ=WEEKLY;BYDAY=${code}`,
          dueDate: nextWeekday(now, code)
        }
      }
    },
    {
      regex:
        /\bevery\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i,
      build: (match) => {
        const code = WEEKDAY_CODES[normalize(match[1])]
        return {
          rrule: `FREQ=WEEKLY;BYDAY=${code}`,
          dueDate: nextWeekday(now, code)
        }
      }
    },
    {
      regex:
        /\b(?:a\s+cada|de)\s+(\d{1,3})\s+(dias?|semanas?|meses?|anos?)\b/i,
      build: (match) => {
        const interval = Math.max(1, Number(match[1]))
        const unit = normalize(match[2])
        const freq = unit.startsWith('dia')
          ? 'DAILY'
          : unit.startsWith('semana')
            ? 'WEEKLY'
            : unit.startsWith('mes')
              ? 'MONTHLY'
              : 'YEARLY'
        return {
          rrule: `FREQ=${freq};INTERVAL=${interval}`,
          dueDate: startOfDay(now)
        }
      }
    },
    {
      regex:
        /\b(?:todos?\s+(?:os\s+)?dias?\s+(?:[uú]til|[uú]teis)|dias?\s+(?:[uú]til|[uú]teis))\b/i,
      build: () => ({
        rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
        dueDate: nextBusinessDay(now)
      })
    },
    {
      regex: /\b(?:todos\s+os\s+dias|todo\s+dia|diariamente|every\s+day|daily)\b/i,
      build: () => ({ rrule: 'FREQ=DAILY', dueDate: startOfDay(now) })
    },
    {
      regex: /\b(?:toda\s+semana|semanalmente|every\s+week|weekly)\b/i,
      build: () => ({ rrule: 'FREQ=WEEKLY', dueDate: startOfDay(now) })
    },
    {
      regex: /\b(?:todo\s+mês|todo\s+mes|mensalmente|every\s+month|monthly)\b/i,
      build: () => ({ rrule: 'FREQ=MONTHLY', dueDate: startOfDay(now) })
    },
    {
      regex: /\b(?:todo\s+ano|anualmente|every\s+year|yearly|annually)\b/i,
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

  content = content.replace(/(^|\s)#([\p{L}\p{N}_-]+)/gu, (_full, space: string, name: string) => {
    if (!projectName) projectName = name
    return space
  })

  content = content.replace(/(^|\s)@([\p{L}\p{N}_-]+)/gu, (_full, space: string, name: string) => {
    if (!labelNames.some((label) => normalize(label) === normalize(name))) {
      labelNames.push(name)
    }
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

function extractTime(text: string): { rest: string; match: TimeMatch | null } {
  const patterns: Array<{ regex: RegExp; meridiem?: boolean }> = [
    { regex: /(?:^|\s)(?:às|as)\s*(\d{1,2})(?::(\d{2}))?\s*(?:h|hs|horas?)?\b/i },
    { regex: /\b(\d{1,2})(?::(\d{2}))?\s*(?:h|hs)\b/i },
    { regex: /\b(\d{1,2}):(\d{2})\b/ },
    { regex: /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i, meridiem: true }
  ]

  for (const pattern of patterns) {
    const result = pattern.regex.exec(text)
    if (!result || result.index === undefined) continue

    let hours = Number(result[1])
    const minutes = Number(result[2] ?? 0)
    if (pattern.meridiem) {
      const suffix = (result[3] ?? '').toLowerCase()
      if (suffix === 'pm' && hours < 12) hours += 12
      if (suffix === 'am' && hours === 12) hours = 0
    }

    if (!Number.isFinite(hours) || hours > 23 || minutes > 59) continue
    return {
      rest: stripSpan(text, result.index, result[0].length),
      match: {
        hours,
        minutes,
        text: result[0].trim(),
        index: result.index
      }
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
      regex: /\b(?:em|daqui\s+a|dentro\s+de)\s+(\d{1,3})\s+(minutos?|mins?|horas?)\b/i,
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
      regex: /\b(?:em|daqui\s+a)\s+meia\s+hora\b/i,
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
      regex: /\b(?:pr[oó]xima\s+semana|semana\s+que\s+vem)\b/i,
      build: () => addDays(startOfDay(now), 7)
    },
    {
      regex: /\b(?:pr[oó]ximo\s+m[eê]s|m[eê]s\s+que\s+vem)\b/i,
      build: () => {
        const date = startOfDay(now)
        date.setMonth(date.getMonth() + 1)
        return date
      }
    },
    {
      regex: /\b(?:pr[oó]ximo\s+ano|ano\s+que\s+vem)\b/i,
      build: () => {
        const date = startOfDay(now)
        date.setFullYear(date.getFullYear() + 1)
        return date
      }
    },
    {
      regex: /\b(?:fim\s+de\s+semana|final\s+de\s+semana)\b/i,
      build: () => nextWeekday(now, 'SA')
    }
  ]

  for (const pattern of phrasePatterns) {
    const result = pattern.regex.exec(text)
    if (!result || result.index === undefined) continue
    return {
      rest: stripSpan(text, result.index, result[0].length),
      match: {
        dateKey: formatDateKey(pattern.build()),
        text: result[0].trim(),
        index: result.index
      }
    }
  }

  const regex = /\b(?:em|daqui\s+a|dentro\s+de)\s+(\d{1,3})\s+(dias?|semanas?|meses?|anos?)\b/i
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
    rest: stripSpan(text, result.index, result[0].length),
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
  const regex = /\b(depois\s+de\s+amanhã|depois\s+de\s+amanha|antes\s+de\s+ontem|hoje|amanhã|amanha|ontem)\b/i
  const result = regex.exec(text)
  if (!result || result.index === undefined) return { rest: text, match: null }

  const value = normalize(result[1])
  let date = startOfDay(now)
  if (value === 'amanha') date = addDays(date, 1)
  else if (value === 'ontem') date = addDays(date, -1)
  else if (value.startsWith('depois')) date = addDays(date, 2)
  else if (value.startsWith('antes')) date = addDays(date, -2)

  return {
    rest: stripSpan(text, result.index, result[0].length),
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
  const regex =
    /\b(?:(próxima|proxima|nesta|na)\s+)?(segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo)(?:-feira)?(?:\s+que\s+vem)?\b/i
  const result = regex.exec(text)
  if (!result || result.index === undefined) return { rest: text, match: null }

  const qualifier = normalize(result[1] ?? '')
  const forceNext = qualifier === 'proxima' || result[0].toLowerCase().includes('que vem')
  const code = WEEKDAY_CODES[normalize(result[2])]
  const date = nextWeekday(now, code, forceNext)

  return {
    rest: stripSpan(text, result.index, result[0].length),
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

  const extractedTime = extractTime(working)
  working = extractedTime.rest
  const time = extractedTime.match

  const extractedRelative = extractRelativeDate(working, now)
  working = extractedRelative.rest

  const extractedNamed = extractNamedDate(working, now)
  working = extractedNamed.rest

  const extractedWeekday = extractWeekday(working, now)
  working = extractedWeekday.rest

  let chronoDate: Date | null = null
  let chronoText: string | null = null
  let chronoExplicitDay = false

  const ptResults = chrono.pt.casual.parse(working, now, { forwardDate: true })
  const enResults = chrono.en.casual.parse(working, now, { forwardDate: true })
  const chronoResult = ptResults[0] ?? enResults[0]
  if (chronoResult) {
    chronoDate = chronoResult.start.date()
    chronoText = chronoResult.text
    chronoExplicitDay = chronoResult.start.isCertain('day')
    working = stripSpan(working, chronoResult.index, chronoResult.text.length)
  }

  let dueDate =
    recurrence?.dueDate ??
    (extractedRelativeDateTime.match
      ? formatDateKey(extractedRelativeDateTime.match.date)
      : null) ??
    extractedNamed.match?.dateKey ??
    extractedRelative.match?.dateKey ??
    extractedWeekday.match?.dateKey ??
    null

  if (chronoDate && !extractedRelativeDateTime.match) {
    if (!dueDate || chronoExplicitDay) {
      dueDate = formatDateKey(chronoDate)
    }
  }

  if (!dueDate && time) {
    dueDate = options.baseDate ?? formatDateKey(now)
  }

  let dueDatetime: string | null = extractedRelativeDateTime.match
    ? extractedRelativeDateTime.match.date.toISOString()
    : null
  if (dueDate && time) {
    const date = parseDateKey(dueDate)
    date.setHours(time.hours, time.minutes, 0, 0)
    dueDatetime = date.toISOString()
  }

  const dueString =
    [
      recurrenceText,
      extractedRelativeDateTime.match?.text,
      extractedNamed.match?.text,
      extractedRelative.match?.text,
      extractedWeekday.match?.text,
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
