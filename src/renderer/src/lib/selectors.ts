import { addDays, formatDateKey, parseDateKey } from '@shared/date'
import type {
  ActiveView,
  CompletionRecord,
  Filter,
  Label,
  Project,
  Section,
  Task
} from '@shared/types'
import { buildProjectRows } from '@shared/project-tree'
import {
  DEFAULT_VIEW_OPTIONS,
  compareDayOrder,
  taskComparator,
  type GroupBy,
  type ViewOptions,
  hasViewFilter,
  matchesViewFilter
} from '@shared/view-options'
import { formatFilterIssue, runFilter, type FilterIssue } from './filter'
import { completedDateKey, formatGroupTitle, taskDueDateKey } from './format'
import { isCalendarDay } from './calendarGrid'
import { uiT } from './locale'


export interface TaskNode extends Task {
  children: TaskNode[]
}

export interface ViewGroup {
  id: string
  title: string
  tasks: TaskNode[]
  sectionId?: string | null
  projectId?: string | null
  /** Day groups (Hoje, Em breve): dropping a task here reschedules it (E12b). */
  dueDate?: string
  /** The overdue group offers "Reagendar" (E12a). */
  kind?: 'overdue'
}

/** Days the Upcoming view always shows, empty or not (plan E23b). */
export const UPCOMING_DAYS = 14

export interface ViewData {
  title: string
  groups: ViewGroup[]
  completed: TaskNode[]
  /** All completed tasks of the view (the list shows `completedLimit`). */
  completedTotal?: number
  totalOpen: number
  project?: Project
  label?: Label
  filter?: Filter
  filterError?: FilterIssue | null
  /** The query runs, but part of it cannot match (unknown label, prefix…). */
  filterWarnings?: FilterIssue[]
  emptyTitle: string
  emptyDescription: string
  /** Hoje only: recurring tasks completed today (they advanced, so they are not in `completed`). */
  completedRecurring?: CompletionRecord[]
}

export interface ViewSource {
  tasks: Task[]
  projects: Project[]
  sections: Section[]
  labels: Label[]
  filters: Filter[]
  recurringCompletedToday?: CompletionRecord[]
  /** Calendar week of "esta semana" in filters (default monday). */
  startOfWeek?: 'monday' | 'sunday'
  /** How many completed tasks to show ("Mostrar mais" adds 50, E32.8). */
  completedLimit?: number
  /** Sort and group options of the view being built (plan E17a). */
  viewOptions?: ViewOptions
  /** The last day of the current page, independently of the week being browsed. */
  upcomingUntil?: string
  /** Keep an open composer mounted even if its day is outside the current page. */
  upcomingDrafts?: readonly string[]
}

export function compareTasks(a: Task, b: Task): number {
  if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1
  if (a.childOrder !== b.childOrder) return a.childOrder - b.childOrder
  return a.createdAt.localeCompare(b.createdAt)
}

/**
 * Nodes by task object: when a task (merged by identity, E36e) and its
 * subtasks did not change, the tree gives back the same node, and memoized
 * rows skip their render.
 */
const nodeCache = new WeakMap<Task, TaskNode>()

function sameNodes(a: readonly TaskNode[], b: readonly TaskNode[]): boolean {
  return a.length === b.length && a.every((node, index) => node === b[index])
}

export type TaskCompare = (a: Task, b: Task) => number

export function buildTaskTree(tasks: Task[], compare: TaskCompare = compareTasks): TaskNode[] {
  const ids = new Set(tasks.map((task) => task.id))
  const children = new Map<string, Task[]>()
  const roots: Task[] = []

  for (const task of tasks) {
    if (task.parentId && ids.has(task.parentId)) {
      const list = children.get(task.parentId) ?? []
      list.push(task)
      children.set(task.parentId, list)
    } else {
      roots.push(task)
    }
  }

  // `visited` guards against parent_id cycles (possible in imported data):
  // without it a cycle recursed forever, and its tasks never reached a root.
  const visited = new Set<string>()
  const toNode = (task: Task): TaskNode => {
    visited.add(task.id)
    const kids = (children.get(task.id) ?? []).sort(compare)
    const childNodes = kids.flatMap((child) => (visited.has(child.id) ? [] : [toNode(child)]))
    const cached = nodeCache.get(task)
    if (cached && sameNodes(cached.children, childNodes)) return cached
    const node: TaskNode = { ...task, children: childNodes }
    nodeCache.set(task, node)
    return node
  }

  const tree = roots.sort(compare).map(toNode)
  const unreached = tasks.filter((task) => !visited.has(task.id))
  if (unreached.length > 0) {
    for (const task of unreached.sort(compare)) {
      if (!visited.has(task.id)) tree.push(toNode(task))
    }
  }
  return tree
}

