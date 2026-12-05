import { addDays, formatDateKey, startOfDay } from '@shared/date'
import { isOverdue, taskDueDateKey } from '@shared/due'
import type { Translator } from '@shared/i18n'
import { FILTER_KEYWORDS, type FilterKeyword } from '@shared/i18n/keywords'
import { normalizeText } from '@shared/text'
import type { Label, Project, Task } from '@shared/types'

/**
 * Filter queries (plan E6): tokenize → parse → compile once (cached per
 * query and per list of labels/projects) → run with the day keys computed
 * once per run. Problems are codes the interface translates.
 */

export type FilterIssueCode =
  | 'empty'
  | 'unclosedQuote'
  | 'unclosedParen'
  | 'unexpectedToken'
  | 'incomplete'
  | 'unknownLabel'
  | 'unknownProject'
  | 'unknownPrefix'
  | 'invalidDue'
  | 'invalidCreated'

export interface FilterIssue {
  code: FilterIssueCode
  params?: Record<string, string | number>
}

export interface FilterContext {
  tasks: Task[]
  projects: Project[]
  labels: Label[]
  now?: Date
  /** Calendar week of "esta semana"/"this week" (default monday). */
  startOfWeek?: 'monday' | 'sunday'
}

export interface FilterResult {
  valid: boolean
  error: FilterIssue | null
  /** The query runs, but a part of it cannot match anything (or became text). */
  warnings: FilterIssue[]
  tasks: Task[]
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

// ---------------------------------------------------------------- tokens --

type Term =
  | { kind: 'keyword'; keyword: FilterKeyword }
  | { kind: 'priority'; priority: number }
  | { kind: 'text'; text: string }
  /** `#x`, `@x` or `name:x` (prefix normalized: '#', '@', 'search:'…). */
  | { kind: 'prefixed'; prefix: string; value: string; raw: string }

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

function readWord(query: string, index: number): { text: string; end: number } {
  let end = index
  while (end < query.length && !WORD_END.test(query[end])) end += 1
  return { text: query.slice(index, end), end }
}

function readQuoted(query: string, index: number): { value: string; end: number } {
  const quote = query[index]
  const close = query.indexOf(quote, index + 1)
  if (close === -1) throw new FilterParseError({ code: 'unclosedQuote' })
  return { value: query.slice(index + 1, close), end: close + 1 }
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

/** `#`, `@` or `name:` at `index`, when a value follows. */
function readPrefix(query: string, index: number): string | null {
  if (query[index] === '#' || query[index] === '@') return query[index]
  const match = /^[a-z]+:/i.exec(query.slice(index, index + 32))
  return match ? match[0] : null
}

function classifyWord(text: string): Term {
  const normalized = normalizeText(text)
  const keyword = SINGLE_KEYWORDS.get(normalized)
  if (keyword) return { kind: 'keyword', keyword }
  if (/^p[1-4]$/.test(normalized)) return { kind: 'priority', priority: Number(normalized[1]) }
  const prefix = readPrefix(text, 0)
  if (prefix && text.length > prefix.length) {
    return { kind: 'prefixed', prefix: prefix.toLowerCase(), value: text.slice(prefix.length), raw: text }
  }
  return { kind: 'text', text }
}

function tokenize(query: string): Token[] {
  const tokens: Token[] = []
  let index = 0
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
      tokens.push({
        type: 'term',
        term: { kind: 'text', text: quoted.value },
        value: query.slice(index, quoted.end),
        position: index
      })
      index = quoted.end
      continue
    }
    const phrase = matchPhrase(query, index)
    if (phrase) {
      tokens.push({
        type: 'term',
        term: { kind: 'keyword', keyword: phrase.keyword },
        value: query.slice(index, phrase.end),
        position: index
      })
      index = phrase.end
      continue
    }
    const prefix = readPrefix(query, index)
    if (prefix && QUOTES.has(query[index + prefix.length])) {
      // #"Meu Projeto", @"x y", search:"a b"
      const quoted = readQuoted(query, index + prefix.length)
      const raw = query.slice(index, quoted.end)
      tokens.push({
        type: 'term',
        term: { kind: 'prefixed', prefix: prefix.toLowerCase(), value: quoted.value, raw },
        value: raw,
        position: index
      })
      index = quoted.end
      continue
    }
    const word = readWord(query, index)
    tokens.push({ type: 'term', term: classifyWord(word.text), value: word.text, position: index })
    index = word.end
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

function parseFilter(query: string): FilterNode {
  return new FilterParser(tokenize(query)).parse()
}

// --------------------------------------------------------------- compile --

/** Day keys of one run: computed once, not per task. */
interface FilterEnv {
  now: Date
  today: string
  tomorrow: string
  yesterday: string
  next7End: string
  weekStart: string
  weekEnd: string
  nextWeekStart: string
  nextWeekEnd: string
}

type Matcher = (task: Task, env: FilterEnv) => boolean

function buildEnv(now: Date, startOfWeek: FilterContext['startOfWeek']): FilterEnv {
  const today = startOfDay(now)
  const weekStartsOn = startOfWeek === 'sunday' ? 0 : 1
  const weekStart = addDays(today, -((today.getDay() - weekStartsOn + 7) % 7))
  return {
    now,
    today: formatDateKey(today),
    tomorrow: formatDateKey(addDays(today, 1)),
    yesterday: formatDateKey(addDays(today, -1)),
    next7End: formatDateKey(addDays(today, 6)),
    weekStart: formatDateKey(weekStart),
    weekEnd: formatDateKey(addDays(weekStart, 6)),
    nextWeekStart: formatDateKey(addDays(weekStart, 7)),
    nextWeekEnd: formatDateKey(addDays(weekStart, 13))
  }
}

function dueBetween(from: keyof FilterEnv, to: keyof FilterEnv): Matcher {
  return (task, env) => {
    const due = taskDueDateKey(task)
    return due !== null && due >= (env[from] as string) && due <= (env[to] as string)
  }
}

const KEYWORD_MATCHERS: Record<FilterKeyword, Matcher> = {
  all: () => true,
  today: (task, env) => taskDueDateKey(task) === env.today,
  tomorrow: (task, env) => taskDueDateKey(task) === env.tomorrow,
  yesterday: (task, env) => taskDueDateKey(task) === env.yesterday,
  overdue: (task, env) => isOverdue(task, env.now),
  noDate: (task) => taskDueDateKey(task) === null,
  next7Days: dueBetween('today', 'next7End'),
  thisWeek: dueBetween('weekStart', 'weekEnd'),
  nextWeek: dueBetween('nextWeekStart', 'nextWeekEnd'),
  completed: (task) => task.isCompleted,
  recurring: (task) => task.isRecurring,
  subtask: (task) => task.parentId !== null
}

const INBOX_NAMES = new Set(['inbox', 'caixa de entrada', 'caixa-de-entrada', 'caixa_de_entrada'])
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

function dueMatcher(value: string): Matcher | null {
  if (value === 'none') return KEYWORD_MATCHERS.noDate
  if (value === 'week') return KEYWORD_MATCHERS.next7Days
  const keyword = SINGLE_KEYWORDS.get(value)
  if (keyword && ['today', 'tomorrow', 'yesterday', 'overdue', 'noDate'].includes(keyword)) {
    return KEYWORD_MATCHERS[keyword]
  }
  if (DATE_KEY.test(value)) return (task) => taskDueDateKey(task) === value
  return null
}

function createdMatcher(value: string): Matcher | null {
  const createdKey = (task: Task): string => formatDateKey(new Date(task.createdAt))
  if (SINGLE_KEYWORDS.get(value) === 'today') return (task, env) => createdKey(task) === env.today
  if (DATE_KEY.test(value)) return (task) => createdKey(task) === value
  return null
}

interface Compiler {
  labels: Map<string, string>
  projects: Map<string, string>
  warnings: FilterIssue[]
}

function warn(compiler: Compiler, issue: FilterIssue): void {
  const key = JSON.stringify(issue)
  if (!compiler.warnings.some((item) => JSON.stringify(item) === key)) compiler.warnings.push(issue)
}

function compileTerm(term: Term, compiler: Compiler): Matcher {
  if (term.kind === 'keyword') return KEYWORD_MATCHERS[term.keyword]
  if (term.kind === 'priority') return (task) => task.priority === term.priority
  if (term.kind === 'text') return textMatcher(term.text)

  const value = normalizeText(term.value)
  switch (term.prefix) {
    case '@': {
      const id = compiler.labels.get(value)
      if (id) return (task) => task.labelIds.includes(id)
      warn(compiler, { code: 'unknownLabel', params: { name: term.value } })
      return NEVER
    }
    case '#': {
      if (INBOX_NAMES.has(value)) return (task) => task.projectId === null
      const id = compiler.projects.get(value)
      if (id) return (task) => task.projectId === id
      warn(compiler, { code: 'unknownProject', params: { name: term.value } })
      return NEVER
    }
    case 'search:':
      return textMatcher(term.value)
    case 'due:': {
      const matcher = dueMatcher(value)
      if (matcher) return matcher
      warn(compiler, { code: 'invalidDue', params: { value: term.value } })
      return NEVER
    }
    case 'created:': {
      const matcher = createdMatcher(value)
      if (matcher) return matcher
      warn(compiler, { code: 'invalidCreated', params: { value: term.value } })
      return NEVER
    }
    default:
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
  match: Matcher
  warnings: FilterIssue[]
}

function compile(query: string, context: Pick<FilterContext, 'labels' | 'projects'>): CompiledFilter {
  const compiler: Compiler = {
    labels: new Map(context.labels.map((label) => [normalizeText(label.name), label.id])),
    projects: new Map(context.projects.map((project) => [normalizeText(project.name), project.id])),
    warnings: []
  }
  const match = compileNode(parseFilter(query), compiler)
  return { match, warnings: compiler.warnings }
}

// ----------------------------------------------------------------- cache --

interface CacheEntry {
  labels: Label[]
  projects: Project[]
  result: CompiledFilter | FilterIssue
}

const CACHE_LIMIT = 64
const cache = new Map<string, CacheEntry>()

/**
 * The compiled query, reused while the store keeps the same lists of labels
 * and projects (a change replaces the arrays and invalidates it, plan E6g).
 */
export function compileFilter(
  query: string,
  context: Pick<FilterContext, 'labels' | 'projects'>
): CompiledFilter | FilterIssue {
  const hit = cache.get(query)
  if (hit && hit.labels === context.labels && hit.projects === context.projects) return hit.result
  let result: CompiledFilter | FilterIssue
  try {
    result = compile(query, context)
  } catch (error) {
    if (!(error instanceof FilterParseError)) throw error
    result = error.issue
  }
  cache.delete(query)
  cache.set(query, { labels: context.labels, projects: context.projects, result })
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value as string)
  return result
}

function isCompiled(value: CompiledFilter | FilterIssue): value is CompiledFilter {
  return 'match' in value
}

// ------------------------------------------------------------------- run --

export function runFilter(query: string, context: FilterContext): FilterResult {
  const compiled = compileFilter(query, context)
  if (!isCompiled(compiled)) return { valid: false, error: compiled, warnings: [], tasks: [] }
  const env = buildEnv(context.now ?? new Date(), context.startOfWeek)
  return {
    valid: true,
    error: null,
    warnings: compiled.warnings,
    tasks: context.tasks.filter((task) => compiled.match(task, env))
  }
}

/** Syntax only (labels and projects are not checked). */
export function validateFilter(query: string): { valid: boolean; error: FilterIssue | null } {
  try {
    parseFilter(query)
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
 * today/tomorrow, p1–p4). OR and NOT have no single answer and are skipped.
 */
export function filterDefaults(
  query: string,
  context: Pick<FilterContext, 'labels' | 'projects'>,
  now = new Date()
): FilterDefaults {
  let root: FilterNode
  try {
    root = parseFilter(query)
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
    } else if (term.kind === 'prefixed') {
      const name = normalizeText(term.value)
      if (term.prefix === '@') {
        const label = context.labels.find((item) => normalizeText(item.name) === name)
        if (label) defaults.labelIds = [...(defaults.labelIds ?? []), label.id]
      } else if (term.prefix === '#') {
        if (INBOX_NAMES.has(name)) defaults.projectId = null
        const project = context.projects.find((item) => normalizeText(item.name) === name)
        if (project) defaults.projectId = project.id
      }
    }
  }
  return defaults
}
