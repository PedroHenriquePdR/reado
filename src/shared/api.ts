import type { AutomaticBackupState, BackupIssue, BackupPreview, MergedBackup, RecoveredBackup, RecoveryKey, RecoveryMode } from './backup'
import type { FocusCommand, FocusPeriod, FocusReport, FocusStatus } from './focus'
import type { DeepLinkTarget, QuickAddPrefill } from './deeplink'
import type { RecurrenceMode } from './recurrence'
import type { TodoistImportSummary } from './todoist-import'
import type {
  ActivityEvent,
  ActivityEventType,
  ActivityKind,
  ActivityObjectType,
  AppSettings,
  AppSnapshot,
  ArchiveSnapshot,
  Comment,
  CompletionRecord,
  DurationUnit,
  Filter,
  Label,
  Priority,
  PriorityReview,
  ProductivityData,
  Project,
  ProjectViewStyle,
  Reminder,
  Section,
  Task,
  Template,
  UpdateStatus
} from './types'

export type ApiResult<T> =
  | { ok: true; data: T }
  /** `code` is stable (e.g. 'task.notFound', 'validation.invalid'). */
  | { ok: false; error: string; code?: string }

export interface CreateTaskInput {
  /** Import only (plan E35b; the IPC schema does not take them): the order
   * in Today and the original's time zone, kept as information (decision 17). */
  dayOrder?: number | null
  dueTimezone?: string | null
  /** New destinations go in the same transaction as the tasks. */
  newProjectName?: string
  newSectionName?: string
  content: string
  description?: string
  projectId?: string | null
  sectionId?: string | null
  parentId?: string | null
  priority?: Priority
  dueDate?: string | null
  /** A day, AAAA-MM-DD; with a time it is refused (plan E42). */
  deadline?: string | null
  /** Plan E43: minutes, 1–1,439 (null removes it). */
  durationAmount?: number | null
  durationUnit?: DurationUnit | null
  /** ISO instant in the current zone. The main process stores its local time. */
  dueDatetime?: string | null
  dueString?: string | null
  recurrence?: string | null
  recurrenceMode?: RecurrenceMode
  labelNames?: string[]
  labelIds?: string[]
  reminders?: NewReminder[]
  /** Position among its siblings ("Adicionar acima/abaixo"); default: last. */
  childOrder?: number
}

/** Only compare fields touched by this edit, so another window can update the rest. */
export type TaskEditBase = Partial<Pick<Task,
  'content' | 'description' | 'priority' | 'projectId' | 'sectionId' | 'parentId' |
  'dueDate' | 'dueDatetime' | 'dueString' | 'recurrence' | 'recurrenceMode' |
  'durationAmount' | 'durationUnit' | 'deadline' | 'labelIds' | 'isCompleted'
>>

export type NewReminder = { remindAt: string } | { relativeMinutes: number }

export interface ReminderEdits {
  add: NewReminder[]
  remove: string[]
}

export interface UpdateTaskInput {
  id: string
  expected?: TaskEditBase
  reminderEdits?: ReminderEdits
  content?: string
  description?: string
  projectId?: string | null
  sectionId?: string | null
  parentId?: string | null
  priority?: Priority
  dueDate?: string | null
  /** A day, AAAA-MM-DD; with a time it is refused (plan E42). */
  deadline?: string | null
  /** Plan E43: minutes, 1–1,439 (null removes it). */
  durationAmount?: number | null
  durationUnit?: DurationUnit | null
  /** ISO instant in the current zone. The main process stores its local time. */
  dueDatetime?: string | null
  dueString?: string | null
  recurrence?: string | null
  recurrenceMode?: RecurrenceMode
  labelNames?: string[]
  labelIds?: string[]
  childOrder?: number
}

export interface ToggleTaskInput {
  id: string
  completed: boolean
  /** "Concluir para sempre" (plan E40b): a recurring task is completed instead of advancing. */
  forever?: boolean
}

/** Use a local row reference only for malformed keys in old backups. */
export type CompletionCursor = Pick<CompletionRecord, 'completedAt' | 'id'> | { legacyRow: number; fingerprint: string }
export type CompletionListItem = CompletionRecord & { cursor: CompletionCursor }

/** The last displayed occurrence resolves ties even if another window reopens it. */
export interface CompletionQuery {
  projectId?: string | null
  since?: string
  until?: string
  before?: CompletionCursor
  limit?: number
}

