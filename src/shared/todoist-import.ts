import { formatDateKey, parseDateKey } from './date'
import { AppError } from './errors'
import { LIMITS } from './limits'
import type { Translator } from './i18n'
import { parseDue } from './parser'
import { invalidSeriesStart } from './recurrence'
import { DEFAULT_COLOR, OFFICIAL_COLORS, canonicalColor, isColorName, type OfficialColor } from './palette'
import type { Priority } from './types'
import { isViewLayout, type ViewLayout } from './view-options'

function importedLayout(style: string, project: string, warnings: TodoistWarning[]): ViewLayout {
  const value = style.trim().toLowerCase()
  if (isViewLayout(value)) return value
  warnings.push({ code: 'viewStyleChanged', project, style })
  return 'list'
}

export interface TodoistImportProject {
  key: string
  name: string
  color: string
  order: number
  /** The parent project being imported (plan E35b); null at the top. */
  parentKey?: string | null
  isFavorite?: boolean
  viewStyle?: ViewLayout
  /** The project's description (plan E55). */
  description?: string
}

/** The Todoist Inbox's tasks go to ReaDo's Inbox (plan E35b). */
export const TODOIST_INBOX = 'todoist-inbox'

/** A label with what the export knows of it (plan E35b). */
export interface TodoistImportLabel {
  name: string
  color: string
  order: number
  isFavorite: boolean
}

export interface TodoistImportSection {
  key: string
  projectKey: string
  name: string
  order: number
  /** Archived in Todoist: it comes archived (plan E25a, E35b). */
  archived?: boolean
}

export interface TodoistImportTask {
  key: string
  content: string
  description: string
  projectKey: string
  sectionKey: string | null
  parentKey: string | null
  priority: Priority
  dueDate: string | null
  dueDatetime: string | null
  /** The deadline, a day (plan E42a). */
  deadline: string | null
  /** The duration (plan E43e): minutes, or days. */
  durationAmount: number | null
  durationUnit: 'minute' | 'day' | null
  /** RRULE of a recurring due ("every day"), when the quick add parser reads it. */
  recurrence: string | null
  /** Todoist's text of a recurring due, kept with the RRULE. */
  dueString: string | null
  labels: string[]
  order: number
  /** Notes, as comments (plan E35b, decision 11). */
  comments?: string[]
  /** Order in Today (the original's day_order; -1 is none). */
  dayOrder?: number | null
  /** The original's fixed time zone, kept as information (decision 17). */
  dueTimezone?: string | null
  /** Reminders: relative to the due time, or at an instant (ISO). */
  reminders?: Array<{ relativeMinutes: number } | { remindAt: string }>
}

/** A saved filter (plan E35b): the query is the original's syntax (E22). */
export interface TodoistImportFilter {
  /** Stable across exports, for reimporting without duplicates. */
  key?: string
  name: string
  query: string
  color: string
  order: number
  isFavorite: boolean
}

/** Filter words about teams and sharing, out of scope here (plan E35b). */
const TEAM_TOKENS = /\b(assigned\s+(?:to|by)|assigned|shared|workspace|added\s+by)\b/i

/** A completed Todoist task, kept in the completions history (plan E35b). */
export interface TodoistImportCompletion {
  key?: string
  content: string
  projectKey: string
  completedAt: string
  priority: Priority
}

/** What an import leaves out on purpose (plan E35a), counted per record. */
export interface TodoistSkipped {
  /** Completed tasks (their history comes with E35b). */
  completed: number
  /** Deleted projects, sections and tasks. */
  deleted: number
  /** Archived projects and sections, and the tasks inside them. */
  archived: number
}

/**
 * A problem found while reading an export. Codes, not text: the text comes
 * from the catalog (`todoistImport.warnings.<code>`).
 */
export type TodoistWarning =
  | { code: 'noteWithoutTask'; line: number }
  | { code: 'unknownType'; line: number; type: string }
  | { code: 'dateNotRecognized'; task: string; text: string }
  | { code: 'recurrenceNotRecognized'; task: string; text: string }
  | { code: 'emptyContent'; id: string }
  | { code: 'tooDeep'; task: string }
  | { code: 'noTasks' }
  | { code: 'inboxSections'; count: number }
  | { code: 'projectTooDeep'; project: string }
  | { code: 'viewStyleChanged'; project: string; style: string }
  | { code: 'projectIcon'; project: string }
  | { code: 'projectNotes'; count: number }
  | { code: 'projectAttachments'; count: number }
  | { code: 'locationReminders'; count: number }
  | { code: 'reminderNeedsTime'; count: number }
  | { code: 'filterUnsupported'; filter: string; token: string }

