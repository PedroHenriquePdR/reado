import { formatDateKey } from './date'
import type { Priority } from './types'

export interface TodoistImportProject {
  key: string
  name: string
  color: string
  order: number
}

export interface TodoistImportSection {
  key: string
  projectKey: string
  name: string
  order: number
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
  labels: string[]
  order: number
  completed: boolean
}

export interface TodoistImportData {
  source: 'csv' | 'json'
  projects: TodoistImportProject[]
  sections: TodoistImportSection[]
  tasks: TodoistImportTask[]
  warnings: string[]
}

export interface TodoistImportSummary {
  projects: number
  sections: number
  tasks: number
  labels: number
  warnings: string[]
}

const COLOR_MAP: Record<string, string> = {
  charcoal: 'charcoal',
  grey: 'charcoal',
  gray: 'charcoal',
  red: 'red',
  berry_red: 'red',
  orange: 'orange',
  yellow: 'yellow',
  olive: 'olive',
  green: 'green',
  mint: 'teal',
  teal: 'teal',
  sky_blue: 'sky',
  light_blue: 'blue',
  blue: 'blue',
  grape: 'grape',
  violet: 'violet',
  lavender: 'violet',
  magenta: 'magenta',
  salmon: 'salmon',
  peach: 'peach',
  taupe: 'charcoal'
}

export function mapTodoistColor(value: unknown): string {
  if (typeof value !== 'string') return 'charcoal'
  return COLOR_MAP[value.toLowerCase()] ?? 'charcoal'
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

function parseDateValue(value: string): {
  dueDate: string | null
  dueDatetime: string | null
} {
  const text = value.trim()
  if (!text) return { dueDate: null, dueDatetime: null }
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return { dueDate: text, dueDatetime: null }
  }
  const date = new Date(text)
  if (!Number.isNaN(date.getTime())) {
    return { dueDate: formatDateKey(date), dueDatetime: date.toISOString() }
  }
  return { dueDate: null, dueDatetime: null }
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

export function parseTodoistCsv(text: string, projectName?: string): TodoistImportData {
  const rows = parseCsv(text.replace(/^\uFEFF/, ''))
  if (rows.length === 0) throw new Error('CSV vazio')

  const header = rows[0].map((cell) => cell.trim().toUpperCase())
  const index = (name: string): number => header.indexOf(name)
  const typeIndex = index('TYPE')
  const contentIndex = index('CONTENT')
  const descriptionIndex = index('DESCRIPTION')
  const priorityIndex = index('PRIORITY')
  const indentIndex = index('INDENT')
  const dateIndex = index('DATE')

  if (contentIndex < 0) throw new Error('CSV sem coluna CONTENT')

  const warnings: string[] = []
  const projectKey = 'csv-project'
  const project: TodoistImportProject = {
    key: projectKey,
    name: projectName?.trim() || 'Importado do Todoist',
    color: 'charcoal',
    order: 1
  }

  const sections: TodoistImportSection[] = []
  const tasks: TodoistImportTask[] = []
  const taskDescriptions = new Map<string, string>()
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

    if (type === 'note') {
      if (!lastTaskKey) {
        warnings.push(`Nota ignorada sem tarefa anterior: ${content}`)
        continue
      }
      const previous = taskDescriptions.get(lastTaskKey) ?? ''
      taskDescriptions.set(lastTaskKey, previous ? `${previous}\n\n${content}` : content)
      continue
    }

    if (type !== 'task') {
      warnings.push(`Linha ${rowIndex + 1}: tipo desconhecido “${type}”`)
      continue
    }

    const indentRaw = indentIndex >= 0 ? Number(row[indentIndex]) : 1
    const indent = Number.isFinite(indentRaw) ? Math.max(1, indentRaw) : 1
    const key = `csv-task-${tasks.length + 1}`
    const parentKey = indent > 1 ? (stack[indent - 2] ?? null) : null
    const parent = parentKey ? tasks.find((task) => task.key === parentKey) : undefined
    const sectionKey = parent ? parent.sectionKey : currentSectionKey
    const due = parseDateValue(dateIndex >= 0 ? (row[dateIndex] ?? '') : '')
    const description = descriptionIndex >= 0 ? (row[descriptionIndex] ?? '') : ''

    tasks.push({
      key,
      content,
      description,
      projectKey,
      sectionKey,
      parentKey,
      priority: mapTodoistPriority(priorityIndex >= 0 ? row[priorityIndex] : 1),
      dueDate: due.dueDate,
      dueDatetime: due.dueDatetime,
      labels: [],
      order: tasks.length + 1,
      completed: false
    })

    stack[indent - 1] = key
    stack.length = indent
    lastTaskKey = key
  }

  for (const task of tasks) {
    const note = taskDescriptions.get(task.key)
    if (note) {
      task.description = task.description ? `${task.description}\n\n${note}` : note
    }
  }

  if (tasks.length === 0) warnings.push('Nenhuma tarefa encontrada no CSV')

  return {
    source: 'csv',
    projects: [project],
    sections,
    tasks,
    warnings
  }
}