/** A page of the activity (plan E25e). `projectId` 'inbox' is the Inbox. */
export interface ActivityQuery {
  projectId?: string
  taskId?: string
  eventTypes?: ActivityEventType[]
  objectTypes?: ActivityObjectType[]
  /** Object and event together ("task:completed"), as the original's filter. */
  kinds?: ActivityKind[]
  /** Day range, AAAA-MM-DD, inclusive. */
  from?: string
  to?: string
  before?: number
  limit?: number
}

export interface ReorderTaskItem {
  id: string
  /** Order in the project (or the Inbox). */
  childOrder?: number
  /** Order inside the day, in Hoje and Em breve (plan E17b). */
  dayOrder?: number
  projectId?: string | null
  sectionId?: string | null
}

export interface ReorderTasksInput {
  items: ReorderTaskItem[]
  /** The entire visible day before the drag, even the rows whose order is unchanged. */
  expectedDay?: Array<Pick<Task,
    'id' | 'projectId' | 'sectionId' | 'parentId' | 'isCompleted' |
    'dueDate' | 'dueDatetime' | 'childOrder' | 'dayOrder'
  >>
}

/**
 * Moves tasks with their subtasks (plan E14). With `parentId` the subtree
 * goes under that task (and to its project/section); `null` makes them top
 * level. Without it, a container move leaves the parent behind.
 */
/**
 * Tasks an action touched, as they are now (plan E36e): moving, reordering
 * and bulk actions answer with this, and the store merges it.
 */
export interface TaskChanges {
  count: number
  /** Undo step captured before returning a bulk action to the renderer. */
  undoSeq?: number | null
  /** Touched tasks that are active, with their current values. */
  tasks: Task[]
  /** Touched tasks that left the active list (deleted or archived). */
  removedIds: string[]
}

export type MoveOrigin = Pick<Task, 'id' | 'projectId' | 'sectionId' | 'parentId'>

export interface MoveTasksInput {
  ids: string[]
  expected?: MoveOrigin[]
  parentId?: string | null
  projectId?: string | null
  sectionId?: string | null
  /** Position among the new siblings (one task only; default: last). */
  childOrder?: number
}

export type BulkTaskAction =
  | { action: 'duplicate'; ids: string[] }
  | { action: 'complete'; ids: string[]; completed: boolean }
  | { action: 'delete'; ids: string[] }
  | {
      action: 'move'
      ids: string[]
      expected?: MoveOrigin[]
      projectId: string | null
      sectionId: string | null
    }
  | { action: 'priority'; ids: string[]; priority: Priority }
  /** New day for each task, keeping its time (plan E12); null removes the date. */
  | {
      action: 'schedule'
      ids: string[]
      dueDate: string | null
      /** A picker can outlive a change in another window. Check each original date by task id. */
      expected?: Array<TaskEditBase & { id: string }>
    }
  | { action: 'deadline'; ids: string[]; deadline: string | null }
  | { action: 'labels'; ids: string[]; addLabelIds: string[]; removeLabelIds: string[] }
  | { action: 'archive'; ids: string[] }
  /** "Adiar" (plan E40a): each task to its own next day, keeping its time. */
  | { action: 'postpone'; ids: string[]; expected?: Array<TaskEditBase & { id: string }> }

export interface ArchiveTasksInput {
  ids: string[]
}

/** Snapshot from when the user opened Edit or Delete, across windows. */
export type CommentVersion = Comment['version']

export interface UpdateCommentInput {
  expected?: CommentVersion
  id: string
  content: string
  /** Attachments taken out in the edit, as the original's bin (plan E68). */
  removeAttachmentIds?: string[]
}

export interface CreateCommentInput {
  /** A task's comment; leave it out for a project comment (plan E71). */
  taskId?: string
  /** A project comment's project; null = the Inbox's (plan E71). */
  projectId?: string | null
  content: string
  attachments?: PickedFile[]
}

/**
 * A file chosen in the main process dialog. The renderer never sees the
 * path: `token` refers to it and is valid for one hour, once.
 */
export interface PickedFile {
  token: string
  /** Only for recognizing a repeated file choice during this session. */
  selectionId?: string
  name: string
  size: number
  mimeType: string
}

export interface ReorderProjectItem {
  id: string
  childOrder: number
  /** New parent when the drop changes the level (plan E16b). */
  parentId?: string | null
}