export interface TodoistProjectComment {
  id: string | null
  projectKey: string
  content: string
  postedAt: string | null
}

export interface TodoistImportData {
  projectComments?: TodoistProjectComment[]
  source: 'csv' | 'json'
  projects: TodoistImportProject[]
  sections: TodoistImportSection[]
  /** Labels with color, order and favorite (JSON only). */
  labels?: TodoistImportLabel[]
  /** Completed tasks, for the completions history (JSON only). */
  completions?: TodoistImportCompletion[]
  /** Saved filters (JSON only). */
  filters?: TodoistImportFilter[]
  tasks: TodoistImportTask[]
  skipped: TodoistSkipped
  warnings: TodoistWarning[]
}

export interface TodoistImportSummary {
  projectComments?: number
  projects: number
  sections: number
  tasks: number
  labels: number
  /** Completed tasks kept in the completions history (plan E35b). */
  completions?: number
  /** Records an earlier import of the same export already brought (plan E35b). */
  alreadyImported?: number
  skipped: TodoistSkipped
  warnings: TodoistWarning[]
}

/**
 * Todoist color of a project or label, by official name, by numeric id
 * (30–49, older exports) or by a few spellings seen in the wild. The 20
 * official colors all exist in ReaDo, so none is lost (E39c).
 */
export function mapTodoistColor(value: unknown): OfficialColor {
  if (typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value.trim()))) {
    const id = Number(value)
    return OFFICIAL_COLORS[id - 30] ?? DEFAULT_COLOR
  }
  if (typeof value !== 'string') return DEFAULT_COLOR
  const name = value.trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (name === 'gray') return 'grey'
  return isColorName(name) ? canonicalColor(name) : DEFAULT_COLOR
}

/** Todoist API/CSV priority 4=urgent..1=normal; ReaDo 1=urgent..4=normal. */
export function mapTodoistPriority(value: unknown): Priority {
  if (typeof value === 'string' && /^p[1-4]$/i.test(value.trim())) {
    return Number(value.trim()[1]) as Priority
  }
  const numeric = Number(value)
  if (numeric >= 1 && numeric <= 4) return (5 - numeric) as Priority
  return 4
}

/**
 * PRIORITY of the original's CSV: 1 is p1 (the help: "Type 1 to add p1"),
 * the opposite of the API. An empty cell is p4 here; the help says p1,
 * which contradicts the rest of it (to confirm with a real export).
 */
function csvPriority(value: unknown): Priority {
  const numeric = Number(String(value ?? '').trim())
  return numeric >= 1 && numeric <= 4 ? (numeric as Priority) : 4
}

/** DEADLINE of the CSV: a day, or a relative "+13 dias" as the export writes. */
function readCsvDeadline(text: string, now: Date): string | null {
  if (!text) return null
  return readDeadline(text) ?? parseDue(text, { now }).dueDate
}

interface ExactDue {
  dueDate: string
  dueDatetime: string | null
}

interface DueFields {
  dueDate: string | null
  dueDatetime: string | null
  recurrence: string | null
  dueString: string | null
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/
const ISO_FLOATING = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i

/**
 * A due as Todoist stores it (plan E35a): "2026-12-10" (all day),
 * "2026-12-10T15:00:00" (floating: 15h wherever the user is) or
 * "2026-12-10T15:00:00Z" (a fixed instant). The day and the time are kept
 * apart, as in ReaDo; anything else is null.
 */
export function parseTodoistDueValue(value: unknown): ExactDue | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (ISO_DAY.test(text)) {
    return formatDateKey(parseDateKey(text)) === text ? { dueDate: text, dueDatetime: null } : null
  }
  const floating = ISO_FLOATING.exec(text)
  if (floating) {
    const [year, month, day, hours, minutes, seconds] = floating.slice(1, 7).map((part) => Number(part ?? 0))
    const local = new Date(year, month - 1, day, hours, minutes, seconds)
    const valid = local.getMonth() === month - 1 && local.getDate() === day && hours < 24 && minutes < 60
    return valid ? { dueDate: formatDateKey(local), dueDatetime: local.toISOString() } : null
  }
  if (ISO_INSTANT.test(text)) {
    const instant = new Date(text)
    if (Number.isNaN(instant.getTime())) return null
    return { dueDate: formatDateKey(instant), dueDatetime: instant.toISOString() }
  }
  return null
}

/** Todoist's duration: `{ amount, unit }`, or the CSV's DURATION/DURATION_UNIT (plan E43e). */
function readDuration(amount: unknown, unit: unknown): { durationAmount: number | null; durationUnit: 'minute' | 'day' | null } {
  const value = Number(amount)
  const kind = unit === 'day' ? 'day' : unit === 'minute' || unit === undefined || unit === '' ? 'minute' : null
  const max = kind === 'day' ? 365 : 1_439
  if (!kind || !Number.isInteger(value) || value < 1 || value > max) return { durationAmount: null, durationUnit: null }
  return { durationAmount: value, durationUnit: kind }
}

