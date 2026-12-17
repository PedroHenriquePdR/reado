import { EMPTY_VIEW_HISTORY, viewHistoryBack, viewHistoryForward, viewHistoryPush, type ViewHistory } from '../lib/viewHistory'
import { leaveDrafts } from '../lib/drafts'
import { playCompleteSound } from '../lib/sound'
import { startPageView } from '../lib/startPage'
import { goalReached } from '../lib/productivity'
import { create } from 'zustand'
import { projectDescendantIds } from '@shared/project-tree'
import type {
  BulkTaskAction,
  CreateFilterInput,
  CreateProjectFromTemplateInput,
  CreateProjectInput,
  CreateSectionInput,
  CreateTaskInput,
  CreateTemplateInput,
  HistoryResult,
  HistoryStatus,
  PickedFile,
  ReorderFiltersInput,
  ReorderLabelsInput,
  ReorderProjectsInput,
  ReorderSectionsInput,
  MoveTasksInput,
  ReorderTasksInput,
  TaskChanges,
  UpdateFilterInput,
  UpdateLabelInput,
  UpdateProjectInput,
  UpdateSectionInput,
  ViewEdit,
  UpdateTaskInput
} from '@shared/api'
import {
  DEFAULT_SETTINGS,
  type ActiveView,
  type AppSettings,
  type AppSnapshot,
  type ArchiveSnapshot,
  type CompletionRecord,
  type Filter,
  type Label,
  type ProductivityData,
  type Project,
  type Section,
  type Task,
  type Template
} from '@shared/types'
import { describeHistoryAction } from '@shared/history-actions'
import type { Translator } from '@shared/i18n'
import { runFilter, takeFilterSyntaxNotice } from '../lib/filter'
import { mergeTaskChanges } from '../lib/taskChanges'
import { indentTarget, outdentTarget, pruneCollapsed } from '../lib/taskTree'
import { enqueueToast, type ToastAction, type ToastMessage } from '../lib/toasts'
import { translatorFor } from '../lib/i18n'

export interface QuickAddDefaults {
  /** Position beside a card on the project board (E105). */
  childOrder?: number
  projectId?: string | null
  sectionId?: string | null
  dueDate?: string | null
  dueDatetime?: string | null
  labelIds?: string[]
  priority?: 1 | 2 | 3 | 4
  /** Files opened with the ReaDo (plan E19b): attached to the new task. */
  attachments?: PickedFile[]
  /** Text and description of a reado://quick-add link (plan E28b). */
  content?: string
  description?: string
}