export interface ReorderProjectsInput {
  items: ReorderProjectItem[]
}

export interface ReorderSectionItem {
  id: string
  sectionOrder: number
}

export interface ReorderSectionsInput {
  items: ReorderSectionItem[]
}

export interface CreateProjectInput {
  name: string
  color?: string
  parentId?: string | null
  viewStyle?: ProjectViewStyle
  description?: string
  /** Where among its siblings, as "Adicionar projeto acima/abaixo" (E58); else last. */
  childOrder?: number
}

export interface UpdateProjectInput {
  id: string
  name?: string
  color?: string
  /** Moves the project under another one, or to the top level (null). */
  parentId?: string | null
  isFavorite?: boolean
  viewStyle?: ProjectViewStyle
  description?: string
  childOrder?: number
}

export interface CreateSectionInput {
  projectId: string
  name: string
}

export interface UpdateSectionInput {
  id: string
  name?: string
  sectionOrder?: number
}

export interface CreateLabelInput {
  name: string
  color?: string
  /** Position between two labels ("Adicionar etiqueta acima/abaixo", plan E78); the end when absent. */
  labelOrder?: number
}

export interface UpdateLabelInput {
  id: string
  expected?: Pick<Label, 'name' | 'color' | 'isFavorite'>
  name?: string
  color?: string
  isFavorite?: boolean
}

export interface ReorderLabelItem {
  id: string
  labelOrder: number
}

export interface ReorderLabelsInput {
  items: ReorderLabelItem[]
}

export interface CreateFilterInput {
  placement?: { id: string; position: 'above' | 'below'; expectedOrder: number }
  name: string
  query: string
  color?: string
  isFavorite?: boolean
}

export interface ReorderFilterItem {
  id: string
  filterOrder: number
}

export interface ReorderFiltersInput {
  items: ReorderFilterItem[]
}

export interface UpdateFilterInput {
  id: string
  expected?: Pick<Filter, 'name' | 'query' | 'color' | 'isFavorite'>
  name?: string
  query?: string
  color?: string
  isFavorite?: boolean
  description?: string
}

/** A gesture in Mostrar. Only this view is in patch.viewOptions. */
export interface ViewEdit {
  key: string
  before: AppSettings['viewOptions'][string]
  /** Reset and its undo change the entire view, including its layout. */
  replace?: boolean
  project?: { from: ProjectViewStyle; to: ProjectViewStyle }
}

export interface UpdateSettingsInput {
  patch: Partial<AppSettings>
  viewEdit?: ViewEdit
}

export interface CreateTemplateInput {
  projectId: string
  name: string
  description?: string
}

/** An attachment as the in-app viewer shows it (plan E60). */
export interface AttachmentPreview {
  kind: 'image' | 'text' | 'none'
  /** The file, for images and texts within the size limit. */
  bytes: Uint8Array | null
  mimeType: string
}

export interface CreateProjectFromTemplateInput {
  templateId: string
  name: string
  /**
   * Puts the template's sections and tasks in this project instead of a new
   * one, as the original's "Comece com um modelo" (plan E55); name unused.
   */
  projectId?: string
}

/** A fixed time (`remindAt`) or "N min before the task" (`relativeMinutes`, plan E21a). */
export type CreateReminderInput =
  | { taskId: string; remindAt: string }
  | { taskId: string; relativeMinutes: number }

export interface HistoryStatus {
  canUndo: boolean
  canRedo: boolean
  /** Step the next undo takes (a toast's "Desfazer" asks for exactly it). */
  undoSeq: number | null
}

export interface HistoryResult extends HistoryStatus {
  performed: boolean
  description: string | null
  /** Action code (see @shared/history-actions), null when nothing ran. */
  action: string | null
  /** Arguments of the action (e.g. { count }) to build the localized text. */
  actionArgs?: { count?: number } | null
  /**
   * 'history.invalid' | 'history.applyFailed' when the step was dropped;
   * 'history.stale' when another step came after the one asked for.
   */
  error?: string
}