export function flattenTree(nodes: TaskNode[]): TaskNode[] {
  return nodes.flatMap((node) => [node, ...flattenTree(node.children)])
}

function openTasks(tasks: Task[]): Task[] {
  return tasks.filter((task) => !task.isCompleted)
}

export const COMPLETED_PAGE = 50

function completedTasks(tasks: Task[], limit = COMPLETED_PAGE): Task[] {
  return tasks
    .filter((task) => task.isCompleted)
    .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
    .slice(0, limit)
}

function recentCompleted(tasks: Task[], todayKey: string): Task[] {
  return tasks.filter((task) => {
    if (!task.isCompleted) return false
    if (completedDateKey(task) === todayKey) return true
    return taskDueDateKey(task) === todayKey
  })
}

/**
 * Recurring tasks completed on `dayKey` whose task advanced and is still in
 * the list. A series that ended shows the completed task itself, and a task
 * deleted or archived since then is left out (plan E7e).
 */
export function recurringCompletedOn(source: ViewSource, dayKey: string): CompletionRecord[] {
  const active = new Set(source.tasks.filter((task) => !task.isCompleted).map((task) => task.id))
  return (source.recurringCompletedToday ?? []).filter(
    (record) => record.completedDay === dayKey && active.has(record.taskId)
  )
}


/**
 * Groups of a view regrouped by `groupBy` (plan E17a). Only top-level tasks
 * are bucketed; subtasks stay under their parent. A task with several
 * labels goes to its first one, so each row exists once.
 */
function regroup(
  open: Task[],
  groupBy: Exclude<GroupBy, 'default'>,
  compare: TaskCompare,
  source: ViewSource,
  todayKey: string,
  container: Pick<ViewGroup, 'projectId' | 'sectionId'>
): ViewGroup[] {
  const roots = buildTaskTree(open, compare)
  if (roots.length === 0) return []
  if (groupBy === 'none') return [{ id: 'all', title: '', tasks: roots, ...container }]

  const buckets = new Map<string, { title: string; rank: string; tasks: TaskNode[] }>()
  const add = (id: string, title: string, rank: string, node: TaskNode): void => {
    const bucket = buckets.get(id) ?? { title, rank, tasks: [] }
    bucket.tasks.push(node)
    buckets.set(id, bucket)
  }
  const projectRank = new Map(
    buildProjectRows(source.projects).map((row, index) => [row.node.id, index])
  )
  const labelRank = new Map(source.labels.map((label, index) => [label.id, index]))
  const pad = (value: number): string => String(value).padStart(6, '0')

  for (const node of roots) {
    if (groupBy === 'dueDate') {
      const key = taskDueDateKey(node)
      if (key === null) add('nodate', uiT()('views.noDate'), '3', node)
      else if (key < todayKey) add('overdue', uiT()('views.overdue'), '0', node)
      else add(`date:${key}`, formatGroupTitle(key, todayKey), `1${key}`, node)
    } else if (groupBy === 'deadline') {
      // Plan E42e: past deadlines first, then each day, the ones without last.
      const key = node.deadline ?? null
      if (key === null) add('deadline:none', uiT()('views.noDeadline'), '3', node)
      else if (key < todayKey) add('deadline:overdue', uiT()('views.deadlineOverdue'), '0', node)
      else add(`deadline:${key}`, formatGroupTitle(key, todayKey), `1${key}`, node)
    } else if (groupBy === 'createdAt') {
      // Plan E44d: by the day the task was added, the newest first.
      const key = formatDateKey(new Date(node.createdAt))
      add(`created:${key}`, formatGroupTitle(key, todayKey), `1${String(99_999_999 - Number(key.replace(/-/g, '')))}`, node)
    } else if (groupBy === 'priority') {
      add(`priority:${node.priority}`, uiT()('taskMenu.priorityItem', { priority: node.priority }), String(node.priority), node)
    } else if (groupBy === 'project') {
      const project = node.projectId
        ? source.projects.find((item) => item.id === node.projectId)
        : undefined
      if (!project) add('project:inbox', uiT()('sidebar.inbox'), '0', node)
      else add(`project:${project.id}`, project.name, `1${pad(projectRank.get(project.id) ?? 0)}`, node)
    } else {
      const first = node.labelIds
        .filter((id) => labelRank.has(id))
        .sort((a, b) => (labelRank.get(a) ?? 0) - (labelRank.get(b) ?? 0))[0]
      const label = first ? source.labels.find((item) => item.id === first) : undefined
      if (!label) add('label:none', uiT()('views.noLabel'), '2', node)
      else add(`label:${label.id}`, label.name, `1${pad(labelRank.get(label.id) ?? 0)}`, node)
    }
  }
  return [...buckets.entries()]
    .sort(([, a], [, b]) => a.rank.localeCompare(b.rank))
    .map(([id, bucket]) => ({ id, title: bucket.title, tasks: bucket.tasks, ...container }))
}