interface AppState {
  loaded: boolean
  error: string | null
  projects: Project[]
  sections: Section[]
  tasks: Task[]
  labels: Label[]
  filters: Filter[]
  templates: Template[]
  settings: AppSettings
  /** OS locale and READO_LANGUAGE override (from the bootstrap snapshot). */
  locale: AppSnapshot['locale']
  /** Completions of recurring tasks today ("Concluídas" in Hoje). */
  recurringCompletedToday: CompletionRecord[]
  /** The task focused when the palette opened: its actions are offered (E15c). */
  paletteTaskId: string | null
  /** An action asked from outside the row (the palette); the row runs it. */
  rowAction: RowActionRequest | null
  requestRowAction: (taskId: string, action: RowActionRequest['action']) => void
  /** Tasks whose subtasks are hidden (kept in localStorage, plan E14b). */
  collapsedTaskIds: string[]
  toggleCollapsed: (id: string) => void
  /** Moves tasks with their subtasks; indent/outdent use it (plan E14). */
  moveTasks: (input: MoveTasksInput) => Promise<boolean>
  indentTask: (id: string) => Promise<boolean>
  outdentTask: (id: string) => Promise<boolean>
  /** Copy with subtasks right below the original (E11c). */
  duplicateTask: (id: string) => Promise<Task | null>
  /** reado://task/<id> to the clipboard (E11d). */
  copyTaskLink: (id: string) => Promise<void>
  /** Aggregates of the completions log (loaded by the Productivity view). */
  productivity: ProductivityData | null
  loadProductivity: () => Promise<void>
  /** P1 review assistant: turns the chosen tasks into P4 (one undo step). */
  resetPriorities: (ids: string[]) => Promise<boolean>
  history: HistoryStatus
  archiveSnapshot: ArchiveSnapshot
  archiveError: string | null
  archiveLoaded: boolean
  activeView: ActiveView
  selectedTaskId: string | null
  quickAddOpen: boolean
  quickAddDefaults: QuickAddDefaults
  searchOpen: boolean
  commandOpen: boolean
  preferencesOpen: boolean
  preferencesSection: string
  shortcutsHelpOpen: boolean
  completedOpen: boolean
  /** On-screen messages, oldest first (lib/toasts). */
  toasts: ToastMessage[]
  initialize: () => Promise<void>
  refresh: () => Promise<void>
  refreshHistoryStatus: () => Promise<void>
  setHistoryStatus: (history: HistoryStatus) => void
  /** With `expectedSeq` (a toast's button), undoes that step or nothing. */
  undo: (expectedSeq?: number) => Promise<boolean>
  /** Success toast with "Desfazer" tied to the step just recorded (E31h). */
  notifyUndoable: (message: string, step?: number | null) => Promise<void>
  redo: () => Promise<boolean>
  refreshArchive: () => Promise<void>
  archiveTasks: (ids: string[]) => Promise<boolean>
  restoreArchivedTasks: (ids: string[], expectedArchivedAt?: string) => Promise<boolean>
  archiveProject: (id: string) => Promise<boolean>
  restoreArchivedProject: (id: string, expectedArchivedAt?: string) => Promise<boolean>
  setActiveView: (view: ActiveView, after?: () => void) => void
  setActivityProject: (projectId?: string) => void
  /** Productivity, a modal over the view as in the original (plan E69). */
  productivityOpen: boolean
  closeProductivity: () => void
  /** Back and forward between views (Alt+← and Alt+→, plan E51d). */
  viewHistory: ViewHistory
  goBack: () => void
  goForward: () => void
  /**
   * `focus`: the panel opens with that field focused (keys Ctrl+E, l, c and
   * Shift+!, plan E41a).
   */
  openTask: (id: string, options?: { focus?: PanelFocus }) => void
  panelFocus: PanelFocus | null
  /** A task to focus once its view shows it (Shift+G, plan E41c). */
  revealTaskId: string | null
  revealTask: (task: Task) => void
  focusTaskRow: (id: string) => void
  clearReveal: () => void
  /** The sidebar is shown (key m, plan E41d). */
  sidebarOpen: boolean
  sidebarCompact: boolean
  sidebarDropOpen: boolean
  setSidebarCompact: (compact: boolean) => void
  toggleSidebar: () => void
  /** A request to the current list (keys a, Shift+A, Ctrl+Alt+0; plan E41d). */
  listRequest: { action: ListRequest; nonce: number } | null
  /** Where the project menu opens when asked from the sidebar's "…" (plan E25c gap). */
  projectMenuPoint: { x: number; y: number } | null
  setProjectMenuPoint: (point: { x: number; y: number } | null) => void
  requestList: (action: ListRequest) => void
  /** The "open a project/label/section…" picker (g p, g l, g /; plan E41c). */
  goPicker: 'project' | 'label' | 'section' | null
  setGoPicker: (picker: 'project' | 'label' | 'section' | null) => void
  /** Collapse or expand all of `ids` at once. */
  setCollapsedMany: (ids: string[], collapsed: boolean) => void
  closeTask: () => void
  openQuickAdd: (defaults?: QuickAddDefaults) => void
  closeQuickAdd: () => void
  /** Opens the Quick Find, with a text already typed (reado://search, plan E28b). */
  openSearch: (query?: string) => void
  searchInitialQuery: string
  searchRequest: number
  /** The Quick Find shows everything, or only the commands (Ctrl+Shift+P). */
  searchMode: 'all' | 'commands'
  closeSearch: () => void
  openCommandPalette: () => void
  closeCommandPalette: () => void
  /** Opens the Preferences, on a section (plan E50; default Geral). */
  openPreferences: (section?: string) => void
  closePreferences: () => void
  openShortcutsHelp: () => void
  closeShortcutsHelp: () => void
  setCompletedOpen: (open: boolean) => void
  /** With `attachments`, the files go in a comment, in the same undo step (plan E19b). */
  createTask: (input: CreateTaskInput, attachments?: PickedFile[]) => Promise<Task | null>
  updateTask: (input: UpdateTaskInput) => Promise<Task | null>
  toggleTask: (id: string, completed: boolean, forever?: boolean) => Promise<Task | null>
  /** Several tasks in one undo step (plan E40f). */
  createTasks: (inputs: CreateTaskInput[]) => Promise<Task[] | null>
  /** Files pasted on a list (plan E19b): one task per file, with the file attached. */
  pasteFilesAsTasks: (files: File[], projectId: string | null) => Promise<number>
  deleteTask: (id: string, expectedArchivedAt?: string) => Promise<boolean>
  reorderTasks: (input: ReorderTasksInput) => Promise<boolean>
  bulkTasks: (input: BulkTaskAction) => Promise<boolean>
  createProject: (input: CreateProjectInput) => Promise<Project | null>
  updateProject: (input: UpdateProjectInput) => Promise<Project | null>
  deleteProject: (id: string) => Promise<boolean>
  duplicateProject: (id: string) => Promise<boolean>
  reorderProjects: (input: ReorderProjectsInput) => Promise<boolean>
  createSection: (input: CreateSectionInput) => Promise<Section | null>
  updateSection: (input: UpdateSectionInput) => Promise<Section | null>
  deleteSection: (id: string) => Promise<boolean>
  archiveSection: (id: string) => Promise<boolean>
  moveSection: (id: string, projectId: string, expectedProjectId: string) => Promise<boolean>
  duplicateSection: (id: string) => Promise<boolean>
  /** reado://section/<id> to the clipboard (plan E25d). */
  copySectionLink: (id: string) => Promise<void>
  /** Copies a reado:// link and says so (plan E58: project and Reports). */
  copyLink: (url: string, copiedMessage: string) => Promise<void>
  restoreArchivedSection: (id: string, expectedArchivedAt?: string) => Promise<boolean>
  reorderSections: (input: ReorderSectionsInput) => Promise<boolean>
  createLabel: (name: string, options?: { labelOrder?: number }) => Promise<Label | null>
  updateLabel: (input: UpdateLabelInput) => Promise<Label | null>
  deleteLabel: (id: string) => Promise<boolean>
  reorderLabels: (input: ReorderLabelsInput) => Promise<boolean>
  reorderFilters: (input: ReorderFiltersInput) => Promise<boolean>
  duplicateFilter: (id: string) => Promise<void>
  createFilter: (input: CreateFilterInput) => Promise<{ filter: Filter; confirmed: boolean } | null>
  updateFilter: (input: UpdateFilterInput) => Promise<Filter | null>
  deleteFilter: (id: string) => Promise<boolean>
  createTemplateFromProject: (input: CreateTemplateInput) => Promise<Template | null>
  createProjectFromTemplate: (input: CreateProjectFromTemplateInput) => Promise<Project | null>
  importTemplateCsv: () => Promise<void>
  deleteTemplate: (id: string) => Promise<boolean>
  updateSettings: (patch: Partial<AppSettings>, viewEdit?: ViewEdit) => Promise<boolean>
  notify: (message: string, kind?: 'error' | 'success', action?: ToastAction) => void
  dismissToast: (id: number) => void
}

/** "Desfeito: Concluir tarefas" from the action code, in the current language. */
function historyToast(
  result: HistoryResult,
  key: 'undone' | 'redone',
  t: Translator
): string {
  if (!result.action || result.action === 'legacy') {
    return result.description ?? t(key === 'undone' ? 'common.undo' : 'common.redo')
  }
  const action = describeHistoryAction(result.action, result.actionArgs, undefined, t)
  return t(key === 'undone' ? 'history.undone' : 'history.redone', { action })
}

export interface RowActionRequest {
  taskId: string
  action: 'schedule' | 'move' | 'delete' | 'deadline'
  nonce: number
}

let rowActionNonce = 0

// Discard replies that predate another snapshot or an optimistic toggle.
let collapseRequest = 0
let requestNumber = 0
let acceptedSnapshot = 0
let lastLocalWrite = 0
// Both writes and snapshots return all preferences. A successful write
// supersedes older settings without invalidating a pending list of tasks.
let acceptedSettings = 0
const COLLAPSED_KEY = 'reado.collapsedTasks'
const SIDEBAR_KEY = 'reado.sidebarOpen'

/** The task row that has the focus, if any. */
function focusedTaskId(): string | null {
  const target = document.activeElement as HTMLElement | null
  return target?.dataset?.taskFocus ?? target?.closest<HTMLElement>('[data-task-id]')?.dataset.taskId ?? null
}
// Grows for the whole session: a request is never mistaken for an older one.
let listRequestCounter = 0

