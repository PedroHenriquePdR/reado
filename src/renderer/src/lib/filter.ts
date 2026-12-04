import { addDays, formatDateKey } from '@shared/date'
import type { Label, Project, Task } from '@shared/types'
import { taskDueDateKey } from './format'

type FilterNode =
  | { type: 'and'; left: FilterNode; right: FilterNode }
  | { type: 'or'; left: FilterNode; right: FilterNode }
  | { type: 'not'; child: FilterNode }
  | { type: 'predicate'; value: string }

interface Token {
  type: 'word' | 'and' | 'or' | 'not' | 'lparen' | 'rparen'
  value: string
  position: number
}

export interface FilterContext {
  tasks: Task[]
  projects: Project[]
  labels: Label[]
  now?: Date
}

export interface FilterResult {
  valid: boolean
  error: string | null
  tasks: Task[]
}

export class FilterParseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FilterParseError'
  }
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function normalizePhrases(query: string): string {
  return query
    .replace(/\bno\s+date\b/gi, 'no-date')
    .replace(/\bsem\s+data\b/gi, 'no-date')
    .replace(/\bnext\s+7\s+days\b/gi, 'next-7-days')
    .replace(/\bpr[oó]ximos?\s+7\s+dias\b/gi, 'next-7-days')
    .replace(/\bthis\s+week\b/gi, 'this-week')
    .replace(/\besta\s+semana\b/gi, 'this-week')
}

function tokenize(rawQuery: string): Token[] {
  const query = normalizePhrases(rawQuery)
  const tokens: Token[] = []
  let index = 0

  while (index < query.length) {
    const char = query[index]
    if (/\s/.test(char)) {
      index += 1
      continue
    }
    if (char === '&') {
      tokens.push({ type: 'and', value: char, position: index })
      index += 1
      continue
    }
    if (char === '|') {
      tokens.push({ type: 'or', value: char, position: index })
      index += 1
      continue
    }
    if (char === '!') {
      tokens.push({ type: 'not', value: char, position: index })
      index += 1
      continue
    }
    if (char === '(') {
      tokens.push({ type: 'lparen', value: char, position: index })
      index += 1
      continue
    }
    if (char === ')') {
      tokens.push({ type: 'rparen', value: char, position: index })
      index += 1
      continue
    }
    if (char === '"' || char === "'") {
      const quote = char
      index += 1
      const start = index
      while (index < query.length && query[index] !== quote) index += 1
      if (index >= query.length) {
        throw new FilterParseError('Aspas não fechadas na consulta')
      }
      tokens.push({
        type: 'word',
        value: query.slice(start, index),
        position: start
      })
      index += 1
      continue
    }

    const start = index
    while (
      index < query.length &&
      !/[\s&|!()]/.test(query[index])
    ) {
      index += 1
    }
    tokens.push({ type: 'word', value: query.slice(start, index), position: start })
  }

  return tokens
}

class FilterParser {
  private index = 0

  constructor(private readonly tokens: Token[]) {}

  parse(): FilterNode {
    if (this.tokens.length === 0) throw new FilterParseError('A consulta está vazia')
    const node = this.parseOr()
    if (this.index < this.tokens.length) {
      const token = this.tokens[this.index]
      throw new FilterParseError(`Token inesperado “${token.value}” na posição ${token.position + 1}`)
    }
    return node
  }

  private peek(): Token | undefined {
    return this.tokens[this.index]
  }

  private next(): Token {
    const token = this.tokens[this.index]
    if (!token) throw new FilterParseError('Consulta incompleta')
    this.index += 1
    return token
  }

  private parseOr(): FilterNode {
    let node = this.parseAnd()
    while (this.peek()?.type === 'or') {
      this.next()
      const right = this.parseAnd()
      node = { type: 'or', left: node, right }
    }
    return node
  }

  private parseAnd(): FilterNode {
    let node = this.parseUnary()
    for (;;) {
      const token = this.peek()
      if (!token) break
      if (token.type === 'rparen' || token.type === 'or') break
      if (token.type === 'and') {
        this.next()
        const right = this.parseUnary()
        node = { type: 'and', left: node, right }
        continue
      }
      // Implicit AND: "today @trabalho" means "today & @trabalho".
      const right = this.parseUnary()
      node = { type: 'and', left: node, right }
    }
    return node
  }