/** Todoist's deadline: `{ date: "AAAA-MM-DD" }` (plan E42a); anything else is no deadline. */
function readDeadline(value: unknown): string | null {
  const date = value && typeof value === 'object' ? (value as Raw).date : value
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null
}

/** Words that make a due text recurring in Portuguese or English. */
const RECURRING_WORDS =
  /(?<![\p{L}\p{N}_])(?:every|todo|toda|todos|todas|cada|diariamente|semanalmente|mensalmente|anualmente|daily|weekly|monthly|yearly|annually)(?![\p{L}\p{N}_])/iu

/**
 * A due written as text (the CSV's DATE; a recurring due's string) through
 * the quick add parser (plan E35a): "Dec 10", "every monday", "toda segunda
 * 9h". `new Date(text)` read "Dec 10" as 2001. When Todoist already gave
 * the occurrence (`exact`), its date wins and the text only adds the RRULE.
 */
function readDueText(
  text: string,
  exact: ExactDue | null,
  task: string,
  now: Date,
  warnings: TodoistWarning[],
  recurring = RECURRING_WORDS.test(text)
): DueFields {
  const value = text.trim()
  const base: DueFields = {
    dueDate: exact?.dueDate ?? null,
    dueDatetime: exact?.dueDatetime ?? null,
    recurrence: null,
    dueString: null
  }
  if (!value) {
    if (recurring) warnings.push({ code: 'recurrenceNotRecognized', task, text: value })
    return base
  }
  if (!exact) {
    const iso = parseTodoistDueValue(value)
    if (iso) return { ...base, ...iso }
  }

  const parsed = parseDue(value, { now })
  if (parsed.clear) return base
  const due = exact ?? { dueDate: parsed.dueDate, dueDatetime: parsed.dueDatetime }
  // A relative end parsed today may precede the occurrence in the export.
  // Keep the exact date and warn instead of losing the whole import.
  if (parsed.recurrence && invalidSeriesStart(parsed.recurrence, due)) {
    warnings.push({ code: 'recurrenceNotRecognized', task, text: value })
    return { ...base, ...due }
  }
  if (recurring && !parsed.recurrence) {
    warnings.push({ code: 'recurrenceNotRecognized', task, text: value })
  } else if (!exact && !parsed.dueDate) {
    warnings.push({ code: 'dateNotRecognized', task, text: value })
  }
  return {
    ...due,
    recurrence: parsed.recurrence,
    dueString: parsed.recurrence ? value : null
  }
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (char === '"') {
        quoted = false
      } else {
        field += char
      }
      continue
    }

    if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (char !== '\r') {
      field += char
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }

  return rows.filter((entry) => entry.some((cell) => cell.trim() !== ''))
}

const NOTHING_SKIPPED: TodoistSkipped = { completed: 0, deleted: 0, archived: 0 }