export type PanelFocus = 'title' | 'labels' | 'comment' | 'reminders' | { subtask: string }
export type ListRequest =
  | 'addBottom'
  | 'addTop'
  | 'toggleAll'
  | 'addProject'
  | 'openResources'
  | 'openProfile'
  // Keys of the view (plan E41e): project and calendar.
  | 'addSection'
  | 'toggleLayout'
  | 'sortDate'
  | 'sortPriority'
  | 'sortName'
  | 'projectActions'
  | 'viewComments'
  | 'calendarToday'
  | 'calendarNext'
  | 'calendarPrev'

// Expose the view before sending it a command or asking about its draft.
function dismissSidebar(state: AppState): void {
  if (state.sidebarCompact && state.sidebarOpen) state.toggleSidebar()
}

function readSidebarOpen(): boolean {
  try {
    return globalThis.localStorage?.getItem(SIDEBAR_KEY) !== 'false'
  } catch {
    return true
  }
}

function legacyCollapsed(): string[] {
  try {
    const value = JSON.parse(globalThis.localStorage?.getItem(COLLAPSED_KEY) ?? '[]') as unknown
    if (!Array.isArray(value)) return []
    return value.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 100)
      .slice(0, 100_000)
  } catch {
    return []
  }
}

/** The history part of a status or result (the store keeps only that). */
function statusOf(status: HistoryStatus): HistoryStatus {
  return { canUndo: status.canUndo, canRedo: status.canRedo, undoSeq: status.undoSeq }
}

/** Error returned by the main process, with its stable code when known. */
class ApiError extends Error {
  constructor(
    message: string,
    readonly code?: string
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/** Translator for the current language (store code runs outside React). */
function currentT(): Translator {
  const state = useAppStore.getState()
  return translatorFor(state.settings.language, state.locale)
}

function messageOf(error: unknown): string {
  const t = currentT()
  if (error instanceof ApiError && error.code) {
    return t.dynamic(`errors.${error.code}`, undefined, error.message)
  }
  return error instanceof Error && error.message ? error.message : t('errors.generic')
}

async function unwrap<T>(
  promise: Promise<{ ok: true; data: T } | { ok: false; error: string; code?: string }>
): Promise<T> {
  const result = await promise
  if (!result.ok) throw new ApiError(result.error, result.code)
  return result.data
}

function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1
    if (a.childOrder !== b.childOrder) return a.childOrder - b.childOrder
    return a.createdAt.localeCompare(b.createdAt)
  })
}

function sortProjects(projects: Project[]): Project[] {
  return [...projects].sort((a, b) => a.childOrder - b.childOrder)
}

function sortLabels(labels: Label[]): Label[] {
  return [...labels].sort((a, b) => a.labelOrder - b.labelOrder || a.name.localeCompare(b.name))
}

function sortSections(sections: Section[]): Section[] {
  return [...sections].sort((a, b) => a.sectionOrder - b.sectionOrder)
}

function sortFilters(filters: Filter[]): Filter[] {
  const compare = (a: string, b: string): number => a === b ? 0 : a < b ? -1 : 1
  return [...filters].sort((a, b) =>
    a.filterOrder - b.filterOrder || compare(a.createdAt, b.createdAt) || compare(a.id, b.id))
}

/** Filter insertion can renumber rows. Task batches can race another
 * window. Read the committed state and retry once without replaying
 * the write. An older snapshot may predate an undo in another window. */
async function refreshAfterWrite(): Promise<boolean> {
  const afterSave = ++requestNumber
  lastLocalWrite = afterSave
  await loadSnapshot('retry')
  if (acceptedSnapshot < afterSave) await loadSnapshot()
  return acceptedSnapshot > afterSave
}

let toastId = 0
// Profile menu, goals dialog and completion notices share one result.
let productivityRequest = 0
let archiveRequest = 0

/**
 * "Tarefa concluída", and the goal it just met when the celebrations are on
 * (plan E26d): the same toast, so its Undo stays.
 */
async function completionMessage(settings: AppSettings, keep: (productivity: ProductivityData) => void): Promise<string> {
  const t = currentT()
  if (!settings.celebrations || (settings.dailyGoal <= 0 && settings.weeklyGoal <= 0)) return t('toasts.completed')
  const request = ++productivityRequest
  const result = await window.rea.productivity.stats()
  if (!result.ok || request !== productivityRequest) return t('toasts.completed')
  keep(result.data)
  const reached = goalReached(result.data, settings)
  if (!reached) return t('toasts.completed')
  return `${t('toasts.completed')} · ${t(reached === 'daily' ? 'productivity.celebrateDaily' : 'productivity.celebrateWeekly')}`
}

/** What changes when the view changes: the view and what belonged to the old one. */
function leaveView(view: ActiveView): Partial<AppState> {
  return {
    activeView: view,
    // A request belongs to the view it was made in (plan E41).
    listRequest: null,
    revealTaskId: null,
    selectedTaskId: null,
    searchOpen: false,
    commandOpen: false,
    preferencesOpen: false,
    shortcutsHelpOpen: false,
    completedOpen: false
  }
}

/** The first successful load applies startup preferences, even if another
 * window asked us to refresh before initialize() finished. A failed call
 * never disqualifies another successful snapshot. */