/**
 * Data of a view with the original's view options (plan E44): "Filtrar por"
 * keeps only the matching tasks, and "Tarefas concluídas" shows the
 * completed ones in their place (end of their group, or under their parent)
 * instead of in a list of their own; off, they are not shown, as in the
 * original. Recurring tasks completed today keep their own list in Hoje.
 */
export function buildViewData(source: ViewSource, view: ActiveView, now = new Date()): ViewData {
  const options = source.viewOptions ?? DEFAULT_VIEW_OPTIONS
  const filter = options.filterBy ?? {}
  const filtered = hasViewFilter(filter)
    ? {
        ...source,
        tasks: source.tasks.filter((task) =>
          matchesViewFilter(task, filter, { now, startOfWeek: source.startOfWeek ?? 'monday' })
        )
      }
    : source
  const data = buildBaseViewData(filtered, view, now)
  if (!options.showCompleted) {
    return { ...data, completed: [], completedTotal: 0, completedRecurring: [] }
  }
  return { ...data, groups: placeCompleted(data.groups, data.completed, view), completed: [], completedTotal: 0 }
}

/** Puts completed tasks under their open parent, else at the end of their group. */
function placeCompleted(groups: ViewGroup[], completed: TaskNode[], view: ActiveView): ViewGroup[] {
  if (completed.length === 0) return groups
  const result = groups.map((group) => ({ ...group, tasks: [...group.tasks] }))
  const nodes = new Map<string, TaskNode>()
  const walk = (list: TaskNode[]): void => {
    for (const node of list) {
      nodes.set(node.id, node)
      walk(node.children)
    }
  }
  for (const group of result) walk(group.tasks)
  for (const node of completed) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined
    if (parent) {
      parent.children = [...parent.children, node]
      continue
    }
    const home =
      (view.type === 'project' && result.find((group) => group.sectionId === node.sectionId && group.id !== 'overdue')) ||
      result.find((group) => group.id === 'today') ||
      result[result.length - 1]
    if (home && !(view.type === 'today' && home.kind === 'overdue')) home.tasks.push(node)
    else result.push({ id: 'completed', title: '', tasks: [node] })
  }
  return result
}

