import { addDays, formatDateKey, startOfDay } from '@shared/date'
import { isOverdue, taskDueDateKey } from '@shared/due'
import type { Translator } from '@shared/i18n'
import {
  FILTER_COLON_PREFIXES,
  FILTER_KEYWORDS,
  type FilterColonPrefix,
  type FilterKeyword
} from '@shared/i18n/keywords'
import { parseDue } from '@shared/parser'
import { isUncompletable } from '@shared/postpone'
import { projectDescendantIds } from '@shared/project-tree'
import { knownNamePrefix, normalizeText } from '@shared/text'
import type { Label, Project, Section, Task } from '@shared/types'

/**
 * Filter queries (plans E6 and E22): split on commas → tokenize → parse →
 * compile once (cached per query and per list of labels/projects/sections)
 * → run with the day keys computed once per run. Problems are codes the
 * interface translates. The syntax follows the original app; see the
 * filter catalog in docs/ESTUDO-TODOIST.md.
 */

export type FilterIssueCode =
  | 'empty'
  | 'unclosedQuote'
  | 'unclosedParen'
  | 'unexpectedToken'
  | 'incomplete'
  | 'unknownLabel'
  | 'unknownProject'
  | 'unknownSection'
  | 'unknownPrefix'
  | 'invalidDue'
  | 'invalidCreated'
  | 'invalidDate'
  | 'invalidPriority'

export interface FilterIssue {
  code: FilterIssueCode
  params?: Record<string, string | number>
}

export interface FilterContext {
  tasks: Task[]
  projects: Project[]
  labels: Label[]
  /** Sections for `/Seção` (plan E22c); absent = no section matches. */
  sections?: Section[]
  now?: Date
  /** Calendar week of "esta semana"/"this week" (default monday). */
  startOfWeek?: 'monday' | 'sunday'
}

/** One comma-separated part of a query: its own list in the view (E22j). */
export interface FilterPart {
  query: string
  tasks: Task[]
}

export interface FilterResult {
  valid: boolean
  error: FilterIssue | null
  /** The query runs, but a part of it cannot match anything (or became text). */
  warnings: FilterIssue[]
  /** Tasks matching any part, in the order received. */
  tasks: Task[]
  /** One entry per comma-separated part (a single one without commas). */
  parts: FilterPart[]
}

export class FilterParseError extends Error {
  constructor(readonly issue: FilterIssue) {
    super(issue.code)
    this.name = 'FilterParseError'
  }
}

/** Text of an issue in the interface language (catalog `filters.issues`). */
export function formatFilterIssue(issue: FilterIssue, t: Translator): string {
  return t.dynamic(`filters.issues.${issue.code}`, issue.params, issue.code)
}

// ---------------------------------------------------------------- commas --

/** Splits on commas outside quotes and not escaped with a backslash (E22j). */
function splitParts(query: string): string[] {
  const parts: string[] = []
  let current = ''
  let quote: string | null = null
  for (let index = 0; index < query.length; index += 1) {
    const char = query[index]
    if (char === '\\' && quote === null && index + 1 < query.length) {
      current += char + query[index + 1]
      index += 1
      continue
    }
    if (quote !== null) {
      if (char === quote) quote = null
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === ',') {
      parts.push(current)
      current = ''
      continue
    }
    current += char
  }
  parts.push(current)
  return parts
}

/**
 * Whether a saved query reads differently since the syntax of the original
 * app (decision 6): commas, `/`, `*`, `##` or a backslash outside quotes.
 */
export function filterUsesChangedSyntax(query: string): boolean {
  let quote: string | null = null
  for (let index = 0; index < query.length; index += 1) {
    const char = query[index]
    if (quote !== null) {
      if (char === quote) quote = null
      continue
    }
    if (char === '"' || char === "'") quote = char
    else if (char === ',' || char === '/' || char === '*' || char === '\\') return true
    else if (char === '#' && query[index + 1] === '#') return true
  }
  return false
}

/** localStorage key: the notice about the new syntax was shown (decision 6). */
export const FILTER_SYNTAX_NOTICE_KEY = 'reado.filterSyntaxNotice'

/**
 * Names of the saved filters to warn about, once per installation (decision
 * 6): the first call marks the notice as shown, with or without filters to
 * list; later calls return nothing.
 */
export function takeFilterSyntaxNotice(
  filters: ReadonlyArray<{ name: string; query: string }>,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined
): string[] {
  if (!storage || storage.getItem(FILTER_SYNTAX_NOTICE_KEY) === '1') return []
  storage.setItem(FILTER_SYNTAX_NOTICE_KEY, '1')
  return filters.filter((filter) => filterUsesChangedSyntax(filter.query)).map((filter) => filter.name)
}

// ---------------------------------------------------------------- tokens --