export function parseTodoistCsv(
  text: string,
  projectName?: string,
  now: Date = new Date()
): TodoistImportData {
  const rows = parseCsv(text.replace(/^﻿/, ''))
  if (rows.length === 0) throw new AppError('todoist.empty', 'O arquivo está vazio')

  const header = rows[0].map((cell) => cell.trim().toUpperCase())
  const index = (name: string): number => header.indexOf(name)
  const typeIndex = index('TYPE')
  const contentIndex = index('CONTENT')
  const descriptionIndex = index('DESCRIPTION')
  const priorityIndex = index('PRIORITY')
  const indentIndex = index('INDENT')
  const dateIndex = index('DATE')
  // Newer exports carry the deadline as AAAA-MM-DD (plan E42a).
  const deadlineIndex = index('DEADLINE')
  let viewStyle: ViewLayout = 'list'
  const durationIndex = index('DURATION')
  const durationUnitIndex = index('DURATION_UNIT')

  if (contentIndex < 0) throw new AppError('todoist.noContentColumn', 'O CSV não tem a coluna CONTENT')

  const warnings: TodoistWarning[] = []
  const projectKey = 'csv-project'
  const project: TodoistImportProject = {
    key: projectKey,
    name: projectName?.trim() || 'Importado do Todoist',
    color: 'charcoal',
    order: 1
  }

  const sections: TodoistImportSection[] = []
  const tasks: TodoistImportTask[] = []
  const taskByKey = new Map<string, TodoistImportTask>()
  const stack: string[] = []
  let currentSectionKey: string | null = null
  let lastTaskKey: string | null = null

  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex]
    const type = (typeIndex >= 0 ? row[typeIndex] : 'task')?.trim().toLowerCase() || 'task'
    const content = row[contentIndex]?.trim() ?? ''
    if (!content) continue

    if (type === 'section') {
      const key = `csv-section-${sections.length + 1}`
      sections.push({
        key,
        projectKey,
        name: content,
        order: sections.length + 1
      })
      currentSectionKey = key
      stack.length = 0
      lastTaskKey = null
      continue
    }

    if (type === 'meta') {
      const style = /^view_style\s*=\s*(.*)$/i.exec(content)?.[1]?.trim()
      if (style) viewStyle = importedLayout(style, project.name, warnings)
      continue
    }

    if (type === 'note') {
      if (!lastTaskKey) {
        warnings.push({ code: 'noteWithoutTask', line: rowIndex + 1 })
        continue
      }
      // A note is a comment on the task above (help; decision 11).
      const task = taskByKey.get(lastTaskKey)
      if (task) task.comments = [...(task.comments ?? []), content]
      continue
    }

    if (type !== 'task') {
      warnings.push({ code: 'unknownType', line: rowIndex + 1, type })
      continue
    }

    const indentRaw = indentIndex >= 0 ? Number(row[indentIndex]) : 1
    const indent = Number.isFinite(indentRaw) ? Math.max(1, indentRaw) : 1
    const key = `csv-task-${tasks.length + 1}`
    const parentKey = indent > 1 ? (stack[indent - 2] ?? null) : null
    const parent = parentKey ? taskByKey.get(parentKey) : undefined
    const due = readDueText(dateIndex >= 0 ? (row[dateIndex] ?? '') : '', null, content, now, warnings)

    const task: TodoistImportTask = {
      key,
      content,
      description: descriptionIndex >= 0 ? (row[descriptionIndex] ?? '') : '',
      projectKey,
      sectionKey: parent ? parent.sectionKey : currentSectionKey,
      parentKey,
      priority: csvPriority(priorityIndex >= 0 ? row[priorityIndex] : ''),
      ...due,
      deadline: deadlineIndex >= 0 ? readCsvDeadline(row[deadlineIndex]?.trim() ?? '', now) : null,
      ...(durationIndex >= 0 && row[durationIndex]?.trim()
        ? readDuration(row[durationIndex].trim(), durationUnitIndex >= 0 ? row[durationUnitIndex]?.trim() : 'minute')
        : { durationAmount: null, durationUnit: null }),
      labels: [],
      order: tasks.length + 1
    }
    tasks.push(task)
    taskByKey.set(key, task)

    stack[indent - 1] = key
    stack.length = indent
    lastTaskKey = key
  }

  project.viewStyle = viewStyle

  if (tasks.length === 0) warnings.push({ code: 'noTasks' })

  return {
    source: 'csv',
    projects: [project],
    sections,
    tasks,
    skipped: { ...NOTHING_SKIPPED },
    warnings
  }
}

type Raw = Record<string, unknown>

function records(value: unknown): Raw[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is Raw => Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry))
    : []
}

const isTrue = (value: unknown): boolean => value === true || value === 1

/**
 * A Todoist JSON export: the Sync API's objects (`projects`, `sections`,
 * `items`, `labels`, `notes`) or the REST API's task list (an array, or
 * `tasks`). Deleted and archived records are left out and counted, and so
 * are completed tasks (plan E35a).
 */
