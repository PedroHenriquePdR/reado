import { addDays, formatDateKey } from './date'
import { taskDueDateKey } from './due'
import type { ActiveView, Priority, Task } from './types'

/**
 * Sort and group options per view (plan E17a). They are saved in the
 * settings under one key per view; a view without an entry uses the
 * defaults: manual order and the view's own grouping (sections in a
 * project, Atrasadas/Hoje in Hoje, days in Em breve).
 */

export type SortBy = 'manual' | 'dueDate' | 'deadline' | 'priority' | 'name' | 'createdAt' | 'project'
export type SortDirection = 'asc' | 'desc'
export type GroupBy = 'default' | 'none' | 'dueDate' | 'deadline' | 'priority' | 'project' | 'label' | 'createdAt'

/** Presets of "Filtrar por" for the date and the deadline (plan E44a, as in the original). */
export type DatePreset = 'today' | 'thisWeek' | 'next7' | 'thisMonth' | 'next30' | 'none'
export type CreatedPreset = 'today' | 'last7' | 'last30'

export const DATE_PRESETS = ['today', 'thisWeek', 'next7', 'thisMonth', 'next30', 'none'] as const satisfies readonly DatePreset[]
export const CREATED_PRESETS = ['today', 'last7', 'last30'] as const satisfies readonly CreatedPreset[]

/** "Filtrar por" (plan E44a): every criterion set must match. */
export interface ViewFilterBy {
  due?: DatePreset
  deadline?: DatePreset
  created?: CreatedPreset
  priorities?: Priority[]
  labelIds?: string[]
}

export interface ViewOptions {
  sortBy: SortBy
  sortDirection: SortDirection
  groupBy: GroupBy
  /** "Tarefas concluídas" (plan E44b): off by default, as in the original. */
  showCompleted: boolean
  filterBy: ViewFilterBy
  /**
   * Layout of the view (plan E45a); absent, the view's default (a project's
   * view_style, else the list). Other than the list, it counts in
   * "Mostrar: N", as the original (plan E80).
   */
  layout?: ViewLayout
}

export type ViewLayout = 'list' | 'board' | 'calendar' | 'table'
export const LAYOUTS = ['list', 'board', 'calendar', 'table'] as const satisfies readonly ViewLayout[]

export function isViewLayout(value: unknown): value is ViewLayout {
  return LAYOUTS.includes(value as ViewLayout)
}

/** Older installations stored Calendar and Table as view overrides. */
export function projectLayout(project: { id: string; viewStyle: ViewLayout }, options: ViewOptionsMap): ViewLayout {
  return options['project:' + project.id]?.layout ?? project.viewStyle
}

export type ViewOptionsMap = Record<string, ViewOptions>

export type ListViewType = 'inbox' | 'today' | 'upcoming' | 'project' | 'label' | 'filter'

export const DEFAULT_VIEW_OPTIONS: ViewOptions = {
  sortBy: 'manual',
  sortDirection: 'asc',
  groupBy: 'default',
  showCompleted: false,
  filterBy: {}
}

export const SORTS = ['manual', 'dueDate', 'deadline', 'priority', 'name', 'createdAt', 'project'] as const satisfies readonly SortBy[]

/** Every grouping some view offers (the settings validation reads it). */
export const GROUP_BYS = ['default', 'none', 'dueDate', 'deadline', 'priority', 'project', 'label', 'createdAt'] as const satisfies readonly GroupBy[]

/** Groupings each view offers ('default' is the view's own one). */
const GROUPINGS: Record<ListViewType, readonly GroupBy[]> = {
  inbox: ['default', 'dueDate', 'deadline', 'createdAt', 'priority', 'label'],
  today: ['default', 'none', 'deadline', 'createdAt', 'priority', 'project', 'label'],
  upcoming: ['default'],
  project: ['default', 'none', 'dueDate', 'deadline', 'createdAt', 'priority', 'label'],
  label: ['default', 'dueDate', 'deadline', 'createdAt', 'priority', 'project'],
  filter: ['default', 'dueDate', 'deadline', 'createdAt', 'priority', 'project', 'label']
}