  private parseUnary(): FilterNode {
    const token = this.peek()
    if (!token) throw new FilterParseError('Consulta incompleta')
    if (token.type === 'not') {
      this.next()
      return { type: 'not', child: this.parseUnary() }
    }
    if (token.type === 'lparen') {
      this.next()
      const node = this.parseOr()
      if (this.peek()?.type !== 'rparen') {
        throw new FilterParseError('Parêntese não fechado')
      }
      this.next()
      return node
    }
    if (token.type === 'word') {
      this.next()
      return { type: 'predicate', value: token.value }
    }
    throw new FilterParseError(`Token inesperado “${token.value}”`)
  }
}

export function parseFilter(query: string): FilterNode {
  return new FilterParser(tokenize(query)).parse()
}

function taskMatchesPredicate(
  predicate: string,
  task: Task,
  context: Required<Pick<FilterContext, 'projects' | 'labels'>> & { now: Date }
): boolean {
  const value = normalize(predicate)
  const todayKey = formatDateKey(context.now)
  const dueKey = taskDueDateKey(task)
  const tomorrowKey = formatDateKey(addDays(context.now, 1))
  const inSevenDaysKey = formatDateKey(addDays(context.now, 7))

  if (value === '*' || value === 'all') return true
  if (value === 'today') return dueKey === todayKey
  if (value === 'tomorrow') return dueKey === tomorrowKey
  if (value === 'yesterday') return dueKey === formatDateKey(addDays(context.now, -1))
  if (value === 'overdue') return dueKey !== null && dueKey < todayKey && !task.isCompleted
  if (value === 'no-date' || value === 'nodate') return dueKey === null
  if (value === 'completed' || value === 'concluida' || value === 'concluida.') {
    return task.isCompleted
  }
  if (value === 'recurring' || value === 'recorrente') return task.isRecurring
  if (value === 'subtask' || value === 'subtarefa') return task.parentId !== null
  if (/^p[1-4]$/.test(value)) return task.priority === Number(value[1])

  if (value.startsWith('@')) {
    const name = value.slice(1)
    const label = context.labels.find((item) => normalize(item.name) === name)
    return label ? task.labelIds.includes(label.id) : false
  }

  if (value.startsWith('#')) {
    const name = value.slice(1)
    if (name === 'inbox' || name === 'caixa-de-entrada' || name === 'caixa_de_entrada') {
      return task.projectId === null
    }
    const project = context.projects.find((item) => normalize(item.name) === name)
    return project ? task.projectId === project.id : false
  }

  if (value.startsWith('search:')) {
    const term = value.slice('search:'.length)
    return (
      normalize(task.content).includes(term) ||
      normalize(task.description).includes(term)
    )
  }

  if (value.startsWith('due:')) {
    const due = value.slice('due:'.length)
    if (due === 'today') return dueKey === todayKey
    if (due === 'tomorrow') return dueKey === tomorrowKey
    if (due === 'overdue') return dueKey !== null && dueKey < todayKey && !task.isCompleted
    if (due === 'none' || due === 'no-date') return dueKey === null
    if (due === 'week') return dueKey !== null && dueKey >= todayKey && dueKey <= inSevenDaysKey
    return dueKey === due
  }

  if (value.startsWith('created:')) {
    const created = value.slice('created:'.length)
    const createdKey = formatDateKey(new Date(task.createdAt))
    return created === 'today' ? createdKey === todayKey : createdKey === created
  }

  const term = value.replace(/^["']|["']$/g, '')
  if (!term) return true
  return (
    normalize(task.content).includes(term) ||
    normalize(task.description).includes(term)
  )
}

export function matchesFilter(
  node: FilterNode,
  task: Task,
  context: Required<Pick<FilterContext, 'projects' | 'labels'>> & { now: Date }
): boolean {
  if (node.type === 'and') {
    return matchesFilter(node.left, task, context) && matchesFilter(node.right, task, context)
  }
  if (node.type === 'or') {
    return matchesFilter(node.left, task, context) || matchesFilter(node.right, task, context)
  }
  if (node.type === 'not') return !matchesFilter(node.child, task, context)
  return taskMatchesPredicate(node.value, task, context)
}

export function runFilter(query: string, context: FilterContext): FilterResult {
  const now = context.now ?? new Date()
  try {
    const node = parseFilter(query)
    const tasks = context.tasks.filter((task) =>
      matchesFilter(node, task, {
        projects: context.projects,
        labels: context.labels,
        now
      })
    )
    return { valid: true, error: null, tasks }
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : 'Consulta inválida',
      tasks: []
    }
  }
}

export function validateFilter(query: string): { valid: boolean; error: string | null } {
  try {
    parseFilter(query)
    return { valid: true, error: null }
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : 'Consulta inválida'
    }
  }
}