async function loadSnapshot(onFailure: 'report' | 'retry' = 'report'): Promise<void> {
  const request = ++requestNumber
  const before = useAppStore.getState()
  try {
    if (!window.rea) throw new Error('A API do aplicativo não está disponível')
    const migrate = !before.loaded || before.error !== null
    const snapshot: AppSnapshot = await unwrap(window.rea.bootstrap(migrate ? legacyCollapsed() : undefined))
    if (request < acceptedSnapshot) return
    // A late bootstrap must not revert a locally applied batch or filter.
    if (request < lastLocalWrite) return loadSnapshot(onFailure)
    acceptedSnapshot = request
    const current = useAppStore.getState()
    const first = !current.loaded || current.error !== null
    const settings = request > acceptedSettings ? snapshot.settings : current.settings
    acceptedSettings = Math.max(request, acceptedSettings)
    const applyTree = request > collapseRequest
    if (applyTree) collapseRequest = request
    useAppStore.setState({
      loaded: true,
      error: null,
      projects: sortProjects(snapshot.projects),
      sections: sortSections(snapshot.sections),
      tasks: sortTasks(snapshot.tasks),
      labels: sortLabels(snapshot.labels),
      filters: sortFilters(snapshot.filters),
      templates: snapshot.templates,
      settings,
      locale: snapshot.locale,
      recurringCompletedToday: snapshot.recurringCompletedToday,
      collapsedTaskIds: pruneCollapsed(applyTree ? snapshot.collapsedTaskIds : current.collapsedTaskIds, snapshot.tasks),
      ...(first ? { activeView: startPageView(settings.startPage, snapshot.projects, snapshot.labels, snapshot.filters) } : {})
    })
    void current.refreshHistoryStatus()
    if (first) {
      const changed = takeFilterSyntaxNotice(snapshot.filters, globalThis.localStorage)
      if (changed.length) {
        current.notify(currentT()('filters.syntaxNotice', { count: changed.length, names: changed.join(', ') }), 'success')
      }
    }
  } catch (error) {
    // A transient failure must not leave an error next to a confirmed write.
    if (request < acceptedSnapshot || onFailure === 'retry') return
    const current = useAppStore.getState()
    if (!current.loaded || current.error !== null) useAppStore.setState({ loaded: true, error: messageOf(error) })
    else current.notify(messageOf(error))
  }
}

/** Apply only the changed rows (E36e). If a later write or a new snapshot
 * has already replaced the list, read the committed state instead (E133).
 * null means the write succeeded but the latest list is still unknown. */
async function applyTaskChanges(write: () => Promise<TaskChanges>): Promise<TaskChanges | null> {
  const request = ++requestNumber
  const before = useAppStore.getState().tasks
  const result = await write()
  if (!result.tasks.length && !result.removedIds.length) return result
  if (before !== useAppStore.getState().tasks || request < Math.max(acceptedSnapshot, lastLocalWrite)) {
    if (!await refreshAfterWrite()) return null
  } else {
    lastLocalWrite = request
    useAppStore.setState({ tasks: mergeTaskChanges(before, result, sortTasks) })
  }
  return result
}