export interface DesktopApi {
  bootstrap: (legacyCollapsed?: string[]) => Promise<ApiResult<AppSnapshot>>
  tasks: {
    create: (input: CreateTaskInput) => Promise<ApiResult<Task>>
    /** Several tasks in one undo step (plan E40f). */
    createMany: (inputs: CreateTaskInput[]) => Promise<ApiResult<{ tasks: Task[]; undoSeq: number | null }>>
    /** A task with files attached in a comment, in one undo step (plan E19b). */
    createWithAttachments: (input: CreateTaskInput, attachments: PickedFile[]) => Promise<ApiResult<Task>>
    update: (input: UpdateTaskInput) => Promise<ApiResult<Task>>
    collapse: (input: { ids: string[]; collapsed: boolean }) => Promise<ApiResult<string[]>>
    toggle: (input: ToggleTaskInput) => Promise<ApiResult<Task & { undoSeq: number | null }>>
    delete: (id: string, expectedArchivedAt?: string) =>
      Promise<ApiResult<{ id: string; removedIds: string[]; undoSeq: number | null }>>
    reorder: (input: ReorderTasksInput) => Promise<ApiResult<TaskChanges>>
    move: (input: MoveTasksInput) => Promise<ApiResult<TaskChanges>>
    /** Copy with subtasks and labels, right below the original (E11c). */
    duplicate: (id: string) => Promise<ApiResult<Task>>
    bulk: (input: BulkTaskAction) => Promise<ApiResult<TaskChanges>>
    /** P1 review assistant: candidates, then P4 for the chosen ones. */
    priorityReview: () => Promise<ApiResult<PriorityReview>>
    resetPriorities: (input: { ids: string[] }) => Promise<ApiResult<{ count: number }>>
  }
  projects: {
    create: (input: CreateProjectInput) => Promise<ApiResult<Project>>
    update: (input: UpdateProjectInput) => Promise<ApiResult<Project>>
    delete: (id: string) => Promise<ApiResult<{ id: string }>>
    reorder: (input: ReorderProjectsInput) => Promise<ApiResult<Project[]>>
    /** "Cópia de <nome>", right below (plan E25c). */
    duplicate: (id: string) => Promise<ApiResult<Project>>
    /** The original's CSV (plan E49): export, then choose and apply an import. */
    exportCsv: (id: string, relativeDates: boolean) => Promise<ApiResult<{ path: string | null }>>
    pickCsv: () => Promise<ApiResult<{ sections: number; tasks: number; warnings: number } | null>>
    applyCsv: (id: string) => Promise<ApiResult<TodoistImportSummary>>
  }
  sections: {
    create: (input: CreateSectionInput) => Promise<ApiResult<Section>>
    update: (input: UpdateSectionInput) => Promise<ApiResult<Section>>
    delete: (id: string) => Promise<ApiResult<{ id: string }>>
    reorder: (input: ReorderSectionsInput) => Promise<ApiResult<Section[]>>
    /** To the end of another project, with its tasks (plan E25b). */
    move: (id: string, projectId: string, expectedProjectId: string) =>
      Promise<ApiResult<{ section: Section; undoSeq: number | null }>>
    /** "Cópia de <nome>", right below (plan E25d). */
    duplicate: (id: string) => Promise<ApiResult<Section>>
  }
  labels: {
    create: (input: CreateLabelInput) => Promise<ApiResult<Label>>
    update: (input: UpdateLabelInput) => Promise<ApiResult<Label>>
    delete: (id: string) => Promise<ApiResult<{ id: string }>>
    reorder: (input: ReorderLabelsInput) => Promise<ApiResult<Label[]>>
  }
  filters: {
    duplicate: (id: string) => Promise<ApiResult<Filter>>
    create: (input: CreateFilterInput) => Promise<ApiResult<Filter>>
    update: (input: UpdateFilterInput) => Promise<ApiResult<Filter>>
    delete: (id: string) => Promise<ApiResult<{ id: string }>>
    reorder: (input: ReorderFiltersInput) => Promise<ApiResult<Filter[]>>
  }
  settings: {
    update: (input: UpdateSettingsInput) => Promise<ApiResult<AppSettings>>
  }
  comments: {
    list: (taskId: string) => Promise<ApiResult<Comment[]>>
    /** A project's comments; null = the Inbox's (plan E71). */
    listForProject: (projectId: string | null) => Promise<ApiResult<Comment[]>>
    create: (input: CreateCommentInput) => Promise<ApiResult<Comment>>
    delete: (id: string, expected?: CommentVersion) => Promise<ApiResult<{ id: string; undoSeq: number | null }>>
    /** Edits the text (plan E19a); one undo step. */
    update: (input: UpdateCommentInput) => Promise<ApiResult<Comment>>
  }
  attachments: {
    pickFiles: () => Promise<ApiResult<PickedFile[]>>
    /** Files dropped or pasted (plan E19b): the preload takes their paths from the real File objects. */
    stageFiles: (files: File[]) => Promise<ApiResult<PickedFile[]>>
    /** A pasted image (plan E19b): its bytes, up to 50 MB. */
    stageImage: (image: Blob) => Promise<ApiResult<PickedFile | null>>
    open: (id: string) => Promise<ApiResult<{ opened: boolean }>>
    /** What the in-app viewer shows (plan E60): an image's or a text's bytes, or nothing. */
    preview: (id: string) => Promise<ApiResult<AttachmentPreview>>
    /** "Baixar" in the viewer: a copy where the user picks (plan E60). */
    saveAs: (id: string) => Promise<ApiResult<{ saved: boolean }>>
  }
  templates: {
    list: () => Promise<ApiResult<Template[]>>
    createFromProject: (input: CreateTemplateInput) => Promise<ApiResult<Template>>
    createProject: (input: CreateProjectFromTemplateInput) => Promise<ApiResult<Project>>
    delete: (id: string) => Promise<ApiResult<{ id: string; undoSeq: number | null }>>
    /** A CSV as a template (plan E49c); null when no file was chosen. */
    importCsv: () => Promise<ApiResult<(Template & { undoSeq: number | null }) | null>>
  }
  reminders: {
    list: (taskId: string) => Promise<ApiResult<Reminder[]>>
    create: (input: CreateReminderInput) => Promise<ApiResult<Reminder>>
    delete: (id: string) => Promise<ApiResult<{ id: string }>>
    /** Shows a sample reminder notification now (plan E21d); false = the system has none. */
    test: () => Promise<ApiResult<{ shown: boolean }>>
  }
  desktop: {
    /** The count, and the Windows overlay image drawn by the renderer (E28a). */
    setBadge: (count: number, image?: string | null) => Promise<ApiResult<{ count: number }>>
    /** The renderer has no clipboard access (E11d). */
    copyText: (text: string) => Promise<ApiResult<{ copied: boolean }>>
    showMainWindow: () => Promise<ApiResult<{ shown: boolean }>>
    hideQuickAdd: () => Promise<ApiResult<{ hidden: boolean }>>
    quickAddDone: () => Promise<ApiResult<{ done: boolean }>>
    /** The global quick add shortcut really registered; null when none was free. */
    quickAddShortcut: () => Promise<ApiResult<{ accelerator: string | null }>>
    /** Both global shortcuts in effect and why one is missing (plan E27a). */
    shortcuts: () => Promise<ApiResult<GlobalShortcutStatus>>
    setShortcut: (kind: 'quickAdd' | 'showApp', accelerator: string | null) => Promise<ApiResult<GlobalShortcutStatus>>
    /** Pauses the global shortcuts while one is recorded (plan E27a). */
    pauseShortcuts: (paused: boolean) => Promise<ApiResult<{ paused: boolean }>>
    onShortcutsChanged: (callback: (status: GlobalShortcutStatus) => void) => () => void
    onCancelShortcutRecording: (callback: () => void) => () => void
    /** Automatic backup now, even with nothing changed (plan E27b). */
    backupNow: (expectedFolder: string) => Promise<ApiResult<{ path: string; omittedAttachments: number }>>
    listAutomaticBackups: () => Promise<ApiResult<AutomaticBackupState>>
    onBackupChanged: (callback: (issue: BackupIssue | null) => void) => () => void
    showBackupFile: (name: string, expectedFolder: string) => Promise<ApiResult<{ shown: boolean }>>
    /** Opens the folder of the app's log files (E2d). */
    openLogs: () => Promise<ApiResult<{ opened: boolean }>>
    /** Another window of the app on a view or task, as the original's "Abrir em nova janela" (plan E70). */
    openWindow: (target: string) => Promise<ApiResult<{ opened: boolean }>>
    exportBackup: () => Promise<ApiResult<{ path: string | null; omittedAttachments: number }>>
    backupPreview: (mode: RecoveryMode) => Promise<ApiResult<BackupPreview | null>>
    backupApply: (key: RecoveryKey) => Promise<ApiResult<RecoveredBackup | MergedBackup>>
    backupCancel: (id: string | null) => Promise<ApiResult<boolean>>
    chooseBackupFolder: () => Promise<ApiResult<{ path: string | null }>>
  }
  history: {
    undo: (input?: { expectedSeq?: number }) => Promise<ApiResult<HistoryResult>>
    redo: () => Promise<ApiResult<HistoryResult>>
    status: () => Promise<ApiResult<HistoryStatus>>
  }
  search: {
    /** Tasks found by the text of their comments, with a snippet (plan E19c). */
    comments: (query: string) => Promise<ApiResult<Array<{ taskId: string; snippet: string }>>>
  }
  /** Activity (plan E25e), newest first; `before` asks for the next page. */
  activity: {
    list: (query: ActivityQuery) => Promise<ApiResult<{ items: ActivityEvent[]; nextBefore: number | null }>>
    /** "Exportar": the Markdown the view built, saved where the person chooses. */
    export: (markdown: string) => Promise<ApiResult<{ path: string | null }>>
  }
  focus: {
    read: () => Promise<ApiResult<FocusStatus>>
    report: (period: FocusPeriod) => Promise<ApiResult<FocusReport>>
    change: (input: FocusCommand) => Promise<ApiResult<FocusStatus>>
    onChanged: (callback: (status: FocusStatus) => void) => () => void
  }
  productivity: {
    stats: () => Promise<ApiResult<ProductivityData>>
    /** The "Concluídas" view (plan E44f): `projectId` null is the Inbox; omitted, every project. */
    completions: (input: CompletionQuery) => Promise<ApiResult<CompletionListItem[]>>
  }
  archive: {
    list: () => Promise<ApiResult<ArchiveSnapshot>>
    archiveTasks: (input: ArchiveTasksInput) => Promise<ApiResult<{ count: number; undoSeq: number | null }>>
    restoreTasks: (
      input: ArchiveTasksInput & { expectedArchivedAt?: string }
    ) => Promise<ApiResult<{ count: number; movedToInbox: number }>>
    archiveProject: (id: string) => Promise<ApiResult<{ count: number }>>
    restoreProject: (id: string, expectedArchivedAt?: string) => Promise<ApiResult<{ count: number }>>
    archiveSection: (id: string) => Promise<ApiResult<{ count: number; undoSeq: number | null }>>
    restoreSection: (id: string, expectedArchivedAt?: string) => Promise<ApiResult<{ count: number; undoSeq: number | null }>>
  }
  todoistImport: () => Promise<ApiResult<TodoistImportSummary | null>>
  updates: {
    status: () => Promise<ApiResult<UpdateStatus>>
    check: () => Promise<ApiResult<UpdateStatus>>
    download: () => Promise<ApiResult<UpdateStatus>>
    install: () => Promise<ApiResult<{ started: boolean }>>
    openRelease: () => Promise<ApiResult<{ opened: boolean }>>
    onStatus: (callback: (status: UpdateStatus) => void) => () => void
  }
  onNavigate: (callback: (target: DeepLinkTarget) => void) => () => void
  /** reado://search?query= (plan E28b). */
  onOpenSearch: (callback: (query: string) => void) => () => void
  /** reado://quick-add with content, description, date or priority (plan E28b). */
  onOpenQuickAdd: (callback: (prefill: QuickAddPrefill) => void) => () => void
  /** A reado:// link the app does not know (plan E28b). */
  onDeepLinkInvalid: (callback: () => void) => () => void
  /** Back or forward from the application menu (plan E51d). */
  onViewHistory: (callback: (direction: 'back' | 'forward') => void) => () => void
  onOpenShortcutsHelp: (callback: () => void) => () => void
  onOpenPreferences: (callback: () => void) => () => void
  /** Files opened with the ReaDo (plan E19b): quick add opens with them attached. */
  onOpenFiles: (callback: (files: PickedFile[]) => void) => () => void
  onTasksChanged: (callback: () => void) => () => void
  /** Reminders of these tasks went off or moved (E21). */
  onRemindersChanged: (callback: (taskIds: string[]) => void) => () => void
  onHistoryChanged: (callback: (status: HistoryStatus) => void) => () => void
}

/** The global shortcuts really registered (plan E27a). */
export interface GlobalShortcutStatus {
  quickAdd: string | null
  fallback?: true
  showApp: string | null
  errors: { quickAdd?: 'taken' | 'invalid' | 'conflict'; showApp?: 'taken' | 'invalid' | 'conflict' }
}