export function parseTodoistJson(text: string, now: Date = new Date()): TodoistImportData {
  let data: Raw
  try {
    const parsed: unknown = JSON.parse(text.replace(/^﻿/, ''))
    data = Array.isArray(parsed) ? { tasks: parsed } : parsed && typeof parsed === 'object' ? (parsed as Raw) : {}
  } catch {
    throw new AppError('todoist.invalidJson', 'O arquivo não é um JSON válido')
  }

  const warnings: TodoistWarning[] = []
  const skipped: TodoistSkipped = { ...NOTHING_SKIPPED }
  const rawItems = records(data.items).length > 0 ? records(data.items) : records(data.tasks)

  // Containers left out, and why: their tasks are left out for the same reason.
  const leftOut = new Map<string, 'deleted' | 'archived'>()
  const leaveOut = (key: string, raw: Raw): boolean => {
    const reason = isTrue(raw.is_deleted) ? 'deleted' : isTrue(raw.is_archived) ? 'archived' : null
    if (!reason) return false
    skipped[reason] += 1
    leftOut.set(key, reason)
    return true
  }

  const projects: TodoistImportProject[] = []
  const projectByExternal = new Map<string, string>()
  const parentOfProject = new Map<string, string>()
  for (const [index, item] of records(data.projects).entries()) {
    const external = String(item.id ?? `project-${index}`)
    if (leaveOut(`project:${external}`, item)) continue
    // The Inbox is ReaDo's own (plan E35b): no project of that name.
    if (isTrue(item.inbox_project) || isTrue(item.is_inbox_project)) {
      projectByExternal.set(external, TODOIST_INBOX)
      continue
    }
    const key = `json-project-${external}`
    const name = String(item.name ?? `Projeto ${index + 1}`).trim() || `Projeto ${index + 1}`
    const style = typeof item.view_style === 'string' ? item.view_style : 'list'
    if (typeof item.icon === 'string' && item.icon) warnings.push({ code: 'projectIcon', project: name })
    projects.push({
      key,
      name,
      color: mapTodoistColor(item.color),
      order: Number(item.child_order ?? item.order ?? index + 1) || index + 1,
      parentKey: null,
      isFavorite: isTrue(item.is_favorite),
      viewStyle: importedLayout(style, name, warnings),
      description: typeof item.description === 'string' ? item.description.slice(0, LIMITS.projectDescription) : ''
    })
    projectByExternal.set(external, key)
    if (item.parent_id !== undefined && item.parent_id !== null && item.parent_id !== '') {
      parentOfProject.set(key, String(item.parent_id))
    }
  }
  // Parents after every project is known; the depth cap is the apply step's.
  for (const project of projects) {
    const parent = parentOfProject.get(project.key)
    const parentKey = parent ? projectByExternal.get(parent) : undefined
    project.parentKey = parentKey && parentKey !== TODOIST_INBOX ? parentKey : null
  }

  // Tasks whose project is unknown go to the first project, or to one made
  // for them (only when some task needs it).
  let fallbackKey: string | null = null
  const resolveProject = (external: unknown): string => {
    const known = projectByExternal.get(String(external))
    if (known) return known
    if (!fallbackKey) {
      fallbackKey = projects[0]?.key ?? 'json-project-default'
      if (!projects[0]) {
        projects.push({ key: fallbackKey, name: 'Importado do Todoist', color: 'charcoal', order: 1 })
      }
    }
    return fallbackKey
  }

  const labelById = new Map<string, string>()
  const labels: TodoistImportLabel[] = []
  for (const [index, label] of records(data.labels).entries()) {
    const id = String(label.id ?? label.name ?? '')
    if (!id || isTrue(label.is_deleted)) continue
    const name = String(label.name ?? id).trim()
    labelById.set(id, name)
    if (name) {
      labels.push({
        name,
        color: mapTodoistColor(label.color),
        order: Number(label.item_order ?? label.order ?? index + 1) || index + 1,
        isFavorite: isTrue(label.is_favorite)
      })
    }
  }
  labels.sort((a, b) => a.order - b.order)

  const sections: TodoistImportSection[] = []
  const sectionByExternal = new Map<string, string>()
  let inboxSections = 0
  for (const [index, section] of records(data.sections).entries()) {
    const external = String(section.id ?? `section-${index}`)
    const projectGone = leftOut.get(`project:${String(section.project_id)}`)
    if (projectGone) {
      skipped[projectGone] += 1
      leftOut.set(`section:${external}`, projectGone)
      continue
    }
    // Archived sections come archived (plan E35b); deleted ones stay out.
    if (isTrue(section.is_deleted) && leaveOut(`section:${external}`, section)) continue
    const projectKey = resolveProject(section.project_id)
    if (projectKey === TODOIST_INBOX) {
      // ReaDo's Inbox has no sections: its tasks stay in the Inbox.
      inboxSections += 1
      continue
    }
    const key = `json-section-${external}`
    sections.push({
      key,
      projectKey,
      name: String(section.name ?? `Seção ${index + 1}`).trim() || `Seção ${index + 1}`,
      order: Number(section.section_order ?? section.order ?? index + 1) || index + 1,
      archived: isTrue(section.is_archived)
    })
    sectionByExternal.set(external, key)
  }

  // Reminders by task (plan E35b): relative and absolute; location is out.
  const remindersByItem = new Map<string, Array<{ relativeMinutes: number } | { remindAt: string }>>()
  let locationReminders = 0
  for (const reminder of records(data.reminders)) {
    if (isTrue(reminder.is_deleted)) continue
    const itemId = String(reminder.item_id ?? reminder.task_id ?? '')
    if (!itemId) continue
    const list = remindersByItem.get(itemId) ?? []
    if (reminder.type === 'location') {
      locationReminders += 1
      continue
    }
    const offset = Number(reminder.minute_offset)
    const dueRaw = reminder.due && typeof reminder.due === 'object' ? (reminder.due as Raw).date : undefined
    const instant = typeof dueRaw === 'string' ? new Date(dueRaw) : null
    if (reminder.type === 'relative' && Number.isInteger(offset) && offset >= 0) list.push({ relativeMinutes: offset })
    else if (instant && !Number.isNaN(instant.getTime())) list.push({ remindAt: instant.toISOString() })
    else continue
    remindersByItem.set(itemId, list)
  }
  const projectComments: TodoistProjectComment[] = []
  let missedNotes = 0
  let attachments = 0
  for (const note of records(data.project_notes)) {
    if (isTrue(note.is_deleted)) continue
    // Never put an orphan on the first project or in the Inbox. Files
    // linked from the export aren't local attachments and stay offline.
    const target = String(note.project_id ?? '').trim()
    const projectKey = target ? projectByExternal.get(target) : null
    const content = typeof note.content === 'string' ? note.content.trim() : ''
    if (note.file_attachment || note.attachment) attachments += 1
    if (!projectKey || !content || content.length > LIMITS.comment) {
      missedNotes += 1
      continue
    }
    // A timestamp without a suffix denotes UTC here. Parsing it as local
    // time would give anonymous notes a new identity on another machine.
    const raw = typeof note.posted_at === 'string' ? note.posted_at.trim() : ''
    const stamp = /^(\d{4}-\d\d-\d\d)(?:[T ](\d\d:\d\d(?::\d\d(?:\.\d+)?)?)(Z|[+-]\d\d:?\d\d)?)?$/i.exec(raw)
    const posted = stamp ? Date.parse(stamp[1] + 'T' + (stamp[2] ?? '00:00') + (stamp[3] ?? 'Z')) : NaN
    projectComments.push({
      id: typeof note.id === 'string' || typeof note.id === 'number' ? String(note.id).trim() || null : null,
      projectKey,
      content,
      postedAt: Number.isFinite(posted) ? new Date(posted).toISOString() : null
    })
  }
  if (rawItems.length === 0 && projectComments.length === 0) {
    throw new AppError('todoist.noTasks', 'O JSON não tem tarefas nem comentários de projeto válidos')
  }

  const notesByItem = new Map<string, string[]>()
  for (const note of records(data.notes)) {
    if (isTrue(note.is_deleted)) continue
    const itemId = String(note.item_id ?? note.task_id ?? '')
    const content = String(note.content ?? '').trim()
    if (!itemId || !content) continue
    const list = notesByItem.get(itemId) ?? []
    list.push(content)
    notesByItem.set(itemId, list)
  }

  const tasks: TodoistImportTask[] = []
  const completions: TodoistImportCompletion[] = []
  const keyByExternal = new Map<string, string>()
  const parentByKey = new Map<string, string>()

  for (const [index, item] of rawItems.entries()) {
    const external = String(item.id ?? `task-${index}`)
    if (isTrue(item.is_deleted)) {
      skipped.deleted += 1
      continue
    }
    const container =
      leftOut.get(`project:${String(item.project_id)}`) ??
      (item.section_id ? leftOut.get(`section:${String(item.section_id)}`) : undefined)
    if (container) {
      skipped[container] += 1
      continue
    }
    if (isTrue(item.checked) || isTrue(item.completed) || isTrue(item.is_completed)) {
      // Completed: into the completions history, not as a task (plan E35b).
      const raw = item.completed_at ?? item.date_completed
      const at = typeof raw === 'string' ? new Date(raw) : null
      const content = String(item.content ?? '').trim()
      if (content && at && !Number.isNaN(at.getTime())) {
        completions.push({
          key: `json-done-${external}`,
          content,
          projectKey: resolveProject(item.project_id),
          completedAt: at.toISOString(),
          priority: mapTodoistPriority(item.priority)
        })
      } else skipped.completed += 1
      continue
    }

    const content = String(item.content ?? '').trim()
    if (!content) {
      warnings.push({ code: 'emptyContent', id: external })
      continue
    }

    const due = item.due && typeof item.due === 'object' ? (item.due as Raw) : {}
    const exact =
      parseTodoistDueValue(due.datetime) ??
      parseTodoistDueValue(due.date) ??
      parseTodoistDueValue(item.due_datetime) ??
      parseTodoistDueValue(item.due_date)
    const dueFields: DueFields = isTrue(due.is_recurring)
      ? readDueText(typeof due.string === 'string' ? due.string : '', exact, content, now, warnings, true)
      : { dueDate: exact?.dueDate ?? null, dueDatetime: exact?.dueDatetime ?? null, recurrence: null, dueString: null }

    const labels = (Array.isArray(item.labels) ? item.labels : [])
      .map((label) => labelById.get(String(label)) ?? String(label))
      .filter((label) => label.length > 0)
    // Notes are comments now (plan E35b, decision 11), not the description.
    const notes = notesByItem.get(external) ?? []
    const description = String(item.description ?? '')

    const key = `json-task-${external}`
    tasks.push({
      key,
      content,
      description,
      projectKey: resolveProject(item.project_id),
      sectionKey: item.section_id ? (sectionByExternal.get(String(item.section_id)) ?? null) : null,
      parentKey: null,
      priority: mapTodoistPriority(item.priority),
      ...dueFields,
      deadline: readDeadline(item.deadline),
      ...(item.duration && typeof item.duration === 'object'
        ? readDuration((item.duration as Raw).amount, (item.duration as Raw).unit)
        : { durationAmount: null, durationUnit: null }),
      labels,
      order: Number(item.child_order ?? item.order ?? index + 1) || index + 1,
      comments: notes,
      reminders: remindersByItem.get(external) ?? [],
      dayOrder: Number.isInteger(item.day_order) && (item.day_order as number) >= 0 ? (item.day_order as number) : null,
      dueTimezone: typeof due.timezone === 'string' && due.timezone ? due.timezone : null
    })
    keyByExternal.set(external, key)
    if (item.parent_id !== undefined && item.parent_id !== null && item.parent_id !== '') {
      parentByKey.set(key, String(item.parent_id))
    }
  }

  // Parents resolve after every task is known: a child may come first.
  for (const task of tasks) {
    const parent = parentByKey.get(task.key)
    task.parentKey = parent ? (keyByExternal.get(parent) ?? null) : null
  }

  if (tasks.length === 0 && !projectComments.length) warnings.push({ code: 'noTasks' })
  if (inboxSections > 0) warnings.push({ code: 'inboxSections', count: inboxSections })
  if (missedNotes) warnings.push({ code: 'projectNotes', count: missedNotes })
  if (attachments) warnings.push({ code: 'projectAttachments', count: attachments })

  // Filters as they are: ReaDo reads the original's syntax (plan E22).
  const filters: TodoistImportFilter[] = []
  for (const [index, filter] of records(data.filters).entries()) {
    if (isTrue(filter.is_deleted)) continue
    const name = String(filter.name ?? '').trim()
    const query = String(filter.query ?? '').trim()
    if (!name || !query) continue
    const team = TEAM_TOKENS.exec(query)
    if (team) warnings.push({ code: 'filterUnsupported', filter: name, token: team[1].replace(/\s+/g, ' ').toLowerCase() })
    filters.push({
      key: `json-filter-${String(filter.id ?? name)}`,
      name,
      query,
      color: mapTodoistColor(filter.color),
      order: Number(filter.item_order ?? filter.order ?? index + 1) || index + 1,
      isFavorite: isTrue(filter.is_favorite)
    })
  }
  filters.sort((a, b) => a.order - b.order)
  if (locationReminders > 0) warnings.push({ code: 'locationReminders', count: locationReminders })

  return { source: 'json', projects, sections, labels, filters, tasks, completions, projectComments, skipped, warnings }
}