export const useAppStore = create<AppState>((set, get) => ({
  loaded: false,
  error: null,
  projects: [],
  sections: [],
  tasks: [],
  labels: [],
  filters: [],
  templates: [],
  settings: DEFAULT_SETTINGS,
  locale: { system: 'pt-BR', override: null },
  recurringCompletedToday: [],
  paletteTaskId: null,
  searchMode: 'all',
  rowAction: null,
  panelFocus: null,
  revealTaskId: null,
  revealTask: (task) => {
    const view: ActiveView = task.projectId ? { type: 'project', id: task.projectId } : { type: 'inbox' }
    get().setActiveView(view, () => get().focusTaskRow(task.id))
  },
  focusTaskRow: (id) => set({ revealTaskId: id }),
  clearReveal: () => set({ revealTaskId: null }),
  sidebarOpen: readSidebarOpen(),
  sidebarCompact: false,
  sidebarDropOpen: false,
  // Crossing the breakpoint never writes a preference. Explicit toggles
  // keep their usual persistence, including after a choice in the drawer.
  setSidebarCompact: (compact) => {
    if (compact !== get().sidebarCompact) set({ sidebarCompact: compact, sidebarOpen: !compact && readSidebarOpen() })
  },
  toggleSidebar: () => {
    const open = !get().sidebarOpen
    try {
      globalThis.localStorage?.setItem(SIDEBAR_KEY, String(open))
    } catch {
      // Not critical: the sidebar opens again next time.
    }
    set({ sidebarOpen: open })
  },
  listRequest: null,
  requestList: (action) => {
    if (action !== 'addProject' && action !== 'openResources' && action !== 'openProfile') dismissSidebar(get())
    set({ listRequest: { action, nonce: ++listRequestCounter } })
  },
  projectMenuPoint: null,
  setProjectMenuPoint: (point) => set({ projectMenuPoint: point }),
  goPicker: null,
  setGoPicker: (picker) => set({ goPicker: picker }),
  setCollapsedMany: async (ids, collapsed) => {
    if (!ids.length) return
    const current = new Set(get().collapsedTaskIds)
    for (const id of ids) {
      if (collapsed) current.add(id)
      else current.delete(id)
    }
    const request = ++requestNumber
    collapseRequest = request
    set({ collapsedTaskIds: [...current] })
    try {
      const saved = await unwrap(window.rea.tasks.collapse({ ids, collapsed }))
      if (request === collapseRequest) set({ collapsedTaskIds: pruneCollapsed(saved, get().tasks) })
    } catch (error) {
      get().notify(messageOf(error))
      await get().refresh()
    }
  },
  collapsedTaskIds: [],
  productivity: null,
  history: { canUndo: false, canRedo: false, undoSeq: null },
  archiveSnapshot: { tasks: [], projects: [], sections: [] },
  archiveError: null,
  archiveLoaded: false,
  activeView: { type: 'inbox' },
  selectedTaskId: null,
  quickAddOpen: false,
  quickAddDefaults: {},
  searchOpen: false,
  commandOpen: false,
  preferencesOpen: false,
  preferencesSection: 'general',
  viewHistory: EMPTY_VIEW_HISTORY,
  searchInitialQuery: '',
  searchRequest: 0,
  shortcutsHelpOpen: false,
  completedOpen: false,
  toasts: [],

  initialize: loadSnapshot,

  resetPriorities: async (ids) => {
    try {
      const result = await unwrap(window.rea.tasks.resetPriorities({ ids }))
      await get().refresh()
      void get().refreshHistoryStatus()
      void get().notifyUndoable(currentT()('priorityReview.converted', { count: result.count }))
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  requestRowAction: (taskId, action) => {
    rowActionNonce += 1
    set({ rowAction: { taskId, action, nonce: rowActionNonce } })
  },

  toggleCollapsed: (id) => {
    get().setCollapsedMany([id], !get().collapsedTaskIds.includes(id))
  },

  moveTasks: async (input) => {
    try {
      await applyTaskChanges(() => unwrap(window.rea.tasks.move(input)))
      void get().refreshHistoryStatus()
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  indentTask: async (id) => {
    const tasks = get().tasks
    const task = tasks.find((item) => item.id === id)
    if (!task) return false
    const parentId = indentTarget(tasks, task)
    if (!parentId) {
      get().notify(currentT()('subtasks.cannotIndent'))
      return false
    }
    return get().moveTasks({ ids: [id], parentId })
  },

  outdentTask: async (id) => {
    const tasks = get().tasks
    const task = tasks.find((item) => item.id === id)
    const target = task ? outdentTarget(tasks, task) : null
    if (!target) return false
    return get().moveTasks({ ids: [id], parentId: target.parentId, childOrder: target.childOrder })
  },

  duplicateTask: async (id) => {
    try {
      const copy = await unwrap(window.rea.tasks.duplicate(id))
      await get().refresh()
      void get().notifyUndoable(currentT()('taskMenu.duplicated'))
      return copy
    } catch (error) {
      get().notify(messageOf(error))
      return null
    }
  },

  copyTaskLink: async (id) => {
    try {
      await unwrap(window.rea.desktop.copyText(`reado://task/${id}`))
      get().notify(currentT()('taskMenu.linkCopied'), 'success')
    } catch (error) {
      get().notify(messageOf(error))
    }
  },

  loadProductivity: async () => {
    const request = ++productivityRequest
    try {
      const productivity = await unwrap(window.rea.productivity.stats())
      if (request === productivityRequest) set({ productivity })
    } catch (error) {
      if (request === productivityRequest) get().notify(messageOf(error))
    }
  },

  notifyUndoable: async (message, step) => {
    let seq = step ?? null
    if (step === undefined) {
      try {
        const history = await unwrap(window.rea.history.status())
        set({ history })
        seq = history.undoSeq
      } catch {
        // Without the step, the toast simply has no button.
      }
    }
    get().notify(
      message,
      'success',
      seq === null ? undefined : { label: currentT()('common.undo'), run: () => void get().undo(seq) }
    )
  },

  setHistoryStatus: (history) => {
    const current = get().history
    if (current.canUndo !== history.canUndo || current.canRedo !== history.canRedo || current.undoSeq !== history.undoSeq) {
      set({ history })
    }
  },

  refreshHistoryStatus: async () => {
    try {
      const history = await unwrap(window.rea.history.status())
      set({ history })
    } catch {
      // History is an enhancement; a failure must not block the app.
    }
  },

  undo: async (expectedSeq) => {
    try {
      const result = await unwrap(
        window.rea.history.undo(expectedSeq === undefined ? undefined : { expectedSeq })
      )
      if (!result.performed) {
        const t = currentT()
        get().notify(
          result.error === 'history.stale'
            ? t('history.stale')
            : result.error
              ? t('history.droppedUndo')
              : t('history.nothingToUndo')
        )
        set({ history: statusOf(result) })
        return false
      }
      await get().refresh()
      await get().refreshArchive()
      set({ history: statusOf(result) })
      get().notify(historyToast(result, 'undone', currentT()), 'success')
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  refreshArchive: async () => {
    const request = ++archiveRequest
    try {
      const archiveSnapshot = await unwrap(window.rea.archive.list())
      if (request === archiveRequest) set({ archiveSnapshot, archiveLoaded: true, archiveError: null })
    } catch (error) {
      if (request === archiveRequest) set({ archiveError: messageOf(error), archiveLoaded: false })
    }
  },

  archiveTasks: async (ids) => {
    try {
      const result = await unwrap(window.rea.archive.archiveTasks({ ids }))
      await get().refresh()
      await get().refreshArchive()
      void get().notifyUndoable(currentT()('toasts.archived', { count: result.count }), result.undoSeq)
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  restoreArchivedTasks: async (ids, expectedArchivedAt) => {
    try {
      const result = await unwrap(window.rea.archive.restoreTasks({ ids, expectedArchivedAt }))
      await get().refresh()
      await get().refreshArchive()
      void get().refreshHistoryStatus()
      get().notify(
        result.movedToInbox > 0
          ? currentT()('archiveView.restoredMoved', { count: result.count, moved: result.movedToInbox })
          : currentT()('archiveView.restored', { count: result.count }),
        'success'
      )
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  archiveProject: async (id) => {
    try {
      // Subprojects go with it (plan E16c): leave the view if it is one.
      const subtree = new Set([id, ...projectDescendantIds(get().projects, id)])
      const result = await unwrap(window.rea.archive.archiveProject(id))
      await get().refresh()
      await get().refreshArchive()
      void get().refreshHistoryStatus()
      set((state) => ({
        activeView:
          state.activeView.type === 'project' && subtree.has(state.activeView.id)
            ? { type: 'inbox' }
            : state.activeView
      }))
      get().notify(
        currentT()('archiveView.projectArchived', { count: result.count }),
        'success'
      )
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  restoreArchivedProject: async (id, expectedArchivedAt) => {
    try {
      await unwrap(window.rea.archive.restoreProject(id, expectedArchivedAt))
      await get().refresh()
      await get().refreshArchive()
      void get().refreshHistoryStatus()
      get().notify(currentT()('archiveView.projectRestored'), 'success')
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  redo: async () => {
    try {
      const result = await unwrap(window.rea.history.redo())
      if (!result.performed) {
        const t = currentT()
        get().notify(result.error ? t('history.droppedRedo') : t('history.nothingToRedo'))
        set({ history: statusOf(result) })
        return false
      }
      await get().refresh()
      await get().refreshArchive()
      set({ history: statusOf(result) })
      get().notify(historyToast(result, 'redone', currentT()), 'success')
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  refresh: loadSnapshot,

  setActiveView: (view, after) => {
    dismissSidebar(get())
    // As the original (plan E69): Productivity opens over the current view.
    if (view.type === 'productivity') {
      set({ productivityOpen: true })
      after?.()
      return
    }
    const sameView = JSON.stringify(view) === JSON.stringify(get().activeView)
    leaveDrafts(() => {
      set((state) => ({
        viewHistory: viewHistoryPush(state.viewHistory, state.activeView, view),
        ...leaveView(view)
      }))
      after?.()
    }, sameView ? 'panel' : 'view')
  },

  // Changing a report filter updates its link without adding a history step.
  setActivityProject: (projectId) => {
    if (get().activeView.type === 'activity') set({ activeView: { type: 'activity', projectId } })
  },

  productivityOpen: false,
  closeProductivity: () => set({ productivityOpen: false }),

  goBack: () => {
    const step = viewHistoryBack(get().viewHistory, get().activeView)
    if (!step) return
    dismissSidebar(get())
    leaveDrafts(() => set({ viewHistory: step.history, ...leaveView(step.view) }))
  },

  goForward: () => {
    const step = viewHistoryForward(get().viewHistory, get().activeView)
    if (!step) return
    dismissSidebar(get())
    leaveDrafts(() => set({ viewHistory: step.history, ...leaveView(step.view) }))
  },

  openTask: (id, options) =>
    leaveDrafts(() => set({
      panelFocus: options?.focus ?? null,
      selectedTaskId: id,
      searchOpen: false,
      commandOpen: false,
      preferencesOpen: false,
      shortcutsHelpOpen: false
    }), 'panel'),

  closeTask: () => leaveDrafts(() => set({ selectedTaskId: null }), 'panel'),

  openQuickAdd: (defaults = {}) =>
    set({
      quickAddOpen: true,
      quickAddDefaults: defaults,
      searchOpen: false,
      commandOpen: false,
      preferencesOpen: false,
      shortcutsHelpOpen: false
    }),

  closeQuickAdd: () => set({ quickAddOpen: false, quickAddDefaults: {} }),

  // One Quick Find (plan E46, decision 25): Ctrl+K searches with the commands
  // mixed in; Ctrl+Shift+P opens it on the commands. Both remember which
  // task row had the focus, for that task's commands.
  openSearch: (query = '') =>
    set({
      searchInitialQuery: typeof query === 'string' ? query : '',
      searchRequest: get().searchRequest + 1,
      paletteTaskId: focusedTaskId(),
      searchMode: 'all',
      searchOpen: true,
      quickAddOpen: false,
      commandOpen: false,
      preferencesOpen: false,
      shortcutsHelpOpen: false
    }),
  closeSearch: () => set({ searchOpen: false }),

  openCommandPalette: () =>
    set({
      paletteTaskId: focusedTaskId(),
      searchMode: 'commands',
      searchInitialQuery: '',
      searchRequest: get().searchRequest + 1,
      searchOpen: true,
      commandOpen: false,
      quickAddOpen: false,
      preferencesOpen: false,
      shortcutsHelpOpen: false
    }),
  closeCommandPalette: () => set({ searchOpen: false }),

  openPreferences: (section = 'general') =>
    set({
      preferencesOpen: true,
      preferencesSection: section,
      searchOpen: false,
      quickAddOpen: false,
      commandOpen: false,
      shortcutsHelpOpen: false
    }),
  closePreferences: () => set({ preferencesOpen: false }),

  openShortcutsHelp: () =>
    set({
      shortcutsHelpOpen: true,
      searchOpen: false,
      quickAddOpen: false,
      commandOpen: false,
      preferencesOpen: false
    }),
  closeShortcutsHelp: () => set({ shortcutsHelpOpen: false }),

  setCompletedOpen: (open) => set({ completedOpen: open }),

  createTask: async (input, attachments) => {
    try {
      const task = await unwrap(
        attachments && attachments.length > 0
          ? window.rea.tasks.createWithAttachments(input, attachments)
          : window.rea.tasks.create(input)
      )
      set((state) => ({ tasks: sortTasks([...state.tasks, task]) }))
      void get().refreshHistoryStatus()
      // Resolve locally created destinations before a second submission.
      if (input.newProjectName || input.newSectionName) await get().refresh()
      else if (task.labelIds.some((id) => !get().labels.some((label) => label.id === id))) {
        void get().refresh()
      }
      // Created in a filter view but outside the filter: say where it went (E32.5).
      const view = get().activeView
      if (view.type === 'filter') {
        const filter = get().filters.find((item) => item.id === view.id)
        const state = get()
        if (
          filter &&
          runFilter(filter.query, {
            tasks: [task],
            projects: state.projects,
            labels: state.labels,
            sections: state.sections,
            startOfWeek: state.settings.startOfWeek
          }).tasks.length === 0
        ) {
          const t = currentT()
          state.notify(t('filters.createdOutside'), 'success', {
            label: t('filters.openTask'),
            run: () => get().openTask(task.id)
          })
        }
      }
      return task
    } catch (error) {
      get().notify(messageOf(error))
      return null
    }
  },

  updateTask: async (input) => {
    try {
      const task = await unwrap(window.rea.tasks.update(input))
      set((state) => ({
        tasks: sortTasks(state.tasks.map((item) => (item.id === task.id ? task : item)))
      }))
      // Moving a parent changes the whole subtree. Refresh before the
      // editor returns focus or starts the next operation.
      if (input.projectId !== undefined || input.sectionId !== undefined ||
          task.labelIds.some((id) => !get().labels.some((label) => label.id === id))) {
        await get().refresh()
      }
      void get().refreshHistoryStatus()
      return task
    } catch (error) {
      get().notify(messageOf(error))
      if (input.expected) await get().refresh()
      return null
    }
  },

  createTasks: async (inputs) => {
    try {
      const { tasks: created, undoSeq } = await unwrap(window.rea.tasks.createMany(inputs))
      set((state) => ({ tasks: sortTasks([...state.tasks, ...created]) }))
      if (inputs.some(input => input.newProjectName || input.newSectionName)) await get().refresh()
      else void get().refresh()
      void get().notifyUndoable(currentT()('toasts.created', { count: created.length }), undoSeq)
      return created
    } catch (error) {
      get().notify(messageOf(error))
      return null
    }
  },

  pasteFilesAsTasks: async (files, projectId) => {
    let created = 0
    try {
      const onDisk = await unwrap(window.rea.attachments.stageFiles(files))
      const staged = [...onDisk]
      if (staged.length === 0) {
        for (const file of files.filter((item) => item.type.startsWith('image/')).slice(0, 5)) {
          const image = await unwrap(window.rea.attachments.stageImage(file))
          if (image) staged.push(image)
        }
      }
      for (const file of staged) {
        const task = await unwrap(
          window.rea.tasks.createWithAttachments({ content: file.name, projectId, sectionId: null }, [file])
        )
        set((state) => ({ tasks: sortTasks([...state.tasks, task]) }))
        created += 1
      }
      if (created > 0) void get().notifyUndoable(currentT()('toasts.created', { count: created }))
    } catch (error) {
      get().notify(messageOf(error))
    }
    return created
  },

  toggleTask: async (id, completed, forever) => {
    try {
      const { undoSeq, ...task } = await unwrap(window.rea.tasks.toggle({ id, completed, ...(forever ? { forever } : {}) }))
      set((state) => ({
        tasks: sortTasks(state.tasks.map((item) => (item.id === task.id ? task : item)))
      }))
      // A recurring completion advanced the task and its subtasks and logged
      // a completion shown under "Concluídas": reload everything.
      if (task.isRecurring && completed) void get().refresh()
      // In a task of its own: creating the AudioContext the first time takes
      // ~30 ms, which made completing a long task (seen in the E36 pass).
      if (completed && get().settings.completedSound) setTimeout(playCompleteSound, 0)
      if (completed) {
        const message = await completionMessage(get().settings, (productivity) => set({ productivity }))
        void get().notifyUndoable(message, undoSeq ?? null)
      } else void get().refreshHistoryStatus()
      return task
    } catch (error) {
      get().notify(messageOf(error))
      return null
    }
  },

  bulkTasks: async (input) => {
    try {
      const result = await applyTaskChanges(() => unwrap(window.rea.tasks.bulk(input)))
      // Reconcile the archive even when another window already archived the rows.
      if (input.action === 'archive') await get().refreshArchive()
      // No undo button for a stale list or a no-op.
      if (!result?.count) return true
      // Recurring completions advance and log what "Concluídas" shows: those
      // still need the full reload, as in toggleTask.
      if (input.action === 'complete' && input.completed && result.tasks.some((task) => task.isRecurring)) {
        await get().refresh()
      }
      const t = currentT()
      const key = input.action === 'archive' ? 'toasts.archived'
        : input.action === 'duplicate' ? 'toasts.duplicated'
        : input.action === 'postpone' ? 'toasts.postponed'
        : 'toasts.updated'
      void get().notifyUndoable(t(key, { count: result.count }), result.undoSeq ?? null)
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  deleteTask: async (id, expectedArchivedAt) => {
    try {
      const result = await applyTaskChanges(async () => {
        const { removedIds, undoSeq } = await unwrap(window.rea.tasks.delete(id, expectedArchivedAt))
        return { tasks: [], removedIds, count: 1, undoSeq }
      })
      if (!result) return true
      const { selectedTaskId, tasks } = get()
      if (selectedTaskId && result.removedIds.includes(selectedTaskId) && !tasks.some(task => task.id === selectedTaskId)) {
        set({ selectedTaskId: null })
      }
      void get().notifyUndoable(currentT()('toasts.deleted'), result.undoSeq ?? null)
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  reorderTasks: async (input) => {
    try {
      await applyTaskChanges(() => unwrap(window.rea.tasks.reorder(input)))
      void get().refreshHistoryStatus()
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  createProject: async (input) => {
    try {
      const project = await unwrap(window.rea.projects.create(input))
      set((state) => ({ projects: sortProjects([...state.projects, project]) }))
      void get().refreshHistoryStatus()
      return project
    } catch (error) {
      get().notify(messageOf(error))
      return null
    }
  },

  updateProject: async (input) => {
    try {
      const project = await unwrap(window.rea.projects.update(input))
      set((state) => ({
        projects: sortProjects(
          state.projects.map((item) => (item.id === project.id ? project : item))
        )
      }))
      void get().refreshHistoryStatus()
      return project
    } catch (error) {
      get().notify(messageOf(error))
      return null
    }
  },

  duplicateProject: async (id) => {
    try {
      await unwrap(window.rea.projects.duplicate(id))
      // Sections, tasks and the copied view options (plan E25c).
      await get().refresh()
      void get().notifyUndoable(currentT()('projects.duplicated'))
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  deleteProject: async (id) => {
    try {
      await unwrap(window.rea.projects.delete(id))
      set((state) => {
        // The subprojects are deleted with it (plan E16c).
        const projectIds = new Set([id, ...projectDescendantIds(state.projects, id)])
        const sectionIds = new Set(
          state.sections
            .filter((section) => projectIds.has(section.projectId))
            .map((section) => section.id)
        )
        return {
          projects: state.projects.filter((project) => !projectIds.has(project.id)),
          sections: state.sections.filter((section) => !projectIds.has(section.projectId)),
          tasks: state.tasks.filter(
            (task) =>
              !(task.projectId && projectIds.has(task.projectId)) &&
              (!task.sectionId || !sectionIds.has(task.sectionId))
          ),
          activeView:
            state.activeView.type === 'project' && projectIds.has(state.activeView.id)
              ? { type: 'inbox' }
              : state.activeView
        }
      })
      void get().refreshHistoryStatus()
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  reorderProjects: async (input) => {
    try {
      const projects = await unwrap(window.rea.projects.reorder(input))
      set({ projects: sortProjects(projects) })
      void get().refreshHistoryStatus()
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  createSection: async (input) => {
    try {
      const section = await unwrap(window.rea.sections.create(input))
      set((state) => ({ sections: sortSections([...state.sections, section]) }))
      return section
    } catch (error) {
      get().notify(messageOf(error))
      return null
    }
  },

  updateSection: async (input) => {
    try {
      const section = await unwrap(window.rea.sections.update(input))
      set((state) => ({
        sections: sortSections(
          state.sections.map((item) => (item.id === section.id ? section : item))
        )
      }))
      return section
    } catch (error) {
      get().notify(messageOf(error))
      return null
    }
  },

  deleteSection: async (id) => {
    try {
      await unwrap(window.rea.sections.delete(id))
      // The tasks leave with the section (plan E24a); one Undo brings both back.
      await get().refresh()
      void get().notifyUndoable(currentT()('sections.deleted'))
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  duplicateSection: async (id) => {
    try {
      await unwrap(window.rea.sections.duplicate(id))
      await get().refresh()
      void get().notifyUndoable(currentT()('sections.duplicated'))
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  copyLink: async (url, copiedMessage) => {
    try {
      await unwrap(window.rea.desktop.copyText(url))
      get().notify(copiedMessage, 'success')
    } catch (error) {
      get().notify(messageOf(error))
    }
  },

  copySectionLink: async (id) => {
    try {
      await unwrap(window.rea.desktop.copyText(`reado://section/${id}`))
      get().notify(currentT()('sections.linkCopied'), 'success')
    } catch (error) {
      get().notify(messageOf(error))
    }
  },

  moveSection: async (id, projectId, expectedProjectId) => {
    try {
      const { undoSeq } = await unwrap(window.rea.sections.move(id, projectId, expectedProjectId))
      await get().refresh()
      void get().notifyUndoable(currentT()('sections.moved'), undoSeq)
      return true
    } catch (error) {
      await get().refresh()
      get().notify(messageOf(error))
      return false
    }
  },

  archiveSection: async (id) => {
    try {
      const { undoSeq } = await unwrap(window.rea.archive.archiveSection(id))
      // The active tasks go with it (plan E25a); one Undo brings both back.
      await get().refresh()
      await get().refreshArchive()
      void get().notifyUndoable(currentT()('sections.archived'), undoSeq)
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  restoreArchivedSection: async (id, expectedArchivedAt) => {
    try {
      const { undoSeq } = await unwrap(window.rea.archive.restoreSection(id, expectedArchivedAt))
      await get().refresh()
      await get().refreshArchive()
      void get().notifyUndoable(currentT()('sections.restored'), undoSeq)
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  reorderSections: async (input) => {
    try {
      const sections = await unwrap(window.rea.sections.reorder(input))
      set({ sections: sortSections(sections) })
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  createLabel: async (name, options) => {
    try {
      const label = await unwrap(
        window.rea.labels.create(options?.labelOrder !== undefined ? { name, labelOrder: options.labelOrder } : { name })
      )
      set((state) => ({ labels: sortLabels([...state.labels, label]) }))
      void get().refreshHistoryStatus()
      return label
    } catch (error) {
      get().notify(messageOf(error))
      return null
    }
  },

  updateLabel: async (input) => {
    try {
      const label = await unwrap(window.rea.labels.update(input))
      set((state) => ({
        labels: sortLabels(state.labels.map((item) => (item.id === label.id ? label : item)))
      }))
      void get().refreshHistoryStatus()
      return label
    } catch (error) {
      if (input.expected) await get().refresh()
      get().notify(messageOf(error))
      return null
    }
  },

  deleteLabel: async (id) => {
    try {
      await unwrap(window.rea.labels.delete(id))
      set((state) => ({
        labels: state.labels.filter((label) => label.id !== id),
        tasks: state.tasks.map((task) =>
          task.labelIds.includes(id)
            ? { ...task, labelIds: task.labelIds.filter((labelId) => labelId !== id) }
            : task
        ),
        activeView:
          state.activeView.type === 'label' && state.activeView.id === id
            ? { type: 'inbox' }
            : state.activeView
      }))
      void get().refreshHistoryStatus()
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  reorderLabels: async (input) => {
    try {
      const labels = await unwrap(window.rea.labels.reorder(input))
      set({ labels: sortLabels(labels) })
      void get().refreshHistoryStatus()
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  reorderFilters: async (input) => {
    try {
      const filters = await unwrap(window.rea.filters.reorder(input))
      set({ filters: sortFilters(filters) })
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  duplicateFilter: async (id) => {
    try {
      await unwrap(window.rea.filters.duplicate(id))
      await refreshAfterWrite()
    } catch (error) {
      await get().refresh()
      get().notify(messageOf(error))
    }
  },

  createFilter: async (input) => {
    try {
      const filter = await unwrap(window.rea.filters.create(input))
      // The write succeeded. If both reads failed, close the form without
      // inserting an unverified row or inviting a second submission.
      if (!await refreshAfterWrite()) return { filter, confirmed: false }
      const saved = get().filters.find(item => item.id === filter.id)
      return saved ? { filter: saved, confirmed: true } : null
    } catch (error) {
      if (input.placement) await get().refresh()
      get().notify(messageOf(error))
      return null
    }
  },

  updateFilter: async (input) => {
    try {
      const filter = await unwrap(window.rea.filters.update(input))
      set((state) => ({
        filters: sortFilters(
          state.filters.map((item) => (item.id === filter.id ? filter : item))
        )
      }))
      return filter
    } catch (error) {
      if (input.expected) await get().refresh()
      get().notify(messageOf(error))
      return null
    }
  },

  deleteFilter: async (id) => {
    try {
      await unwrap(window.rea.filters.delete(id))
      set((state) => ({
        filters: state.filters.filter((filter) => filter.id !== id),
        activeView:
          state.activeView.type === 'filter' && state.activeView.id === id
            ? { type: 'inbox' }
            : state.activeView
      }))
      void get().notifyUndoable(currentT()('filters.deleted'))
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  createTemplateFromProject: async (input) => {
    try {
      const template = await unwrap(window.rea.templates.createFromProject(input))
      // Another window may already have applied or undone this write.
      await refreshAfterWrite()
      return template
    } catch (error) {
      get().notify(messageOf(error))
      return null
    }
  },

  importTemplateCsv: async () => {
    try {
      const template = await unwrap(window.rea.templates.importCsv())
      if (!template) return
      await refreshAfterWrite()
      void get().notifyUndoable(currentT()('projectCsv.templateCreated', { name: template.name }), template.undoSeq)
    } catch (error) {
      get().notify(messageOf(error))
    }
  },

  createProjectFromTemplate: async (input) => {
    const { activeView, viewHistory, selectedTaskId } = get()
    try {
      const project = await unwrap(window.rea.templates.createProject(input))
      // The template creates sections, tasks and labels in one main-process
      // transaction; refresh the snapshot so the renderer sees them.
      await get().refresh()
      const current = get()
      if (!input.projectId && current.activeView === activeView && current.viewHistory === viewHistory &&
          current.selectedTaskId === selectedTaskId && !current.preferencesOpen && !current.searchOpen &&
          !current.commandOpen && !current.shortcutsHelpOpen && !current.completedOpen &&
          current.projects.some(item => item.id === project.id)) {
        current.setActiveView({ type: 'project', id: project.id })
      }
      return project
    } catch (error) {
      get().notify(messageOf(error))
      return null
    }
  },

  deleteTemplate: async (id) => {
    try {
      const { undoSeq } = await unwrap(window.rea.templates.delete(id))
      await refreshAfterWrite()
      void get().notifyUndoable(currentT()('toasts.templateDeleted'), undoSeq)
      void get().refreshHistoryStatus()
      return true
    } catch (error) {
      get().notify(messageOf(error))
      return false
    }
  },

  updateSettings: async (patch, viewEdit) => {
    const request = ++requestNumber
    try {
      const settings = await unwrap(window.rea.settings.update({ patch, viewEdit }))
      // Refresh the project and its options together, also after a conflict.
      if (viewEdit?.project) {
        await get().refresh()
        return true
      }
      if (request >= acceptedSettings) {
        acceptedSettings = request
        set({ settings })
      }
      return true
    } catch (error) {
      get().notify(messageOf(error))
      if (viewEdit) await get().refresh()
      return false
    }
  },

  notify: (message, kind = 'error', action) => {
    toastId += 1
    const toast: ToastMessage = { id: toastId, kind, message, ...(action ? { action } : {}) }
    set((state) => ({ toasts: enqueueToast(state.toasts, toast) }))
  },

  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }))
}))