/** "Filtrar por" from saved data: unknown values are dropped. */
function normalizeFilterBy(raw: unknown): ViewFilterBy {
  if (!raw || typeof raw !== 'object') return {}
  const value = raw as Record<string, unknown>
  const result: ViewFilterBy = {}
  if (DATE_PRESETS.includes(value.due as DatePreset)) result.due = value.due as DatePreset
  if (DATE_PRESETS.includes(value.deadline as DatePreset)) result.deadline = value.deadline as DatePreset
  if (CREATED_PRESETS.includes(value.created as CreatedPreset)) result.created = value.created as CreatedPreset
  if (Array.isArray(value.priorities)) {
    const priorities = value.priorities.filter((item): item is Priority => item === 1 || item === 2 || item === 3 || item === 4)
    if (priorities.length > 0) result.priorities = [...new Set(priorities)]
  }
  if (Array.isArray(value.labelIds)) {
    const ids = value.labelIds.filter((item): item is string => typeof item === 'string' && item.length > 0 && item.length <= 100)
    if (ids.length > 0) result.labelIds = [...new Set(ids)].slice(0, 100)
  }
  return result
}

/** How many options differ from the default: the "Mostrar: N" of the original (plan E44e). */
export function countViewOptions(options: ViewOptions): number {
  const filter = options.filterBy
  return (
    (options.sortBy !== 'manual' ? 1 : 0) +
    (options.groupBy !== 'default' ? 1 : 0) +
    (options.showCompleted ? 1 : 0) +
    (filter.due ? 1 : 0) +
    (filter.deadline ? 1 : 0) +
    (filter.created ? 1 : 0) +
    (filter.priorities?.length ? 1 : 0) +
    (filter.labelIds?.length ? 1 : 0)
  )
}

/** Whether a day key fits a date preset (overdue counts, as in the original). */
function fitsDatePreset(key: string | null, preset: DatePreset, now: Date, startOfWeek: 'monday' | 'sunday'): boolean {
  if (preset === 'none') return key === null
  if (key === null) return false
  const today = formatDateKey(now)
  switch (preset) {
    case 'today':
      return key <= today
    case 'next7':
      return key <= formatDateKey(addDays(now, 6))
    case 'next30':
      return key <= formatDateKey(addDays(now, 29))
    case 'thisWeek': {
      const first = startOfWeek === 'sunday' ? 0 : 1
      const end = addDays(now, (first + 6 - now.getDay() + 7) % 7)
      return key <= formatDateKey(end)
    }
    case 'thisMonth':
      return key <= formatDateKey(new Date(now.getFullYear(), now.getMonth() + 1, 0))
  }
}

/** "Filtrar por" on one task (plan E44a): every criterion set must match. */
export function matchesViewFilter(
  task: Task,
  filter: ViewFilterBy,
  env: { now: Date; startOfWeek: 'monday' | 'sunday' }
): boolean {
  if (filter.due && !fitsDatePreset(taskDueDateKey(task), filter.due, env.now, env.startOfWeek)) return false
  if (filter.deadline && !fitsDatePreset(task.deadline ?? null, filter.deadline, env.now, env.startOfWeek)) return false
  if (filter.created) {
    const days = filter.created === 'today' ? 0 : filter.created === 'last7' ? 6 : 29
    if (formatDateKey(new Date(task.createdAt)) < formatDateKey(addDays(env.now, -days))) return false
  }
  if (filter.priorities?.length && !filter.priorities.includes(task.priority)) return false
  if (filter.labelIds?.length && !task.labelIds.some((id) => filter.labelIds!.includes(id))) return false
  return true
}

export function hasViewFilter(filter: ViewFilterBy): boolean {
  return Boolean(filter.due || filter.deadline || filter.created || filter.priorities?.length || filter.labelIds?.length)
}

export function groupingsFor(type: ListViewType): readonly GroupBy[] {
  return GROUPINGS[type]
}

/** Settings key of a view's options, or null for views without a list. */
export function viewOptionsKey(view: ActiveView): string | null {
  switch (view.type) {
    case 'inbox':
    case 'today':
    case 'upcoming':
      return view.type
    case 'project':
    case 'label':
    case 'filter':
      return `${view.type}:${view.id}`
    default:
      return null
  }
}

const KEY_PATTERN = /^(inbox|today|upcoming|(project|label|filter):[^\s]{1,100})$/
const MAX_ENTRIES = 1_000

/** Options of one view, with anything unknown replaced by the default. */
export function normalizeViewOptions(raw: unknown, type?: ListViewType): ViewOptions {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const sortBy = SORTS.includes(value.sortBy as SortBy)
    ? (value.sortBy as SortBy)
    : DEFAULT_VIEW_OPTIONS.sortBy
  const sortDirection = value.sortDirection === 'desc' ? 'desc' : 'asc'
  const allowed: readonly GroupBy[] = type ? GROUPINGS[type] : Object.values(GROUPINGS).flat()
  const groupBy = allowed.includes(value.groupBy as GroupBy)
    ? (value.groupBy as GroupBy)
    : DEFAULT_VIEW_OPTIONS.groupBy
  const layout = LAYOUTS.includes(value.layout as ViewLayout) ? (value.layout as ViewLayout) : undefined
  return {
    sortBy,
    sortDirection,
    groupBy,
    showCompleted: value.showCompleted === true,
    filterBy: normalizeFilterBy(value.filterBy),
    ...(layout ? { layout } : {})
  }
}