/** "3 projetos, 2 seções, 40 tarefas, 5 etiquetas" (zero sections/labels left out). */
export function describeTodoistSummary(summary: TodoistImportSummary, t: Translator): string {
  return [
    t('todoistImport.summary.projects', { count: summary.projects }),
    summary.sections > 0 ? t('todoistImport.summary.sections', { count: summary.sections }) : null,
    t('todoistImport.summary.tasks', { count: summary.tasks }),
    summary.labels > 0 ? t('todoistImport.summary.labels', { count: summary.labels }) : null,
    summary.completions ? t('todoistImport.summary.completions', { count: summary.completions }) : null,
    summary.projectComments ? t('todoistImport.summary.projectComments', { count: summary.projectComments }) : null,
    summary.alreadyImported ? t('todoistImport.summary.alreadyImported', { count: summary.alreadyImported }) : null
  ]
    .filter(Boolean)
    .join(', ')
}

/** One line per kind of record left out ("12 tarefas concluídas não importadas"). */
export function describeTodoistSkipped(skipped: TodoistSkipped, t: Translator): string[] {
  return [
    skipped.completed > 0 ? t('todoistImport.skipped.completed', { count: skipped.completed }) : null,
    skipped.deleted > 0 ? t('todoistImport.skipped.deleted', { count: skipped.deleted }) : null,
    skipped.archived > 0 ? t('todoistImport.skipped.archived', { count: skipped.archived }) : null
  ].filter((line): line is string => Boolean(line))
}