type DateField = 'due' | 'created' | 'deadline'
type DateOp = 'on' | 'before' | 'after'
type NameSigil = '#' | '##' | '@' | '/'

type Term =
  | { kind: 'keyword'; keyword: FilterKeyword }
  | { kind: 'priority'; priority: number }
  | { kind: 'text'; text: string }
  /** `#x`, `##x`, `@x`/`%x`, `/x` and their word forms (`projeto:`, `p:`, `label:`). */
  | { kind: 'name'; sigil: NameSigil; value: string; raw: string }
  | { kind: 'search'; value: string }
  | { kind: 'priorityValue'; value: string; raw: string }
  /** `date before: X`, `created: X`, a whole term that is a date… */
  | { kind: 'date'; field: DateField; op: DateOp; value: string; raw: string }
  /** Next N days (negative: the past N days). */
  | { kind: 'days'; days: number }
  /** `foo:bar`: not a filter, searched as text with a warning. */
  | { kind: 'unknownPrefix'; prefix: string; raw: string }

type Token =
  | { type: 'and' | 'or' | 'not' | 'lparen' | 'rparen'; value: string; position: number }
  | { type: 'term'; term: Term; value: string; position: number }

const OPERATORS: Record<string, 'and' | 'or' | 'not' | 'lparen' | 'rparen'> = {
  '&': 'and',
  '|': 'or',
  '!': 'not',
  '(': 'lparen',
  ')': 'rparen'
}
const WORD_END = /[\s&|!()]/
const OPERATOR_CHAR = /[&|!()]/
const QUOTES = new Set(['"', "'"])

const SINGLE_KEYWORDS = new Map<string, FilterKeyword>()
const PHRASES: Array<{ words: string[]; keyword: FilterKeyword }> = []
for (const [keyword, phrases] of Object.entries(FILTER_KEYWORDS) as Array<
  [FilterKeyword, readonly string[]]
>) {
  for (const phrase of phrases) {
    const words = phrase.split(' ')
    if (words.length === 1) SINGLE_KEYWORDS.set(phrase, keyword)
    else PHRASES.push({ words, keyword })
  }
}
PHRASES.sort((a, b) => b.words.length - a.words.length)
const MAX_PHRASE_WORDS = Math.max(...PHRASES.map((phrase) => phrase.words.length))

const COLON_PREFIXES = new Map<string, FilterColonPrefix>()
for (const [meaning, forms] of Object.entries(FILTER_COLON_PREFIXES) as Array<
  [FilterColonPrefix, readonly string[]]
>) {
  for (const form of forms) COLON_PREFIXES.set(form, meaning)
}
const MAX_COLON_PREFIX = Math.max(...[...COLON_PREFIXES.keys()].map((form) => form.length)) + 8

/** "next 7 days", "within -3 days", "próximos 4 dias", "dentro de 2 dias", "em 3 dias". */
const WINDOW = /^(?:next|within|pr[oó]ximos|dentro\s+de|em)\s+(-?\d{1,4})\s+(?:days?|dias?)(?=$|[\s&|!()])/i
/** "N dias" / "-N days": only as a whole term (plan E6: it would catch text). */
const WHOLE_DAYS = /^(-?\d{1,4})\s+(?:days?|dias?)$/i
/** "priority 1", "prioridade 2". */
const PRIORITY_WORDS = /^(?:priority|prioridade)\s+([1-4])(?=$|[\s&|!()])/i

/** A word up to a space or an operator; a backslash escapes the next character. */
function readWord(query: string, index: number): { text: string; end: number } {
  let end = index
  let text = ''
  while (end < query.length) {
    const char = query[end]
    if (char === '\\' && end + 1 < query.length) {
      text += query[end + 1]
      end += 2
      continue
    }
    if (WORD_END.test(char)) break
    text += char
    end += 1
  }
  return { text, end }
}

/** Up to the next operator (spaces included), unescaped; for date values. */
function readUntilOperator(query: string, index: number): { text: string; end: number } {
  let end = index
  let text = ''
  while (end < query.length) {
    const char = query[end]
    if (char === '\\' && end + 1 < query.length) {
      text += query[end + 1]
      end += 2
      continue
    }
    if (OPERATOR_CHAR.test(char) || QUOTES.has(char)) break
    text += char
    end += 1
  }
  return { text: text.trim(), end }
}

function readQuoted(query: string, index: number): { value: string; end: number } {
  const quote = query[index]
  const close = query.indexOf(quote, index + 1)
  if (close === -1) throw new FilterParseError({ code: 'unclosedQuote' })
  return { value: query.slice(index + 1, close), end: close + 1 }
}

/** A quoted value or one word, after the prefix. */
function readValue(query: string, index: number, multiWord: boolean): { value: string; end: number } {
  if (QUOTES.has(query[index])) return readQuoted(query, index)
  const read = multiWord ? readUntilOperator(query, index) : readWord(query, index)
  return { value: read.text, end: read.end }
}

