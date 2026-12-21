import type { VacationPeriod, Weekday } from './goals'
import type { ViewLayout, ViewOptionsMap } from './view-options'
import type { Language, LanguageSetting } from './i18n'
import type { RecurrenceMode } from './recurrence'
import { DEFAULT_QUICK_ADD_BAR, type QuickAddAction } from './quick-add-actions'

export type Priority = 1 | 2 | 3 | 4

export type ProjectViewStyle = ViewLayout

export interface Project {
  id: string
  name: string
  color: string
  parentId: string | null
  childOrder: number
  isFavorite: boolean
  viewStyle: ProjectViewStyle
  /** Shown under the title, as the original's (plan E55). */
  description: string
  createdAt: string
  updatedAt: string
  archivedAt?: string | null
}

export interface Section {
  id: string
  projectId: string
  name: string
  sectionOrder: number
  createdAt: string
  updatedAt: string
}

/** Unit of a task's duration (plan E43). */
export type DurationUnit = 'minute' | 'day'

export interface Task {
  id: string
  content: string
  description: string
  projectId: string | null
  sectionId: string | null
  parentId: string | null
  priority: Priority
  dueDate: string | null
  /** Deadline: a day (AAAA-MM-DD), independent of the due date (plan E42). */
  deadline: string | null
  /** Duration (plan E43): minutes from the app, days only from an import. */
  durationAmount: number | null
  durationUnit: DurationUnit | null
  /** ISO instant of the saved wall time in the system zone (E112). */
  dueDatetime: string | null
  /** Preserve the wall clock even on a day when it had to be advanced (E112). */
  dueLocalTime?: string | null
  /** Informational, e.g. the zone provided by an import. */
  dueTimezone: string | null
  dueString: string | null
  isRecurring: boolean
  recurrence: string | null
  /** 'due': next date from the due date; 'completion': from the completion day. */
  recurrenceMode: RecurrenceMode
  childOrder: number
  /** Order inside its day in Hoje/Em breve (E17b); null until placed there. */
  dayOrder: number | null
  isCompleted: boolean
  completedAt: string | null
  createdAt: string
  updatedAt: string
  labelIds: string[]
  archivedAt?: string | null
}

export interface ArchivedTask extends Task {
  archivedAt: string
}

export interface ArchivedProject extends Project {
  archivedAt: string
}

/** Activity (plan E25e): what changed, as the original's event types. */
export type ActivityObjectType = 'task' | 'project' | 'section' | 'comment'
export type ActivityEventType = 'added' | 'updated' | 'completed' | 'uncompleted' | 'deleted' | 'archived' | 'unarchived' | 'moved'

/** An object and an event together, as the original's action filter. */
export type ActivityKind = `${ActivityObjectType}:${ActivityEventType}`

export interface ActivityEvent {
  id: number
  eventDate: string
  objectType: ActivityObjectType
  objectId: string
  eventType: ActivityEventType
  title: string
  projectId: string | null
  taskId: string | null
}

/** A section archived with its active tasks (plan E25a). */
export interface ArchivedSection {
  id: string
  projectId: string
  name: string
  archivedAt: string
  /** Tasks archived together with it (they come back with it). */
  taskCount: number
}

export interface ArchiveSnapshot {
  tasks: ArchivedTask[]
  projects: ArchivedProject[]
  sections: ArchivedSection[]
}

export interface Label {
  id: string
  name: string
  color: string
  isFavorite: boolean
  labelOrder: number
  createdAt: string
  updatedAt: string
}

export interface Filter {
  id: string
  name: string
  query: string
  /** Text under the filter's title (plan E77). */
  description: string
  color: string
  filterOrder: number
  isFavorite: boolean
  createdAt: string
  updatedAt: string
}

export interface TaskLabel {
  taskId: string
  labelId: string
}

export interface Attachment {
  id: string
  commentId: string
  fileName: string
  mimeType: string
  size: number
  createdAt: string
}

export interface Reminder {
  id: string
  taskId: string
  remindAt: string
  createdAt: string
  firedAt: string | null
  /** "N min before the task" (plan E21a); null = at a fixed time. */
  relativeMinutes: number | null
  /** 'auto' = automatic reminder setting (E21b); 'snooze' = "Adiar" in a notification (E21c). */
  source: 'manual' | 'auto' | 'snooze'
}

