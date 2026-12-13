import { formatDateKey, parseDateKey } from './date'
import type { ProjectViewStyle, Task } from './types'

/**
 * A project as the original's CSV (plan E49a, Todoist help "Import or
 * export a project as a CSV file"): the columns in its order, a "meta" row
 * for the project layout, sections, tasks with INDENT, comments as "note"
 * rows. PRIORITY 1 is p1, as the help says. UTF-8, CRLF.
 */
export const CSV_HEADER = [
  'TYPE',
  'CONTENT',
  'DESCRIPTION',
  'IS_COLLAPSED',
  'PRIORITY',
  'INDENT',
  'AUTHOR',
  'RESPONSIBLE',
  'DATE',
  'DATE_LANG',
  'TIMEZONE',
  'DURATION',
  'DURATION_UNIT',
  'DEADLINE',
  'DEADLINE_LANG'
] as const

type Cells = Partial<Record<(typeof CSV_HEADER)[number], string>>

function cell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

function row(cells: Cells): string {
  return CSV_HEADER.map((column) => cell(cells[column] ?? '')).join(',')
}

/** "+1 dia", "-2 dias", "hoje": as the original's relative dates (pt). */
function relativeDay(day: string, now: Date): string {
  const diff = Math.round((parseDateKey(day).getTime() - parseDateKey(formatDateKey(now)).getTime()) / 86_400_000)
  if (diff === 0) return 'hoje'
  const count = Math.abs(diff)
  return `${diff > 0 ? '+' : '-'}${count} ${count === 1 ? 'dia' : 'dias'}`
}

function clock(iso: string): string {
  const date = new Date(iso)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

export function projectToCsv(input: {
  project: { name: string; viewStyle: ProjectViewStyle }
  sections: Array<{ id: string; name: string; sectionOrder: number }>
  tasks: Task[]
  /** Comment texts by task, oldest first. */
  comments: Map<string, string[]>
  relativeDates: boolean
  now: Date
  /** The TIMEZONE column, filled on every task as a real export does. */
  timeZone?: string
}): string {
  const { now, relativeDates } = input
  const day = (key: string): string => (relativeDates ? relativeDay(key, now) : key)
  const active = input.tasks.filter((task) => !task.isCompleted)
  const ids = new Set(active.map((task) => task.id))
  const children = new Map<string | null, Task[]>()
  for (const task of active) {
    const parent = task.parentId && ids.has(task.parentId) ? task.parentId : null
    children.set(parent, [...(children.get(parent) ?? []), task])
  }
  for (const list of children.values()) list.sort((a, b) => a.childOrder - b.childOrder)

  // As a real export of the original: the meta row always, then blank rows
  // after it and after each block of tasks.
  const blank = row({})
  const lines = [CSV_HEADER.join(','), row({ TYPE: 'meta', CONTENT: `view_style=${input.project.viewStyle}` }), blank]
  const writeTask = (task: Task, indent: number): void => {
    const date = task.isRecurring && task.dueString
      ? task.dueString
      : task.dueDate
        ? `${day(task.dueDate)}${task.dueDatetime ? ` ${clock(task.dueDatetime)}` : ''}`
        : ''
    lines.push(
      row({
        TYPE: 'task',
        CONTENT: task.content,
        DESCRIPTION: task.description,
        PRIORITY: String(task.priority),
        INDENT: String(indent),
        DATE: date,
        DATE_LANG: date ? 'pt' : '',
        TIMEZONE: input.timeZone ?? '',
        DURATION: task.durationAmount ? String(task.durationAmount) : '',
        DURATION_UNIT: task.durationAmount ? (task.durationUnit ?? 'minute') : '',
        DEADLINE: task.deadline ? day(task.deadline) : '',
        DEADLINE_LANG: task.deadline ? 'pt' : ''
      })
    )
    for (const comment of input.comments.get(task.id) ?? []) lines.push(row({ TYPE: 'note', CONTENT: comment }))
    for (const child of children.get(task.id) ?? []) writeTask(child, indent + 1)
  }
  const roots = children.get(null) ?? []
  const block = (list: Task[]): void => {
    if (list.length === 0) return
    for (const task of list) writeTask(task, 1)
    lines.push(blank)
  }
  block(roots.filter((item) => !item.sectionId))
  for (const section of [...input.sections].sort((a, b) => a.sectionOrder - b.sectionOrder)) {
    lines.push(row({ TYPE: 'section', CONTENT: section.name, IS_COLLAPSED: 'False' }))
    block(roots.filter((item) => item.sectionId === section.id))
  }
  // UTF-8 with BOM and CRLF, no line break after the last row (as the original).
  return `\ufeff${lines.join('\r\n')}`
}

/** A file name for the export: the project's name, made safe. */
export function csvFileName(projectName: string): string {
  const safe = projectName.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'projeto'
  return `${safe}.csv`
}