function buildBaseViewData(
  source: ViewSource,
  view: ActiveView,
  now = new Date()
): ViewData {
  const todayKey = formatDateKey(now)
  const options = source.viewOptions ?? DEFAULT_VIEW_OPTIONS
  const projectRank = new Map(buildProjectRows(source.projects).map((row, index) => [row.node.id, index]))
  const sorted = options.sortBy !== 'manual' ? taskComparator(options, undefined, projectRank) : null
  // Hoje and each day of Em breve keep their own manual order (E17b).
  const compare: TaskCompare =
    sorted ?? (view.type === 'today' || view.type === 'upcoming' ? compareDayOrder : compareTasks)
  const grouped = options.groupBy !== 'default' ? options.groupBy : null

  if (view.type === 'inbox') {
    const scoped = source.tasks.filter((task) => task.projectId === null)
    const open = openTasks(scoped)
    return {
      title: uiT()('sidebar.inbox'),
      groups: grouped
        ? regroup(open, grouped, compare, source, todayKey, {})
        : open.length > 0
          ? [{ id: 'inbox', title: '', tasks: buildTaskTree(open, compare) }]
          : [],
      completed: buildTaskTree(completedTasks(scoped, source.completedLimit)),
      completedTotal: scoped.filter((task) => task.isCompleted).length,
      totalOpen: open.length,
      emptyTitle: uiT()('views.inboxEmpty'),
      emptyDescription: uiT()('views.inboxEmptyDescription')
    }
  }

  if (view.type === 'today') {
    const scheduled = source.tasks.filter((task) => {
      const key = taskDueDateKey(task)
      return key !== null && key <= todayKey
    })
    const open = openTasks(scheduled)
    const overdue = open.filter((task) => (taskDueDateKey(task) ?? '') < todayKey)
    const today = open.filter((task) => taskDueDateKey(task) === todayKey)
    const groups: ViewGroup[] = grouped ? regroup(open, grouped, compare, source, todayKey, {}) : []
    if (!grouped && overdue.length > 0) {
      groups.push({
        id: 'overdue',
        title: uiT()('views.overdue'),
        tasks: buildTaskTree(overdue, compare),
        kind: 'overdue'
      })
    }
    if (!grouped && today.length > 0) {
      groups.push({ id: 'today', title: formatGroupTitle(todayKey, todayKey), tasks: buildTaskTree(today, compare), dueDate: todayKey })
    }

    return {
      title: uiT()('sidebar.today'),
      groups,
      completed: buildTaskTree(recentCompleted(source.tasks, todayKey)),
      completedRecurring: recurringCompletedOn(source, todayKey),
      totalOpen: open.length,
      emptyTitle: uiT()('views.todayEmpty'),
      emptyDescription: uiT()('views.todayEmptyDescription')
    }
  }

  if (view.type === 'upcoming') {
    const upcoming = openTasks(
      source.tasks.filter((task) => {
        const key = taskDueDateKey(task)
        return key !== null && key > todayKey
      })
    )
    const byDate = new Map<string, Task[]>()
    const invalid: Task[] = []
    for (const task of upcoming) {
      const key = taskDueDateKey(task)
      if (!key) continue
      if (!isCalendarDay(key)) {
        invalid.push(task)
        continue
      }
      const list = byDate.get(key) ?? []
      list.push(task)
      byDate.set(key, list)
    }
    // Always include the first fortnight (E23b). Keep ten further weeks
    // around the destination, not every empty date from today to a distant
    // task. Days with real tasks are retained regardless of the page.
    const addEmpty = (date: Date) => {
      const key = formatDateKey(date)
      if (key.length === 10 && key > todayKey && !byDate.has(key)) byDate.set(key, [])
    }
    for (let offset = 1; offset <= UPCOMING_DAYS; offset++) addEmpty(addDays(now, offset))
    for (const day of source.upcomingDrafts ?? []) {
      if (day > todayKey && isCalendarDay(day) && !byDate.has(day)) byDate.set(day, [])
    }
    if (source.upcomingUntil && source.upcomingUntil > todayKey) {
      const end = parseDateKey(source.upcomingUntil)
      for (let offset = 0; offset < 70; offset++) addEmpty(addDays(end, -offset))
    }
    // Overdue (with "Reagendar" and "Adiar") and today on top, as in the
    // original (plan E23f, decision 1); "Hoje" shows even empty, to add to it.
    const current = openTasks(
      source.tasks.filter((task) => {
        const key = taskDueDateKey(task)
        return key !== null && key <= todayKey
      })
    )
    const overdue: Task[] = []
    const dueToday: Task[] = []
    for (const task of current) {
      const day = taskDueDateKey(task)!
      if (day === todayKey) dueToday.push(task)
      else if (isCalendarDay(day)) overdue.push(task)
      else invalid.push(task)
    }
    const groups: ViewGroup[] = []
    // Keep legacy rows accessible without turning a malformed date into
    // a target for new tasks or a drag from another day.
    if (invalid.length) {
      groups.push({ id: 'invalidDate', title: uiT()('views.invalidDate'), tasks: buildTaskTree(invalid, compare) })
    }
    if (overdue.length > 0) {
      groups.push({ id: 'overdue', title: uiT()('views.overdue'), tasks: buildTaskTree(overdue, compare), kind: 'overdue' })
    }
    // After midnight, the old Today group can still own an unfinished
    // composer. Retain that date without duplicating its overdue tasks.
    for (const day of [...new Set(source.upcomingDrafts)].sort()) {
      if (day < todayKey && isCalendarDay(day)) {
        groups.push({ id: day, title: formatGroupTitle(day, todayKey), tasks: [], dueDate: day })
      }
    }
    groups.push({ id: 'today', title: formatGroupTitle(todayKey, todayKey), tasks: buildTaskTree(dueToday, compare), dueDate: todayKey })
    groups.push(
      ...[...byDate.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, tasks]) => ({
          id: key,
          title: formatGroupTitle(key, todayKey),
          tasks: buildTaskTree(tasks, compare),
          dueDate: key
        }))
    )

    return {
      title: uiT()('sidebar.upcoming'),
      groups,
      completed: [],
      totalOpen: upcoming.length + current.length,
      emptyTitle: uiT()('views.upcomingEmpty'),
      emptyDescription: uiT()('views.upcomingEmptyDescription')
    }
  }

  if (view.type === 'project') {
    const project = source.projects.find((item) => item.id === view.id)
    const scoped = source.tasks.filter((task) => task.projectId === view.id)
    const open = openTasks(scoped)
    const projectSections = source.sections
      .filter((section) => section.projectId === view.id)
      .sort((a, b) => a.sectionOrder - b.sectionOrder)

    const groups: ViewGroup[] = []
    if (grouped) {
      groups.push(
        ...regroup(open, grouped, compare, source, todayKey, { projectId: view.id, sectionId: null })
      )
    } else if (projectSections.length === 0) {
      groups.push({
        id: 'all',
        title: '',
        tasks: buildTaskTree(open, compare),
        projectId: view.id,
        sectionId: null
      })
    } else {
      const unsectioned = open.filter((task) => !task.sectionId)
      if (unsectioned.length > 0) {
        groups.push({
          id: 'unsectioned',
          title: uiT()('taskPanel.noSection'),
          tasks: buildTaskTree(unsectioned, compare),
          projectId: view.id,
          sectionId: null
        })
      }
      for (const section of projectSections) {
        const sectionTasks = open.filter((task) => task.sectionId === section.id)
        groups.push({
          id: section.id,
          title: section.name,
          tasks: buildTaskTree(sectionTasks, compare),
          projectId: view.id,
          sectionId: section.id
        })
      }
    }

    return {
      title: project?.name ?? uiT()('taskPanel.project'),
      groups,
      completed: buildTaskTree(completedTasks(scoped, source.completedLimit)),
      completedTotal: scoped.filter((task) => task.isCompleted).length,
      totalOpen: open.length,
      project,
      emptyTitle: project ? uiT()('views.projectEmpty') : uiT()('views.projectNotFound'),
      emptyDescription: uiT()('views.projectEmptyDescription')
    }
  }

  if (view.type === 'label') {
    const label = source.labels.find((item) => item.id === view.id)
    const scoped = source.tasks.filter((task) => task.labelIds.includes(view.id))
    const open = openTasks(scoped)
    return {
      // As the original: the name, with the label icon and no "@" (plan E74).
      title: label ? label.name : uiT()('views.label'),
      groups: grouped
        ? regroup(open, grouped, compare, source, todayKey, {})
        : open.length > 0
          ? [{ id: view.id, title: '', tasks: buildTaskTree(open, compare) }]
          : [],
      completed: buildTaskTree(completedTasks(scoped, source.completedLimit)),
      completedTotal: scoped.filter((task) => task.isCompleted).length,
      totalOpen: open.length,
      label,
      emptyTitle: uiT()('views.labelEmpty'),
      emptyDescription: uiT()('views.labelEmptyDescription')
    }
  }

  if (view.type === 'filter') {
    const filter = source.filters.find((item) => item.id === view.id)
    if (!filter) {
      return {
        title: uiT()('views.filter'),
        groups: [],
        completed: [],
        totalOpen: 0,
        emptyTitle: uiT()('views.filterNotFound'),
        emptyDescription: uiT()('views.filterNotFoundDescription')
      }
    }

    const result = runFilter(filter.query, {
      tasks: source.tasks,
      projects: source.projects,
      labels: source.labels,
      sections: source.sections,
      now,
      startOfWeek: source.startOfWeek
    })
    const open = openTasks(result.tasks)
    return {
      title: filter.name,
      groups:
        result.parts.length > 1
          ? filterPartGroups(filter.id, result.parts, compare)
          : grouped
            ? regroup(open, grouped, compare, source, todayKey, {})
            : open.length > 0
              ? [{ id: filter.id, title: '', tasks: buildTaskTree(open, compare) }]
              : [],
      completed: buildTaskTree(completedTasks(result.tasks, source.completedLimit)),
      completedTotal: result.tasks.filter((task) => task.isCompleted).length,
      totalOpen: open.length,
      filter,
      filterError: result.error,
      filterWarnings: result.warnings,
      emptyTitle: result.error ? uiT()('views.invalidQuery') : uiT()('views.filterEmpty'),
      emptyDescription: result.error ? formatFilterIssue(result.error, uiT()) : uiT()('views.filterEmptyDescription')
    }
  }

  // Views drawn elsewhere (productivity, archive) have no task list here.
  return {
    title: '',
    groups: [],
    completed: [],
    totalOpen: 0,
    emptyTitle: uiT()('views.nothing'),
    emptyDescription: uiT()('views.nothingDescription')
  }
}