export interface Comment {
  id: string
  /** Revision read from the database, including the attachment ids. */
  version: string
  /** The task, or null for a project comment (plan E71). */
  taskId: string | null
  /** A project comment's project; null with no task = the Inbox's. */
  projectId: string | null
  content: string
  postedAt: string
  updatedAt: string
  /** Edited after posting (plan E19a): updatedAt differs from postedAt. */
  edited: boolean
  attachments: Attachment[]
}

export interface BackupMergeSummary {
  projects: number
  sections: number
  labels: number
  labelsReused: number
  filters: number
  templates: number
  tasks: number
  taskLabels: number
  comments: number
  attachments: number
  reminders: number
  completions: number
  focusSessions: number
  skipped: number
}

export const THEME_PALETTES = [
  'reado', 'moonstone', 'tangerine', 'kale', 'blueberry', 'lavender', 'raspberry'
] as const
export type ThemePalette = (typeof THEME_PALETTES)[number]

export interface AppSettings {
  /** Interface language; 'system' follows the OS (selector shown from v0.6.0). */
  language: LanguageSetting
  theme: 'light' | 'dark' | 'system'
  themePalette: ThemePalette
  timeFormat: '12' | '24'
  startOfWeek: 'monday' | 'sunday'
  stayInTray: boolean
  openAtLogin: boolean
  notifications: boolean
  autoBackup: boolean
  backupFolder: string
  checkUpdatesOnStartup: boolean
  autoDownloadUpdates: boolean
  /** Sort and group options per view (plan E17a); absent = defaults. */
  viewOptions: ViewOptionsMap
  /**
   * Automatic reminder "N min before" for tasks with a time (plan E21b);
   * null = off (decision 13: off by default, 30 min when turned on).
   */
  autoReminderMinutes: number | null
  /** Quick add reads dates in the text ("amanhã", "toda segunda"); plan E20h, on by default. */
  smartDateRecognition: boolean
  /** Completing a recurring task reopens its subtasks (plan E40g, decision 21: on by default). */
  resetRecurringSubtasks: boolean
  /** Goals (plan E26): tasks a day and a week; 0 turns the goal off. */
  dailyGoal: number
  weeklyGoal: number
  /** Days off, 1 = Monday … 7 = Sunday: they neither count nor break a streak. */
  daysOff: Weekday[]
  /** Vacation mode, as the original's switch; each on/off keeps a period. */
  vacationMode: boolean
  vacationPeriods: VacationPeriod[]
  /** Karma shown and counted (the original's "Karma" switch). */
  karmaEnabled: boolean
  /** A celebration when a goal is met. */
  celebrations: boolean
  /** Numeric dates: day first or month first (plan E50a; the original's "Formato da data"). */
  dateFormat: 'dmy' | 'mdy'
  /** "Próxima semana" and "Fim de semana" days, 1 = Monday … 7 = Sunday (plan E50b). */
  nextWeekDay: Weekday
  weekendStartDay: Weekday
  /** The view the app opens on, and where g h goes (plan E50c): 'today', 'project:<id>'… */
  startPage: string
  /** Fixed views hidden in the sidebar, and whether it shows counts (plan E50d). */
  sidebarHidden: SidebarView[]
  sidebarCounts: boolean
  /** The "Filtros e etiquetas" group in the sidebar; off as the original, which lists them only in their view (plan E79). */
  sidebarFiltersLabels: boolean
  /** Undo/redo, select and "Adicionar tarefa" in the view's top bar and "Adiar" on overdue: ReaDo's own, off as the original (plan E89). */
  extraControls: boolean
  /** Ordered shortcuts in the quick add dialog (E101). Portable with the backup. */
  quickAddBar: QuickAddAction[]
  /** A sound when a task is completed (plan E50e; the original's "Efeitos sonoros"). */
  completedSound: boolean
  /** The name on the sidebar's top button, as the original's profile (E66); '' = "ReaDo". */
  sidebarName: string
  /** Global shortcuts, Electron accelerators; null = none (plan E27a). */
  quickAddShortcut: string | null
  showAppShortcut: string | null
  /** Automatic backup: every 6, 12 or 24 hours, keeping the newest N (plan E27b). */
  backupIntervalHours: 6 | 12 | 24
  backupKeep: number
  /** Zoom level of the window (0 = original size) and keep it on top (plan E51b/e). */
  zoomLevel: number
  alwaysOnTop: boolean
  /** Started with the system, open only in the tray (plan E51f; "--hidden"). */
  startMinimized: boolean
}