export function describeTodoistWarning(warning: TodoistWarning, t: Translator): string {
  switch (warning.code) {
    case 'noteWithoutTask':
      return t('todoistImport.warnings.noteWithoutTask', { line: warning.line })
    case 'unknownType':
      return t('todoistImport.warnings.unknownType', { line: warning.line, type: warning.type })
    case 'dateNotRecognized':
      return t('todoistImport.warnings.dateNotRecognized', { task: warning.task, text: warning.text })
    case 'recurrenceNotRecognized':
      return t('todoistImport.warnings.recurrenceNotRecognized', {
        task: warning.task,
        text: warning.text
      })
    case 'emptyContent':
      return t('todoistImport.warnings.emptyContent', { id: warning.id })
    case 'tooDeep':
      return t('todoistImport.warnings.tooDeep', { task: warning.task })
    case 'noTasks':
      return t('todoistImport.warnings.noTasks')
    case 'inboxSections':
      return t('todoistImport.warnings.inboxSections', { count: warning.count })
    case 'projectTooDeep':
      return t('todoistImport.warnings.projectTooDeep', { project: warning.project })
    case 'viewStyleChanged':
      return t('todoistImport.warnings.viewStyleChanged', { project: warning.project, style: warning.style })
    case 'projectIcon':
      return t('todoistImport.warnings.projectIcon', { project: warning.project })
    case 'projectAttachments':
      return t('todoistImport.warnings.projectAttachments', { count: warning.count })
    case 'projectNotes':
      return t('todoistImport.warnings.projectNotes', { count: warning.count })
    case 'locationReminders':
      return t('todoistImport.warnings.locationReminders', { count: warning.count })
    case 'reminderNeedsTime':
      return t('todoistImport.warnings.reminderNeedsTime', { count: warning.count })
    case 'filterUnsupported':
      return t('todoistImport.warnings.filterUnsupported', { filter: warning.filter, token: warning.token })
  }
}