/**
 * One list per comma-separated part of a filter (plan E22j), titled with
 * the part. A task shows only in the first part it matches: every row of a
 * view needs a unique id (focus, selection, drag), as with "group by label"
 * (plan E17).
 */
function filterPartGroups(
  filterId: string,
  parts: Array<{ query: string; tasks: Task[] }>,
  compare: (a: Task, b: Task) => number
): ViewGroup[] {
  const shown = new Set<string>()
  return parts.map((part, index) => {
    const open = openTasks(part.tasks).filter((task) => !shown.has(task.id))
    for (const task of open) shown.add(task.id)
    return { id: `${filterId}:part:${index}`, title: part.query, tasks: buildTaskTree(open, compare) }
  })
}

export interface SidebarCounts {
  inbox: number
  today: number
  upcoming: number
  byProject: Map<string, number>
  byLabel: Map<string, number>
}

/**
 * Every count of the sidebar in one pass over the tasks (plan E36b): one
 * filter per project and per label made each change cost dozens of passes
 * over 10 000 tasks.
 */
export function computeCounts(tasks: Task[], now = new Date()): SidebarCounts {
  const todayKey = formatDateKey(now)
  const counts: SidebarCounts = { inbox: 0, today: 0, upcoming: 0, byProject: new Map(), byLabel: new Map() }
  for (const task of tasks) {
    if (task.isCompleted) continue
    if (task.projectId === null) counts.inbox += 1
    else counts.byProject.set(task.projectId, (counts.byProject.get(task.projectId) ?? 0) + 1)
    for (const labelId of new Set(task.labelIds)) {
      counts.byLabel.set(labelId, (counts.byLabel.get(labelId) ?? 0) + 1)
    }
    const key = taskDueDateKey(task)
    if (key === null) continue
    if (key <= todayKey) counts.today += 1
    else counts.upcoming += 1
  }
  return counts
}

export function countInbox(tasks: Task[]): number {
  return tasks.filter((task) => task.projectId === null && !task.isCompleted).length
}

export function countToday(tasks: Task[], now = new Date()): number {
  const todayKey = formatDateKey(now)
  return tasks.filter((task) => {
    if (task.isCompleted) return false
    const key = taskDueDateKey(task)
    return key !== null && key <= todayKey
  }).length
}

export function countUpcoming(tasks: Task[], now = new Date()): number {
  const todayKey = formatDateKey(now)
  return tasks.filter((task) => {
    if (task.isCompleted) return false
    const key = taskDueDateKey(task)
    return key !== null && key > todayKey
  }).length
}

export function countProject(tasks: Task[], projectId: string): number {
  return tasks.filter((task) => task.projectId === projectId && !task.isCompleted).length
}

export function countLabel(tasks: Task[], labelId: string): number {
  return tasks.filter((task) => task.labelIds.includes(labelId) && !task.isCompleted).length
}