/** Fixed views of the sidebar the person can hide (plan E50d). */
/** As the original's sidebar (plan E52): Entrada, Hoje, Em breve, Filtros e Etiquetas, Relatórios. */
export const SIDEBAR_VIEWS = ['inbox', 'today', 'upcoming', 'filtersLabels', 'reports'] as const
export type SidebarView = (typeof SIDEBAR_VIEWS)[number]

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'pt-BR',
  theme: 'system',
  themePalette: 'reado',
  timeFormat: '24',
  startOfWeek: 'monday',
  stayInTray: true,
  openAtLogin: false,
  notifications: true,
  autoBackup: false,
  backupFolder: '',
  checkUpdatesOnStartup: false,
  autoDownloadUpdates: false,
  viewOptions: {},
  autoReminderMinutes: null,
  smartDateRecognition: true,
  resetRecurringSubtasks: true,
  // The original's defaults (doc): 5 a day, 25 a week, Saturday and Sunday off.
  dailyGoal: 5,
  weeklyGoal: 25,
  daysOff: [6, 7],
  vacationMode: false,
  vacationPeriods: [],
  karmaEnabled: true,
  celebrations: true,
  // The original's defaults keep ReaDo's behaviour (plan E50).
  dateFormat: 'dmy',
  nextWeekDay: 1,
  weekendStartDay: 6,
  startPage: 'today',
  sidebarHidden: [],
  sidebarCounts: true,
  sidebarFiltersLabels: false,
  extraControls: false,
  quickAddBar: [...DEFAULT_QUICK_ADD_BAR],
  completedSound: true,
  sidebarName: '',
  quickAddShortcut: 'Control+Space',
  showAppShortcut: null,
  backupIntervalHours: 6,
  backupKeep: 30,
  zoomLevel: 0,
  alwaysOnTop: false,
  startMinimized: false
}

export interface Template {
  id: string
  name: string
  description: string
  color: string
  sectionCount: number
  taskCount: number
  createdAt: string
  updatedAt: string
}

export type UpdateState =
  | 'idle'
  | 'disabled'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'installing'
  | 'error'

export interface UpdateStatus {
  state: UpdateState
  currentVersion: string
  availableVersion: string | null
  percent: number | null
  message: string | null
}

/** One completion of a task (a recurring task has one per occurrence). */
export interface CompletionRecord {
  id: string
  taskId: string
  projectId: string | null
  content: string
  priority: Priority
  isRecurring: boolean
  completedAt: string
  /** Local day (YYYY-MM-DD) when it was completed. */
  completedDay: string
}

/** P1 review assistant (plan E29.3): tasks that may be P1 only by the old default. */
export interface PriorityReview {
  candidates: Task[]
  /** When this data got the P4 default; null = unknown (every P1 task counts). */
  cutoff: string | null
  /** Undo journal size: 0 right after importing a backup (no edits to rule out). */
  historyEntries: number
}

/** Aggregates for the Productivity view (plan E7d). */
export interface ProductivityData {
  totalCompleted: number
  /** Karma: P1=4, P2=3, P3=2, P4=1, by the priority at completion time. */
  points: number
  /** Distinct completion days, newest first (for the streak). */
  days: string[]
  /** Completions of the last 30 days, newest first. */
  recent: CompletionRecord[]
  /** Completions and karma points of each day with any (plan E26), oldest first. */
  dayCounts: Array<{ day: string; count: number; points: number }>
  /** The first day with a completion ("N tarefas concluídas desde…"). */
  firstDay: string | null
}

export interface AppSnapshot {
  collapsedTaskIds: string[]
  projects: Project[]
  sections: Section[]
  tasks: Task[]
  labels: Label[]
  filters: Filter[]
  templates: Template[]
  settings: AppSettings
  /** OS locale and the READO_LANGUAGE override, to resolve the language. */
  locale: { system: string; override: Language | null }
  /** Completions of recurring tasks today (shown under "Concluídas" in Hoje). */
  recurringCompletedToday: CompletionRecord[]
}

export type ActiveView =
  | { type: 'inbox' }
  | { type: 'today' }
  | { type: 'upcoming' }
  | { type: 'project'; id: string }
  | { type: 'label'; id: string }
  | { type: 'filter'; id: string }
  | { type: 'productivity' }
  | { type: 'archive' }
  /** Completed tasks by day (plan E44f, g c). */
  | { type: 'completed' }
  /** "Filtros e Etiquetas", as the original (plan E53, g v). */
  | { type: 'filtersLabels' }
  /** Activity (plan E25e), all projects or one. */
  | { type: 'activity'; projectId?: string }

export type NavigationTarget = ActiveView | { type: 'task'; id: string }