/**
 * The project name of a file in the Todoist backup .zip: "Name [id].csv"
 * gives "Name" (plan E57). Also used for a single CSV taken from the backup.
 */
export function todoistBackupProjectName(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? fileName
  const name = base.replace(/\.(csv|json)$/i, '').replace(/\s*\[[A-Za-z0-9_-]+\]$/, '').trim()
  return name || base
}

const INBOX_FILE_NAMES = new Set(['inbox', 'caixa de entrada', 'entrada'])

/** The backup's Inbox file, whose tasks go to ReaDo's Inbox (plan E57). */
export function isTodoistInboxFile(fileName: string): boolean {
  return INBOX_FILE_NAMES.has(todoistBackupProjectName(fileName).toLocaleLowerCase('pt-BR'))
}

/**
 * Joins the CSVs of a Todoist backup into one import, so the whole backup
 * goes in one transaction and one undo step (plan E57). Each file's keys get
 * a prefix, as every CSV numbers its own; the Inbox file has no project.
 */
export function mergeTodoistCsvFiles(files: { name: string; data: TodoistImportData }[]): TodoistImportData {
  const merged: TodoistImportData = {
    source: 'csv',
    projects: [],
    sections: [],
    tasks: [],
    skipped: { completed: 0, deleted: 0, archived: 0 },
    warnings: []
  }
  files.forEach(({ name, data }, index) => {
    const prefix = `f${index + 1}:`
    const key = (value: string): string => prefix + value
    const inbox = isTodoistInboxFile(name)
    const projectKey = (value: string): string => (inbox ? TODOIST_INBOX : key(value))
    if (!inbox) {
      for (const project of data.projects) {
        merged.projects.push({
          ...project,
          key: key(project.key),
          parentKey: project.parentKey ? key(project.parentKey) : project.parentKey
        })
      }
      for (const section of data.sections) {
        merged.sections.push({ ...section, key: key(section.key), projectKey: key(section.projectKey) })
      }
    } else if (data.sections.length > 0) {
      merged.warnings.push({ code: 'inboxSections', count: data.sections.length })
    }
    for (const task of data.tasks) {
      merged.tasks.push({
        ...task,
        key: key(task.key),
        projectKey: projectKey(task.projectKey),
        sectionKey: inbox || !task.sectionKey ? null : key(task.sectionKey),
        parentKey: task.parentKey ? key(task.parentKey) : null
      })
    }
    merged.skipped.completed += data.skipped.completed
    merged.skipped.deleted += data.skipped.deleted
    merged.skipped.archived += data.skipped.archived
    merged.warnings.push(...data.warnings.filter((warning) => warning.code !== 'noTasks'))
  })
  if (merged.tasks.length === 0) merged.warnings.push({ code: 'noTasks' })
  return merged
}