export function normalizeViewOptionsMap(raw: unknown): ViewOptionsMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const result: ViewOptionsMap = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>).slice(0, MAX_ENTRIES)) {
    if (!KEY_PATTERN.test(key)) continue
    const options = normalizeViewOptions(value)
    if (!isDefaultViewOptions(options)) result[key] = options
  }
  return result
}

export function isDefaultViewOptions(options: ViewOptions): boolean {
  return options.sortDirection === DEFAULT_VIEW_OPTIONS.sortDirection && countViewOptions(options) === 0 && !options.layout
}

/**
 * Manual order and the view's own grouping: only then a drag can put a task
 * in a place that stays (the drag handle shows only in this mode, E17a).
 */
export function isManualOrder(options: ViewOptions): boolean {
  // A filtered list hides tasks: a drag there would land between strangers.
  return options.sortBy === 'manual' && options.groupBy === 'default' && !hasViewFilter(options.filterBy ?? {})
}

/** The map with `key` set to `options` (dropped when back to the default). */
export function withViewOptions(
  map: ViewOptionsMap,
  key: string,
  options: ViewOptions
): ViewOptionsMap {
  const next = { ...map }
  if (isDefaultViewOptions(options)) delete next[key]
  else next[key] = options
  return next
}

/** Group by the displayed day before comparing instants. A timed task
 * can cross UTC midnight in either direction. All-day tasks come first. */
function dueSortKey(task: Task): string | null {
  const day = taskDueDateKey(task)
  return day && task.dueDatetime ? day + 'T' + task.dueDatetime : day
}

function manualTieBreak(a: Task, b: Task): number {
  return a.childOrder - b.childOrder || a.createdAt.localeCompare(b.createdAt)
}

/**
 * Comparator of a non-manual sort. "Crescente" is the natural order: P1
 * first, earliest date first, A to Z, oldest first. Tasks without a date go
 * last in both directions. Ties keep the manual order.
 */
export function taskComparator(
  options: Pick<ViewOptions, 'sortBy' | 'sortDirection'>,
  collator: Intl.Collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true }),
  /** Position of each project in the sidebar (sort by project, plan E44c). */
  projectRank: ReadonlyMap<string, number> = new Map()
): (a: Task, b: Task) => number {
  const sign = options.sortDirection === 'desc' ? -1 : 1
  return (a, b) => {
    if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1
    let result = 0
    switch (options.sortBy) {
      case 'dueDate': {
        const left = dueSortKey(a)
        const right = dueSortKey(b)
        if (left === null || right === null) {
          if (left !== right) return left === null ? 1 : -1
        } else {
          result = left.localeCompare(right)
        }
        break
      }
      // Plan E42e: by deadline, the ones without one last.
      case 'deadline': {
        const left = a.deadline ?? null
        const right = b.deadline ?? null
        if (left === null || right === null) {
          if (left !== right) return left === null ? 1 : -1
        } else {
          result = left.localeCompare(right)
        }
        break
      }
      case 'project': {
        // The Inbox first, then the sidebar's order.
        const rank = (task: Task): number => (task.projectId === null ? -1 : (projectRank.get(task.projectId) ?? Number.MAX_SAFE_INTEGER))
        result = rank(a) - rank(b)
        break
      }
      case 'priority':
        result = a.priority - b.priority
        break
      case 'name':
        result = collator.compare(a.content, b.content)
        break
      case 'createdAt':
        result = a.createdAt.localeCompare(b.createdAt)
        break
      case 'manual':
        return manualTieBreak(a, b)
    }
    return result !== 0 ? sign * result : manualTieBreak(a, b)
  }
}

/**
 * Manual order inside a day (Hoje, each day of Em breve, plan E17b): the
 * day's own order first; tasks never placed in the day follow, in their
 * project order.
 */
export function compareDayOrder(a: Task, b: Task): number {
  if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1
  const left = a.dayOrder ?? Number.POSITIVE_INFINITY
  const right = b.dayOrder ?? Number.POSITIVE_INFINITY
  if (left !== right) return left < right ? -1 : 1
  return manualTieBreak(a, b)
}