/** A multi-word keyword starting at `index` ("sem data", "next 7 days"). */
function matchPhrase(query: string, index: number): { keyword: FilterKeyword; end: number } | null {
  const words: Array<{ text: string; end: number }> = []
  let cursor = index
  while (words.length < MAX_PHRASE_WORDS && cursor < query.length) {
    if (OPERATORS[query[cursor]] || QUOTES.has(query[cursor])) break
    const word = readWord(query, cursor)
    if (!word.text) break
    words.push({ text: normalizeText(word.text), end: word.end })
    cursor = word.end
    while (cursor < query.length && /\s/.test(query[cursor])) cursor += 1
  }
  for (const phrase of PHRASES) {
    if (phrase.words.length > words.length) continue
    if (phrase.words.every((word, position) => words[position].text === word)) {
      return { keyword: phrase.keyword, end: words[phrase.words.length - 1].end }
    }
  }
  return null
}

/** `date before:`, `projeto:`, `q:`… at `index`: what it means and where the value starts. */
function matchColonPrefix(
  query: string,
  index: number
): { meaning: FilterColonPrefix | null; prefix: string; valueStart: number } | null {
  const slice = query.slice(index, index + MAX_COLON_PREFIX)
  const colon = slice.indexOf(':')
  if (colon <= 0) return null
  const head = slice.slice(0, colon)
  if (/[&|!()"']/.test(head)) return null
  let valueStart = index + colon + 1
  while (valueStart < query.length && /\s/.test(query[valueStart])) valueStart += 1
  const normalized = normalizeText(head).replace(/\s+/g, ' ').trim()
  const meaning = COLON_PREFIXES.get(normalized)
  if (meaning) return { meaning, prefix: head, valueStart }
  // "foo:bar" (one word, value attached) is an unknown prefix.
  if (/^[a-z]+$/i.test(head) && valueStart === index + colon + 1 && valueStart < query.length) {
    return { meaning: null, prefix: `${head.toLowerCase()}:`, valueStart }
  }
  return null
}

/** Match only prefixes the filter parser understands. URLs and times stay plain text. */
export function startsWithFilterPrefix(text: string): boolean {
  const prefix = matchColonPrefix(text, 0)
  return Boolean(prefix?.meaning && prefix.valueStart < text.length)
}

const DATE_PREFIXES: Partial<Record<FilterColonPrefix, { field: DateField; op: DateOp }>> = {
  dueOn: { field: 'due', op: 'on' },
  dueBefore: { field: 'due', op: 'before' },
  dueAfter: { field: 'due', op: 'after' },
  createdOn: { field: 'created', op: 'on' },
  createdBefore: { field: 'created', op: 'before' },
  createdAfter: { field: 'created', op: 'after' },
  deadlineOn: { field: 'deadline', op: 'on' },
  deadlineBefore: { field: 'deadline', op: 'before' },
  deadlineAfter: { field: 'deadline', op: 'after' }
}

function colonTerm(meaning: FilterColonPrefix, value: string, raw: string): Term {
  const date = DATE_PREFIXES[meaning]
  if (date) return { kind: 'date', ...date, value, raw }
  switch (meaning) {
    case 'search':
      return { kind: 'search', value }
    case 'project':
      return { kind: 'name', sigil: '#', value, raw }
    case 'projectTree':
      return { kind: 'name', sigil: '##', value, raw }
    case 'label':
      return { kind: 'name', sigil: '@', value, raw }
    default:
      return { kind: 'priorityValue', value, raw }
  }
}

/** Whether `text`, as a whole, is a date the quick add understands ("segunda", "3 maio"). */
function isWholeDate(text: string, now: Date): boolean {
  if (!text || SINGLE_KEYWORDS.has(normalizeText(text))) return false
  const parsed = parseDue(text, { now })
  return parsed.dueDate !== null && parsed.rest.trim() === '' && parsed.recurrence === null && !parsed.clear
}

function classifyWord(text: string): Term {
  const normalized = normalizeText(text)
  const keyword = SINGLE_KEYWORDS.get(normalized)
  if (keyword) return { kind: 'keyword', keyword }
  if (/^p[1-4]$/.test(normalized)) return { kind: 'priority', priority: Number(normalized[1]) }
  return { kind: 'text', text }
}

function readName(query: string, start: number, sigil: NameSigil, context?: CompileContext): { value: string; end: number } {
  if (context && !QUOTES.has(query[start])) {
    const names = sigil === '@' ? context.labels : sigil === '/' ? context.sections ?? [] : context.projects
    const raw = query.slice(start).split(/[&|!()\\"]/u, 1)[0]
    const known = knownNamePrefix(raw, names)
    if (known) return { value: known.replace(/\s+/gu, ' '), end: start + known.length }
  }
  return readValue(query, start, false)
}

function tokenize(query: string, now: Date, context?: CompileContext): Token[] {
  const tokens: Token[] = []
  let index = 0
  const push = (term: Term, end: number): void => {
    tokens.push({ type: 'term', term, value: query.slice(index, end), position: index })
    index = end
  }
  while (index < query.length) {
    const char = query[index]
    if (/\s/.test(char)) {
      index += 1
      continue
    }
    const operator = OPERATORS[char]
    if (operator) {
      tokens.push({ type: operator, value: char, position: index })
      index += 1
      continue
    }
    if (QUOTES.has(char)) {
      // Quoted text is always searched as text, keywords included.
      const quoted = readQuoted(query, index)
      push({ kind: 'text', text: quoted.value }, quoted.end)
      continue
    }
    const rest = query.slice(index)
    // "{X}": the deadline on day X (plan E42d), as in the original.
    const braces = /^\{([^{}]+)\}/.exec(rest)
    if (braces) {
      push({ kind: 'date', field: 'deadline', op: 'on', value: braces[1].trim(), raw: braces[0] }, index + braces[0].length)
      continue
    }
    const window = WINDOW.exec(rest)
    if (window) {
      push({ kind: 'days', days: Number(window[1]) }, index + window[0].length)
      continue
    }
    const priorityWords = PRIORITY_WORDS.exec(rest)
    if (priorityWords) {
      push({ kind: 'priority', priority: Number(priorityWords[1]) }, index + priorityWords[0].length)
      continue
    }
    const phrase = matchPhrase(query, index)
    if (phrase) {
      push({ kind: 'keyword', keyword: phrase.keyword }, phrase.end)
      continue
    }
    const colon = matchColonPrefix(query, index)
    if (colon) {
      if (colon.meaning === null) {
        const word = readWord(query, index)
        push({ kind: 'unknownPrefix', prefix: colon.prefix, raw: word.text }, word.end)
        continue
      }
      const multiWord = DATE_PREFIXES[colon.meaning] !== undefined
      const name = colon.meaning === 'label' ? '@' : colon.meaning === 'project' || colon.meaning === 'projectTree' ? '#' : null
      const value = name ? readName(query, colon.valueStart, name, context) : readValue(query, colon.valueStart, multiWord)
      if (value.value) {
        push(colonTerm(colon.meaning, value.value, query.slice(index, value.end)), value.end)
        continue
      }
    }
    const sigil: NameSigil | null = rest.startsWith('##')
      ? '##'
      : char === '#' || char === '@' || char === '/'
        ? char
        : char === '%'
          ? '@'
          : char === '№' ? '#' : null
    if (sigil) {
      const start = index + (rest.startsWith('##') ? 2 : 1)
      const value = readName(query, start, sigil, context)
      if (value.value) {
        push({ kind: 'name', sigil, value: value.value, raw: query.slice(index, value.end) }, value.end)
        continue
      }
    }
    // A whole term (up to the next operator) that is "N days" or a date.
    const whole = readUntilOperator(query, index)
    const days = WHOLE_DAYS.exec(whole.text)
    if (days) {
      push({ kind: 'days', days: Number(days[1]) }, whole.end)
      continue
    }
    if (isWholeDate(whole.text, now)) {
      push({ kind: 'date', field: 'due', op: 'on', value: whole.text, raw: whole.text }, whole.end)
      continue
    }
    const word = readWord(query, index)
    push(classifyWord(word.text || char), Math.max(word.end, index + 1))
  }
  return tokens
}

// ---------------------------------------------------------------- parser --

type FilterNode =
  | { type: 'and'; left: FilterNode; right: FilterNode }
  | { type: 'or'; left: FilterNode; right: FilterNode }
  | { type: 'not'; child: FilterNode }
  | { type: 'term'; term: Term }

class FilterParser {
  private index = 0

  constructor(private readonly tokens: Token[]) {}

  parse(): FilterNode {
    if (this.tokens.length === 0) throw new FilterParseError({ code: 'empty' })
    const node = this.parseOr()
    const extra = this.tokens[this.index]
    if (extra) {
      throw new FilterParseError({
        code: 'unexpectedToken',
        params: { token: extra.value, position: extra.position + 1 }
      })
    }
    return node
  }

  private peek(): Token | undefined {
    return this.tokens[this.index]
  }

  private next(): Token {
    const token = this.tokens[this.index]
    if (!token) throw new FilterParseError({ code: 'incomplete' })
    this.index += 1
    return token
  }

  private parseOr(): FilterNode {
    let node = this.parseAnd()
    while (this.peek()?.type === 'or') {
      this.next()
      node = { type: 'or', left: node, right: this.parseAnd() }
    }
    return node
  }

  private parseAnd(): FilterNode {
    let node = this.parseUnary()
    for (;;) {
      const token = this.peek()
      if (!token || token.type === 'rparen' || token.type === 'or') break
      // "today @trabalho" is an implicit "today & @trabalho".
      if (token.type === 'and') this.next()
      node = { type: 'and', left: node, right: this.parseUnary() }
    }
    return node
  }

  private parseUnary(): FilterNode {
    const token = this.next()
    if (token.type === 'not') return { type: 'not', child: this.parseUnary() }
    if (token.type === 'lparen') {
      const node = this.parseOr()
      if (this.peek()?.type !== 'rparen') throw new FilterParseError({ code: 'unclosedParen' })
      this.next()
      return node
    }
    if (token.type === 'term') return { type: 'term', term: token.term }
    throw new FilterParseError({
      code: 'unexpectedToken',
      params: { token: token.value, position: token.position + 1 }
    })
  }
}

/** The parsed parts of a query (one per comma). */
function parseQuery(query: string, now = new Date(), context?: CompileContext): Array<{ query: string; root: FilterNode }> {
  return splitParts(query).map((part) => ({
    query: part.trim(),
    root: new FilterParser(tokenize(part, now, context)).parse()
  }))
}

// --------------------------------------------------------------- compile --

type Range = readonly [string, string]

/** Day keys of one run: computed once, not per task. */
interface FilterEnv {
  now: Date
  today: string
  tomorrow: string
  yesterday: string
  ranges: Record<
    | 'next7Days'
    | 'thisWeek'
    | 'nextWeek'
    | 'lastWeek'
    | 'thisMonth'
    | 'nextMonth'
    | 'lastMonth'
    | 'thisQuarter'
    | 'nextQuarter'
    | 'lastQuarter'
    | 'thisYear'
    | 'nextYear'
    | 'lastYear',
    Range
  >
}

type Matcher = (task: Task, env: FilterEnv) => boolean

function monthRange(year: number, month: number, months: number): Range {
  return [formatDateKey(new Date(year, month, 1)), formatDateKey(new Date(year, month + months, 0))]
}

function buildEnv(now: Date, startOfWeek: FilterContext['startOfWeek']): FilterEnv {
  const today = startOfDay(now)
  const weekStartsOn = startOfWeek === 'sunday' ? 0 : 1
  const weekStart = addDays(today, -((today.getDay() - weekStartsOn + 7) % 7))
  const week = (offset: number): Range => [
    formatDateKey(addDays(weekStart, offset * 7)),
    formatDateKey(addDays(weekStart, offset * 7 + 6))
  ]
  const year = today.getFullYear()
  const month = today.getMonth()
  const quarter = month - (month % 3)
  return {
    now,
    today: formatDateKey(today),
    tomorrow: formatDateKey(addDays(today, 1)),
    yesterday: formatDateKey(addDays(today, -1)),
    ranges: {
      next7Days: [formatDateKey(today), formatDateKey(addDays(today, 6))],
      thisWeek: week(0),
      nextWeek: week(1),
      lastWeek: week(-1),
      thisMonth: monthRange(year, month, 1),
      nextMonth: monthRange(year, month + 1, 1),
      lastMonth: monthRange(year, month - 1, 1),
      thisQuarter: monthRange(year, quarter, 3),
      nextQuarter: monthRange(year, quarter + 3, 3),
      lastQuarter: monthRange(year, quarter - 3, 3),
      thisYear: monthRange(year, 0, 12),
      nextYear: monthRange(year + 1, 0, 12),
      lastYear: monthRange(year - 1, 0, 12)
    }
  }
}

function dueIn(range: keyof FilterEnv['ranges']): Matcher {
  return (task, env) => {
    const due = taskDueDateKey(task)
    const [from, to] = env.ranges[range]
    return due !== null && due >= from && due <= to
  }
}

const KEYWORD_MATCHERS: Record<FilterKeyword, Matcher> = {
  all: () => true,
  today: (task, env) => taskDueDateKey(task) === env.today,
  tomorrow: (task, env) => taskDueDateKey(task) === env.tomorrow,
  yesterday: (task, env) => taskDueDateKey(task) === env.yesterday,
  overdue: (task, env) => isOverdue(task, env.now),
  noDate: (task) => taskDueDateKey(task) === null,
  noDeadline: (task) => !task.deadline,
  noTime: (task) => taskDueDateKey(task) !== null && task.dueDatetime === null,
  noLabels: (task) => task.labelIds.length === 0,
  noPriority: (task) => task.priority === 4,
  next7Days: dueIn('next7Days'),
  thisWeek: dueIn('thisWeek'),
  nextWeek: dueIn('nextWeek'),
  lastWeek: dueIn('lastWeek'),
  thisMonth: dueIn('thisMonth'),
  nextMonth: dueIn('nextMonth'),
  lastMonth: dueIn('lastMonth'),
  thisQuarter: dueIn('thisQuarter'),
  nextQuarter: dueIn('nextQuarter'),
  lastQuarter: dueIn('lastQuarter'),
  thisYear: dueIn('thisYear'),
  nextYear: dueIn('nextYear'),
  lastYear: dueIn('lastYear'),
  completed: (task) => task.isCompleted,
  recurring: (task) => task.isRecurring,
  subtask: (task) => task.parentId !== null,
  uncompletable: (task) => isUncompletable(task.content)
}

const INBOX_NAMES = new Set(['inbox', 'entrada', 'caixa de entrada', 'caixa-de-entrada', 'caixa_de_entrada'])
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/
const NEVER: Matcher = () => false

/** Content and description, normalized once per task object. */
const searchTexts = new WeakMap<Task, string>()
function searchText(task: Task): string {
  let text = searchTexts.get(task)
  if (text === undefined) {
    text = `${normalizeText(task.content)}\n${normalizeText(task.description)}`
    searchTexts.set(task, text)
  }
  return text
}

function textMatcher(raw: string): Matcher {
  const term = normalizeText(raw)
  if (!term) return () => true
  return (task) => searchText(task).includes(term)
}

/** Next N days from today; negative: the N days before today (E22h). */
function daysMatcher(days: number): Matcher {
  return (task, env) => {
    const due = taskDueDateKey(task)
    if (due === null) return false
    const today = new Date(`${env.today}T00:00:00`)
    const [from, to] =
      days >= 0
        ? [env.today, formatDateKey(addDays(today, Math.max(days, 1) - 1))]
        : [formatDateKey(addDays(today, days)), formatDateKey(addDays(today, -1))]
    return due >= from && due <= to
  }
}

interface ParsedDate {
  key: string
  /** Epoch ms when the value has a time. */
  instant: number | null
}

/**
 * A natural-language date ("segunda", "3 maio", "hoje às 14h", "-365 days"),
 * parsed again only when the day changes: the compiled query is cached.
 */
function dateResolver(value: string): (env: FilterEnv) => ParsedDate | null {
  let day = ''
  let result: ParsedDate | null = null
  return (env) => {
    if (day !== env.today) {
      day = env.today
      result = resolveDate(value, env.now)
    }
    return result
  }
}

/** "-365 dias", "+3 days": relative days, in both languages (the quick add parser reads only English). */
const RELATIVE_DAYS = /^([+-]?\d{1,5})\s*(?:days?|dias?)$/

function resolveDate(value: string, now: Date): ParsedDate | null {
  const normalized = normalizeText(value)
  if (DATE_KEY.test(normalized)) return { key: normalized, instant: null }
  const relative = RELATIVE_DAYS.exec(normalized)
  if (relative) return { key: formatDateKey(addDays(startOfDay(now), Number(relative[1]))), instant: null }
  const parsed = parseDue(value, { now })
  if (parsed.dueDate === null || parsed.rest.trim() !== '' || parsed.recurrence !== null) return null
  return {
    key: parsed.dueDate,
    instant: parsed.dueDatetime ? new Date(parsed.dueDatetime).getTime() : null
  }
}

function dueInstant(task: Task): number | null {
  if (task.dueDatetime) return new Date(task.dueDatetime).getTime()
  const key = taskDueDateKey(task)
  return key ? new Date(`${key}T00:00:00`).getTime() : null
}

function createdInstant(task: Task): number {
  return new Date(task.createdAt).getTime()
}

function createdKey(task: Task): string {
  return formatDateKey(new Date(task.createdAt))
}

function compareDate(op: DateOp, key: string | null, instant: number | null, target: ParsedDate): boolean {
  if (key === null) return false
  if (op === 'on') return key === target.key
  if (target.instant !== null && instant !== null) {
    return op === 'before' ? instant < target.instant : instant > target.instant
  }
  return op === 'before' ? key < target.key : key > target.key
}

/** The legacy forms of `due:` (none, week, today…), kept as they were (E6). */
function legacyDueMatcher(value: string): Matcher | null {
  if (value === 'none') return KEYWORD_MATCHERS.noDate
  if (value === 'week') return KEYWORD_MATCHERS.next7Days
  const keyword = SINGLE_KEYWORDS.get(value)
  if (keyword && ['today', 'tomorrow', 'yesterday', 'overdue', 'noDate'].includes(keyword)) {
    return KEYWORD_MATCHERS[keyword]
  }
  return null
}

interface Compiler {
  labels: Array<[string, string]>
  projects: Project[]
  projectNames: Array<[string, string]>
  sections: Array<[string, string]>
  warnings: FilterIssue[]
  now: Date
}

function warn(compiler: Compiler, issue: FilterIssue): void {
  const key = JSON.stringify(issue)
  if (!compiler.warnings.some((item) => JSON.stringify(item) === key)) compiler.warnings.push(issue)
}

/** Ids whose normalized name is `value`; `*` is a wildcard (E22e). */
function idsByName(entries: Array<[string, string]>, value: string): string[] {
  const normalized = normalizeText(value)
  if (!normalized.includes('*')) {
    return entries.filter(([name]) => name === normalized).map(([, id]) => id)
  }
  const pattern = new RegExp(
    `^${normalized.split('*').map((piece) => piece.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`
  )
  return entries.filter(([name]) => pattern.test(name)).map(([, id]) => id)
}

function nameMatcher(term: Extract<Term, { kind: 'name' }>, compiler: Compiler): Matcher {
  const value = normalizeText(term.value)
  if (term.sigil === '@') {
    const ids = new Set(idsByName(compiler.labels, term.value))
    if (ids.size > 0) return (task) => task.labelIds.some((id) => ids.has(id))
    warn(compiler, { code: 'unknownLabel', params: { name: term.value } })
    return NEVER
  }
  if (term.sigil === '/') {
    const ids = new Set(idsByName(compiler.sections, term.value))
    if (ids.size > 0) return (task) => task.sectionId !== null && ids.has(task.sectionId)
    warn(compiler, { code: 'unknownSection', params: { name: term.value } })
    return NEVER
  }
  if (INBOX_NAMES.has(value)) return (task) => task.projectId === null
  const ids = new Set(idsByName(compiler.projectNames, term.value))
  if (term.sigil === '##') {
    for (const id of [...ids]) for (const child of projectDescendantIds(compiler.projects, id)) ids.add(child)
  }
  if (ids.size > 0) return (task) => task.projectId !== null && ids.has(task.projectId)
  warn(compiler, { code: 'unknownProject', params: { name: term.value } })
  return NEVER
}

function dateMatcher(term: Extract<Term, { kind: 'date' }>, compiler: Compiler): Matcher {
  if (term.field === 'due' && term.op === 'on') {
    const legacy = legacyDueMatcher(normalizeText(term.value))
    if (legacy) return legacy
  }
  if (resolveDate(term.value, compiler.now) === null) {
    const code =
      term.field === 'created' ? 'invalidCreated' : term.field === 'due' && term.op === 'on' ? 'invalidDue' : 'invalidDate'
    warn(compiler, { code, params: { value: term.value } })
    return NEVER
  }
  const resolve = dateResolver(term.value)
  if (term.field === 'deadline') {
    // A deadline is a day: compared by day only.
    return (task, env) => {
      const target = resolve(env)
      return target !== null && compareDate(term.op, task.deadline ?? null, null, { ...target, instant: null })
    }
  }
  if (term.field === 'due') {
    return (task, env) => {
      const target = resolve(env)
      return target !== null && compareDate(term.op, taskDueDateKey(task), dueInstant(task), target)
    }
  }
  return (task, env) => {
    const target = resolve(env)
    return target !== null && compareDate(term.op, createdKey(task), createdInstant(task), target)
  }
}

function compileTerm(term: Term, compiler: Compiler): Matcher {
  switch (term.kind) {
    case 'keyword':
      return KEYWORD_MATCHERS[term.keyword]
    case 'priority':
      return (task) => task.priority === term.priority
    case 'text':
      return textMatcher(term.text)
    case 'search':
      return textMatcher(term.value)
    case 'days':
      return daysMatcher(term.days)
    case 'name':
      return nameMatcher(term, compiler)
    case 'date':
      return dateMatcher(term, compiler)
    case 'priorityValue': {
      const value = /^p?([1-4])$/i.exec(term.value.trim())
      if (value) return (task) => task.priority === Number(value[1])
      warn(compiler, { code: 'invalidPriority', params: { value: term.value } })
      return NEVER
    }
    case 'unknownPrefix':
      // "foo:bar" is not a filter: search it as text, as before, and say so.
      warn(compiler, { code: 'unknownPrefix', params: { prefix: term.prefix } })
      return textMatcher(term.raw)
  }
}

function compileNode(node: FilterNode, compiler: Compiler): Matcher {
  if (node.type === 'term') return compileTerm(node.term, compiler)
  if (node.type === 'not') {
    const child = compileNode(node.child, compiler)
    return (task, env) => !child(task, env)
  }
  const left = compileNode(node.left, compiler)
  const right = compileNode(node.right, compiler)
  return node.type === 'and'
    ? (task, env) => left(task, env) && right(task, env)
    : (task, env) => left(task, env) || right(task, env)
}

export interface CompiledFilter {
  parts: Array<{ query: string; match: Matcher }>
  warnings: FilterIssue[]
}

type CompileContext = Pick<FilterContext, 'labels' | 'projects' | 'sections'>

function compile(query: string, context: CompileContext): CompiledFilter {
  const now = new Date()
  const compiler: Compiler = {
    labels: context.labels.map((label) => [normalizeText(label.name), label.id]),
    projects: context.projects,
    projectNames: context.projects.map((project) => [normalizeText(project.name), project.id]),
    sections: (context.sections ?? []).map((section) => [normalizeText(section.name), section.id]),
    warnings: [],
    now
  }
  const parts = parseQuery(query, now, context).map((part) => ({
    query: part.query,
    match: compileNode(part.root, compiler)
  }))
  return { parts, warnings: compiler.warnings }
}

// ----------------------------------------------------------------- cache --

interface CacheEntry {
  labels: Label[]
  projects: Project[]
  sections: Section[] | undefined
  result: CompiledFilter | FilterIssue
}

const CACHE_LIMIT = 64
const cache = new Map<string, CacheEntry>()

/**
 * The compiled query, reused while the store keeps the same lists of labels,
 * projects and sections (a change replaces the arrays and invalidates it,
 * plan E6g).
 */
export function compileFilter(query: string, context: CompileContext): CompiledFilter | FilterIssue {
  const hit = cache.get(query)
  if (
    hit &&
    hit.labels === context.labels &&
    hit.projects === context.projects &&
    hit.sections === context.sections
  ) {
    return hit.result
  }
  let result: CompiledFilter | FilterIssue
  try {
    result = compile(query, context)
  } catch (error) {
    if (!(error instanceof FilterParseError)) throw error
    result = error.issue
  }
  cache.delete(query)
  cache.set(query, { labels: context.labels, projects: context.projects, sections: context.sections, result })
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value as string)
  return result
}

function isCompiled(value: CompiledFilter | FilterIssue): value is CompiledFilter {
  return 'parts' in value
}

// ------------------------------------------------------------------- run --

export function runFilter(query: string, context: FilterContext): FilterResult {
  const compiled = compileFilter(query, context)
  if (!isCompiled(compiled)) return { valid: false, error: compiled, warnings: [], tasks: [], parts: [] }
  const env = buildEnv(context.now ?? new Date(), context.startOfWeek)
  const parts = compiled.parts.map((part) => ({
    query: part.query,
    tasks: context.tasks.filter((task) => part.match(task, env))
  }))
  const tasks =
    parts.length === 1
      ? parts[0].tasks
      : context.tasks.filter((task) => compiled.parts.some((part) => part.match(task, env)))
  return { valid: true, error: null, warnings: compiled.warnings, tasks, parts }
}

/** Syntax only (labels, projects and sections are not checked). */
export function validateFilter(query: string): { valid: boolean; error: FilterIssue | null } {
  try {
    parseQuery(query)
    return { valid: true, error: null }
  } catch (error) {
    if (error instanceof FilterParseError) return { valid: false, error: error.issue }
    throw error
  }
}

/** What a task created in a filter view gets so it shows there (E32.5). */
export interface FilterDefaults {
  projectId?: string | null
  labelIds?: string[]
  dueDate?: string
  priority?: 1 | 2 | 3 | 4
}

/**
 * Defaults from the positive terms joined by AND (#project, @label,
 * today/tomorrow, p1–p4) of the first comma-separated part. OR and NOT have
 * no single answer and are skipped.
 */
export function filterDefaults(
  query: string,
  context: CompileContext,
  now = new Date()
): FilterDefaults {
  let root: FilterNode
  try {
    root = parseQuery(query, now, context)[0].root
  } catch {
    return {}
  }
  const terms: Term[] = []
  const collect = (node: FilterNode): void => {
    if (node.type === 'and') {
      collect(node.left)
      collect(node.right)
    } else if (node.type === 'term') {
      terms.push(node.term)
    }
  }
  collect(root)

  const env = buildEnv(now, 'monday')
  const defaults: FilterDefaults = {}
  for (const term of terms) {
    if (term.kind === 'keyword') {
      if (term.keyword === 'today') defaults.dueDate = env.today
      if (term.keyword === 'tomorrow') defaults.dueDate = env.tomorrow
    } else if (term.kind === 'priority') {
      defaults.priority = term.priority as 1 | 2 | 3 | 4
    } else if (term.kind === 'name' && !term.value.includes('*')) {
      const name = normalizeText(term.value)
      if (term.sigil === '@') {
        const label = context.labels.find((item) => normalizeText(item.name) === name)
        if (label) defaults.labelIds = [...(defaults.labelIds ?? []), label.id]
      } else if (term.sigil === '#' || term.sigil === '##') {
        if (INBOX_NAMES.has(name)) defaults.projectId = null
        const project = context.projects.find((item) => normalizeText(item.name) === name)
        if (project) defaults.projectId = project.id
      }
    }
  }
  return defaults
}