export function parseTodoistJson(text: string): TodoistImportData {
  const data = JSON.parse(text) as Record<string, unknown>
  const warnings: string[] = []

  const rawProjects = Array.isArray(data.projects) ? data.projects : []
  const rawSections = Array.isArray(data.sections) ? data.sections : []
  const rawItems = Array.isArray(data.items)
    ? data.items
    : Array.isArray(data.tasks)
      ? data.tasks
      : []
  const rawLabels = Array.isArray(data.labels) ? data.labels : []
  const rawNotes = Array.isArray(data.notes) ? data.notes : []

  if (rawItems.length === 0) throw new Error('JSON sem tarefas (items/tasks)')

  const projects: TodoistImportProject[] = []
  const projectByExternal = new Map<string, string>()
  let defaultProjectKey: string | null = null

  for (const [index, raw] of rawProjects.entries()) {
    const item = raw as Record<string, unknown>
    const external = String(item.id ?? `project-${index}`)
    const key = `json-project-${external}`
    projects.push({
      key,
      name: String(item.name ?? `Projeto ${index + 1}`).trim() || `Projeto ${index + 1}`,
      color: mapTodoistColor(item.color),
      order: Number(item.child_order ?? index + 1) || index + 1
    })
    projectByExternal.set(external, key)
  }

  if (projects.length === 0) {
    defaultProjectKey = 'json-project-default'
    projects.push({
      key: defaultProjectKey,
      name: 'Importado do Todoist',
      color: 'charcoal',
      order: 1
    })
  }

  const resolveProject = (external: unknown): string => {
    const key = projectByExternal.get(String(external))
    if (key) return key
    if (defaultProjectKey) return defaultProjectKey
    const fallback = projects[0].key
    defaultProjectKey = fallback
    projectByExternal.set(String(external), fallback)
    return fallback
  }

  const labelById = new Map<string, string>()
  for (const raw of rawLabels) {
    const label = raw as Record<string, unknown>
    const id = String(label.id ?? label.name ?? '')
    if (!id) continue
    labelById.set(id, String(label.name ?? id))
  }

  const sections: TodoistImportSection[] = []
  const sectionByExternal = new Map<string, string>()
  for (const [index, raw] of rawSections.entries()) {
    const section = raw as Record<string, unknown>
    const external = String(section.id ?? `section-${index}`)
    const key = `json-section-${external}`
    sections.push({
      key,
      projectKey: resolveProject(section.project_id),
      name: String(section.name ?? `Seção ${index + 1}`).trim() || `Seção ${index + 1}`,
      order: Number(section.section_order ?? index + 1) || index + 1
    })
    sectionByExternal.set(external, key)
  }

  const notesByItem = new Map<string, string[]>()
  for (const raw of rawNotes) {
    const note = raw as Record<string, unknown>
    const itemId = String(note.item_id ?? '')
    if (!itemId) continue
    const content = String(note.content ?? '').trim()
    if (!content) continue
    const list = notesByItem.get(itemId) ?? []
    list.push(content)
    notesByItem.set(itemId, list)
  }

  const tasks: TodoistImportTask[] = []
  const taskByExternal = new Map<string, string>()

  for (const [index, raw] of rawItems.entries()) {
    const item = raw as Record<string, unknown>
    const external = String(item.id ?? `task-${index}`)
    const key = `json-task-${external}`
    const completed =
      item.checked === true ||
      item.checked === 1 ||
      item.completed === true ||
      item.completed === 1
    if (completed) {
      warnings.push(`Tarefa concluída ignorada: ${String(item.content ?? '')}`)
      continue
    }

    const due = (item.due ?? {}) as Record<string, unknown>
    let dueDate = typeof due.date === 'string' ? due.date : null
    let dueDatetime: string | null = null
    if (typeof due.datetime === 'string') {
      const parsed = new Date(due.datetime)
      if (!Number.isNaN(parsed.getTime())) {
        dueDatetime = parsed.toISOString()
        dueDate = dueDate ?? formatDateKey(parsed)
      }
    }
    if (!dueDate && typeof item.due_date === 'string') dueDate = item.due_date
    if (!dueDatetime && typeof item.due_datetime === 'string') {
      const parsed = new Date(item.due_datetime)
      if (!Number.isNaN(parsed.getTime())) {
        dueDatetime = parsed.toISOString()
        dueDate = dueDate ?? formatDateKey(parsed)
      }
    }
    if (due.is_recurring === true) {
      warnings.push(`Recorrência não importada para: ${String(item.content ?? '')}`)
    }

    const externalLabels = Array.isArray(item.labels) ? item.labels : []
    const labels = externalLabels
      .map((label) => labelById.get(String(label)) ?? String(label))
      .filter((label) => label.length > 0)

    const task: TodoistImportTask = {
      key,
      content: String(item.content ?? '').trim(),
      description: String(item.description ?? ''),
      projectKey: resolveProject(item.project_id),
      sectionKey: item.section_id
        ? (sectionByExternal.get(String(item.section_id)) ?? null)
        : null,
      parentKey: item.parent_id
        ? (taskByExternal.get(String(item.parent_id)) ?? null)
        : null,
      priority: mapTodoistPriority(item.priority),
      dueDate,
      dueDatetime,
      labels,
      order: Number(item.child_order ?? index + 1) || index + 1,
      completed: false
    }

    const notes = notesByItem.get(external)
    if (notes && notes.length > 0) {
      const extra = notes.join('\n\n')
      task.description = task.description ? `${task.description}\n\n${extra}` : extra
    }

    if (!task.content) {
      warnings.push(`Tarefa sem conteúdo ignorada (${external})`)
      continue
    }

    tasks.push(task)
    taskByExternal.set(external, key)
  }

  // A second pass resolves parent IDs that appear after their child.
  for (const task of tasks) {
    const external = task.key.replace('json-task-', '')
    const raw = rawItems.find((item) => String((item as Record<string, unknown>).id) === external)
    if (!raw) continue
    const parentId = (raw as Record<string, unknown>).parent_id
    if (parentId) {
      task.parentKey = taskByExternal.get(String(parentId)) ?? null
    }
  }

  if (tasks.length === 0) warnings.push('Nenhuma tarefa importável encontrada no JSON')

  return {
    source: 'json',
    projects,
    sections,
    tasks,
    warnings
  }
}
