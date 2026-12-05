import { writeFileSync } from 'node:fs'

interface PerformanceOptions {
  /** All tasks (10 000 in the suite). */
  count: number
  projects?: number
  /** Tasks in the Inbox, plain: the list measurements (drag, undo, load more) use them. */
  inbox?: number
  /** Open tasks of "Projeto de performance 01": the bulk measurement selects them all. */
  bulkProject?: number
  now?: Date
}

const BASE_DATE = '2026-01-01T00:00:00.000Z'
const LABELS = 30
const SECTIONS_PER_PROJECT = 3
const COMMENTS = 2_000
const COMPLETIONS = 5_000
const REMINDERS = 500

const pad = (value: number, size: number): string => String(value).padStart(size, '0')
const dayKey = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`
const addDays = (date: Date, days: number): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)

/** Query shapes people use (plan E36h): keywords, labels, projects, combinations. */
const FILTER_QUERIES = [
  'hoje',
  'atrasadas',
  'amanhã',
  'p1',
  'p2',
  'p3',
  'sem data',
  'próximos 7 dias',
  'esta semana',
  '@etiqueta-05',
  '@etiqueta-02 & p2',
  '!@etiqueta-01 & p1',
  'hoje | amanhã',
  'atrasadas & p1',
  '@etiqueta-10 | @etiqueta-11',
  '#"Projeto de performance 03"',
  '#"Projeto de performance 07" & hoje',
  'search: relatório',
  'recurring',
  'overdue & @etiqueta-03'
]

/**
 * A ReaDo backup (format 2) shaped like a heavy real user (plan E36h): the
 * packaged app imports it before launch, so the measurements go through the
 * real SQLite and renderer paths.
 *
 * - the first `inbox` tasks are plain Inbox tasks (perf-task-00000…);
 * - "Projeto de performance 01" has `bulkProject` open top-level tasks;
 * - the other projects have sections, subtasks (2 under every 5th task),
 *   labels, dates from −30 to +60 days (a third with a time), recurring
 *   and completed tasks;
 * - 20 filters, 2 000 comments, 5 000 completions in the history and 500
 *   future reminders (none goes off at startup).
 *
 * Every task keeps the content "Tarefa de performance NNNNN …", so the
 * search measurement finds the last one wherever it lives.
 */
export function writePerformanceBackup(
  filePath: string,
  { count, projects = 20, inbox = 4_000, bulkProject = 500, now = new Date() }: PerformanceOptions
): void {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const projectId = (index: number): string => `perf-project-${pad(index + 1, 2)}`

  const projectRows = Array.from({ length: projects }, (_, index) => ({
    id: projectId(index),
    name: `Projeto de performance ${pad(index + 1, 2)}`,
    color: 'charcoal',
    parent_id: null,
    child_order: index + 1,
    is_favorite: index < 3 ? 1 : 0,
    view_style: 'list',
    created_at: BASE_DATE,
    updated_at: BASE_DATE,
    deleted_at: null,
    archived_at: null
  }))

  const sectionRows = projectRows.slice(1).flatMap((project, projectIndex) =>
    Array.from({ length: SECTIONS_PER_PROJECT }, (_, index) => ({
      id: `perf-section-${pad(projectIndex + 2, 2)}-${index + 1}`,
      project_id: project.id,
      name: `Seção ${index + 1}`,
      section_order: index + 1,
      created_at: BASE_DATE,
      updated_at: BASE_DATE,
      deleted_at: null
    }))
  )

  const labelRows = Array.from({ length: LABELS }, (_, index) => ({
    id: `perf-label-${pad(index + 1, 2)}`,
    name: `etiqueta-${pad(index + 1, 2)}`,
    color: 'charcoal',
    is_favorite: 0,
    label_order: index + 1,
    created_at: BASE_DATE,
    updated_at: BASE_DATE,
    deleted_at: null
  }))

  const filterRows = FILTER_QUERIES.map((query, index) => ({
    id: `perf-filter-${pad(index + 1, 2)}`,
    name: `Filtro ${pad(index + 1, 2)}`,
    query,
    color: 'charcoal',
    filter_order: index + 1,
    is_favorite: 0,
    created_at: BASE_DATE,
    updated_at: BASE_DATE,
    deleted_at: null
  }))

  const taskRows: Array<Record<string, unknown>> = []
  const taskLabelRows: Array<{ task_id: string; label_id: string }> = []
  const projectTaskIds: string[] = []
  interface ParentTask {
    id: string
    project: number
    section: string | null
  }
  let parent: ParentTask | null = null

  for (let index = 0; index < count; index += 1) {
    const number = pad(index, 5)
    const id = `perf-task-${number}`
    const base = {
      id,
      content: `Tarefa de performance ${number} ${index % 10 === 0 ? 'relatório' : 'rotina'}`,
      description: index % 100 === 0 ? `Descrição de carga ${number}` : '',
      priority: (index % 4) + 1,
      due_timezone: null,
      due_string: null,
      recurrence_mode: 'due',
      // Some tasks already placed in their day (v12, plan E17b), so the
      // Hoje/Em breve sort runs on mixed data.
      day_order: index % 3 === 0 ? (index % 50) + 1 : null,
      created_at: BASE_DATE,
      updated_at: BASE_DATE,
      deleted_at: null,
      archived_at: null
    }

    if (index < inbox) {
      taskRows.push({
        ...base,
        project_id: null,
        section_id: null,
        parent_id: null,
        due_date: null,
        due_datetime: null,
        is_recurring: 0,
        recurrence: null,
        child_order: index + 1,
        is_completed: 0,
        completed_at: null
      })
      continue
    }

    if (index < inbox + bulkProject) {
      taskRows.push({
        ...base,
        project_id: projectId(0),
        section_id: null,
        parent_id: null,
        due_date: null,
        due_datetime: null,
        is_recurring: 0,
        recurrence: null,
        child_order: index - inbox + 1,
        is_completed: 0,
        completed_at: null
      })
      continue
    }

    // The other projects: realistic variety.
    const local = index - inbox - bulkProject
    const isParent = local % 5 === 0
    // Subtasks live where their parent lives.
    // (the loop assigns `parent` below: read it as its declared type)
    const childOf: ParentTask | null = !isParent && local % 5 <= 2 ? (parent as ParentTask | null) : null
    const project: number = childOf ? childOf.project : 1 + (local % (projects - 1))
    const section: string | null = childOf
      ? childOf.section
      : local % 4 === 3
        ? null
        : `perf-section-${pad(project + 1, 2)}-${(local % 4) + 1}`
    const due = addDays(today, (local % 91) - 30)
    const withTime = local % 3 === 0
    const recurring = local % 18 === 0
    const completed = !recurring && local % 25 === 7
    const dueDatetime = withTime
      ? new Date(due.getFullYear(), due.getMonth(), due.getDate(), 9 + (local % 10), 0).toISOString()
      : null

    taskRows.push({
      ...base,
      project_id: projectId(project),
      section_id: section,
      parent_id: childOf ? childOf.id : null,
      due_date: dayKey(due),
      due_datetime: dueDatetime,
      is_recurring: recurring ? 1 : 0,
      recurrence: recurring ? (local % 36 === 0 ? 'FREQ=DAILY' : 'FREQ=WEEKLY;BYDAY=MO') : null,
      child_order: local + 1,
      is_completed: completed ? 1 : 0,
      completed_at: completed ? new Date(today.getTime() - (local % 30) * 86_400_000).toISOString() : null
    })
    if (isParent) parent = { id, project, section }
    projectTaskIds.push(id)
    if (local % 3 === 0) taskLabelRows.push({ task_id: id, label_id: `perf-label-${pad((local % LABELS) + 1, 2)}` })
    if (local % 7 === 0) {
      taskLabelRows.push({ task_id: id, label_id: `perf-label-${pad(((local + 11) % LABELS) + 1, 2)}` })
    }
  }

  const commentRows = Array.from({ length: Math.min(COMMENTS, projectTaskIds.length) }, (_, index) => ({
    id: `perf-comment-${pad(index, 5)}`,
    task_id: projectTaskIds[(index * 2) % projectTaskIds.length],
    content: `Comentário de carga ${index}`,
    posted_at: BASE_DATE,
    updated_at: BASE_DATE,
    deleted_at: null
  }))

  const completionRows = Array.from({ length: COMPLETIONS }, (_, index) => {
    const day = addDays(today, -(index % 120))
    const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 8 + (index % 12), 0)
    return {
      id: `perf-completion-${pad(index, 5)}`,
      task_id: projectTaskIds[index % projectTaskIds.length] ?? `perf-task-${pad(index, 5)}`,
      project_id: projectId(1 + (index % (projects - 1))),
      content: `Conclusão de carga ${index}`,
      priority: (index % 4) + 1,
      due_date: dayKey(day),
      is_recurring: index % 9 === 0 ? 1 : 0,
      completed_at: at.toISOString(),
      completed_day: dayKey(day)
    }
  })

  const reminderRows = Array.from({ length: Math.min(REMINDERS, projectTaskIds.length) }, (_, index) => {
    const day = addDays(today, 1 + (index % 60))
    return {
      id: `perf-reminder-${pad(index, 4)}`,
      task_id: projectTaskIds[(index * 7) % projectTaskIds.length],
      remind_at: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 8, 30).toISOString(),
      created_at: BASE_DATE,
      fired_at: null
    }
  })

  const backup = {
    formatVersion: 2,
    schemaVersion: 11,
    appVersion: '0.4.0',
    exportedAt: BASE_DATE,
    tables: {
      projects: projectRows,
      sections: sectionRows,
      labels: labelRows,
      filters: filterRows,
      templates: [],
      tasks: taskRows,
      task_labels: taskLabelRows,
      comments: commentRows,
      attachments: [],
      reminders: reminderRows,
      task_completions: completionRows,
      settings: []
    },
    files: {}
  }

  writeFileSync(filePath, JSON.stringify(backup), 'utf8')
}
