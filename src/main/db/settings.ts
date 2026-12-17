import { formatDateKey } from '@shared/date'
import { normalizeQuickAddBar } from '@shared/quick-add-actions'
import { toggleVacation, type VacationPeriod, type Weekday } from '@shared/goals'
import { eq } from 'drizzle-orm'
import { ACCELERATOR_PATTERN } from '../shortcuts'
import { DEFAULT_SETTINGS, SIDEBAR_VIEWS, THEME_PALETTES, type AppSettings } from '@shared/types'
import type { ViewEdit } from '@shared/api'
import { AppError } from '@shared/errors'
import {
  isViewLayout, normalizeViewOptions, normalizeViewOptionsMap, withViewOptions,
  type ListViewType, type ViewOptions, type ViewOptionsMap
} from '@shared/view-options'
import { getDatabase, getSqlite } from './database'
import { settings } from './schema'

const DEFAULTS = DEFAULT_SETTINGS

function parseValue<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

/** An Electron accelerator as the recorder makes it (plan E27a), or null. */
function acceleratorValue(value: unknown): string | null {
  return typeof value === 'string' && ACCELERATOR_PATTERN.test(value) ? value : null
}

/** A weekday 1–7 (Monday first), or the default. */
function weekdayValue(value: unknown, fallback: Weekday): Weekday {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 7 ? (value as Weekday) : fallback
}

/** A goal: a whole number from 0 (off) to 10,000; anything else, the default. */
function goalValue(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 10_000 ? value : fallback
}

export function getSettings(): AppSettings {
  const rows = getDatabase().select().from(settings).all()
  const map = new Map(rows.map((row) => [row.key, row.value]))

  const language = parseValue(map.get('language') ?? '"pt-BR"', DEFAULTS.language)
  const theme = parseValue(map.get('theme') ?? '"system"', DEFAULTS.theme)
  const palette = parseValue<unknown>(map.get('themePalette') ?? 'null', null)
  const timeFormat = parseValue(map.get('timeFormat') ?? '"24"', DEFAULTS.timeFormat)
  const startOfWeek = parseValue(map.get('startOfWeek') ?? '"monday"', DEFAULTS.startOfWeek)
  const stayInTray = parseValue(map.get('stayInTray') ?? 'true', DEFAULTS.stayInTray)
  const openAtLogin = parseValue(map.get('openAtLogin') ?? 'false', DEFAULTS.openAtLogin)
  const notifications = parseValue(
    map.get('notifications') ?? 'true',
    DEFAULTS.notifications
  )
  const autoBackup = parseValue(
    map.get('autoBackup') ?? 'false',
    DEFAULTS.autoBackup
  )
  const backupFolder = parseValue(
    map.get('backupFolder') ?? '""',
    DEFAULTS.backupFolder
  )
  const checkUpdatesOnStartup = parseValue(
    map.get('checkUpdatesOnStartup') ?? 'false',
    DEFAULTS.checkUpdatesOnStartup
  )
  const autoDownloadUpdates = parseValue(
    map.get('autoDownloadUpdates') ?? 'false',
    DEFAULTS.autoDownloadUpdates
  )
  const viewOptions = parseValue<unknown>(map.get('viewOptions') ?? '{}', {})
  const autoReminderMinutes = parseValue<unknown>(map.get('autoReminderMinutes') ?? 'null', null)
  const smartDateRecognition = parseValue(map.get('smartDateRecognition') ?? 'true', DEFAULTS.smartDateRecognition)
  const resetRecurringSubtasks = parseValue(map.get('resetRecurringSubtasks') ?? 'true', DEFAULTS.resetRecurringSubtasks)
  const dailyGoal = parseValue<unknown>(map.get('dailyGoal') ?? '5', 5)
  const weeklyGoal = parseValue<unknown>(map.get('weeklyGoal') ?? '25', 25)
  const daysOff = parseValue<unknown>(map.get('daysOff') ?? '[6,7]', [6, 7])
  const vacationMode = parseValue(map.get('vacationMode') ?? 'false', DEFAULTS.vacationMode)
  const vacationPeriods = parseValue<unknown>(map.get('vacationPeriods') ?? '[]', [])
  const karmaEnabled = parseValue(map.get('karmaEnabled') ?? 'true', DEFAULTS.karmaEnabled)
  const celebrations = parseValue(map.get('celebrations') ?? 'true', DEFAULTS.celebrations)
  const dateFormat = parseValue<unknown>(map.get('dateFormat') ?? '"dmy"', 'dmy')
  const nextWeekDay = parseValue<unknown>(map.get('nextWeekDay') ?? '1', 1)
  const weekendStartDay = parseValue<unknown>(map.get('weekendStartDay') ?? '6', 6)
  const startPage = parseValue<unknown>(map.get('startPage') ?? '"today"', 'today')
  const sidebarHidden = parseValue<unknown>(map.get('sidebarHidden') ?? '[]', [])
  const sidebarCounts = parseValue(map.get('sidebarCounts') ?? 'true', DEFAULTS.sidebarCounts)
  const sidebarFiltersLabels = parseValue(map.get('sidebarFiltersLabels') ?? 'false', DEFAULTS.sidebarFiltersLabels)
  const quickAddBar = parseValue<unknown>(map.get('quickAddBar') ?? 'null', null)
  const extraControls = parseValue(map.get('extraControls') ?? 'false', DEFAULTS.extraControls)
  const completedSound = parseValue(map.get('completedSound') ?? 'true', DEFAULTS.completedSound)
  const sidebarName = parseValue<unknown>(map.get('sidebarName') ?? '""', '')
  const quickAddShortcut = parseValue<unknown>(map.get('quickAddShortcut') ?? '"Control+Space"', 'Control+Space')
  const showAppShortcut = parseValue<unknown>(map.get('showAppShortcut') ?? 'null', null)
  const backupIntervalHours = parseValue<unknown>(map.get('backupIntervalHours') ?? '6', 6)
  const backupKeep = parseValue<unknown>(map.get('backupKeep') ?? '30', 30)
  const zoomLevel = parseValue<unknown>(map.get('zoomLevel') ?? '0', 0)
  const alwaysOnTop = parseValue(map.get('alwaysOnTop') ?? 'false', DEFAULTS.alwaysOnTop)
  const startMinimized = parseValue(map.get('startMinimized') ?? 'false', DEFAULTS.startMinimized)

  return {
    language: language === 'system' || language === 'en' ? language : 'pt-BR',
    theme: theme === 'light' || theme === 'dark' ? theme : 'system',
    themePalette: THEME_PALETTES.find(name => name === palette) ?? DEFAULTS.themePalette,
    timeFormat: timeFormat === '12' ? '12' : '24',
    startOfWeek: startOfWeek === 'sunday' ? 'sunday' : 'monday',
    stayInTray: Boolean(stayInTray),
    openAtLogin: Boolean(openAtLogin),
    notifications: Boolean(notifications),
    autoBackup: Boolean(autoBackup),
    backupFolder: typeof backupFolder === 'string' ? backupFolder : '',
    checkUpdatesOnStartup: checkUpdatesOnStartup === true,
    autoDownloadUpdates: autoDownloadUpdates === true,
    viewOptions: normalizeViewOptionsMap(viewOptions),
    autoReminderMinutes:
      typeof autoReminderMinutes === 'number' &&
      Number.isInteger(autoReminderMinutes) &&
      autoReminderMinutes >= 0 &&
      autoReminderMinutes <= 10_080
        ? autoReminderMinutes
        : null,
    smartDateRecognition: smartDateRecognition !== false,
    resetRecurringSubtasks: resetRecurringSubtasks !== false,
    dailyGoal: goalValue(dailyGoal, DEFAULTS.dailyGoal),
    weeklyGoal: goalValue(weeklyGoal, DEFAULTS.weeklyGoal),
    daysOff: Array.isArray(daysOff)
      ? ([...new Set(daysOff.filter((day): day is Weekday => Number.isInteger(day) && day >= 1 && day <= 7))].sort() as Weekday[])
      : DEFAULTS.daysOff,
    vacationMode: vacationMode === true,
    vacationPeriods: Array.isArray(vacationPeriods)
      ? vacationPeriods.filter(
          (period): period is VacationPeriod =>
            typeof period === 'object' &&
            period !== null &&
            typeof (period as VacationPeriod).start === 'string' &&
            ((period as VacationPeriod).end === null || typeof (period as VacationPeriod).end === 'string')
        )
      : [],
    karmaEnabled: karmaEnabled !== false,
    celebrations: celebrations !== false,
    dateFormat: dateFormat === 'mdy' ? 'mdy' : 'dmy',
    nextWeekDay: weekdayValue(nextWeekDay, 1),
    weekendStartDay: weekdayValue(weekendStartDay, 6),
    startPage: typeof startPage === 'string' && /^(inbox|today|upcoming|(project|label|filter):[\w-]{1,100})$/.test(startPage) ? startPage : 'today',
    sidebarHidden: Array.isArray(sidebarHidden)
      ? SIDEBAR_VIEWS.filter((view) => sidebarHidden.includes(view))
      : [],
    sidebarCounts: sidebarCounts !== false,
    sidebarFiltersLabels: sidebarFiltersLabels === true,
    extraControls: extraControls === true,
    quickAddBar: normalizeQuickAddBar(quickAddBar),
    completedSound: completedSound !== false,
    sidebarName: typeof sidebarName === 'string' ? sidebarName.trim().slice(0, 40) : '',
    quickAddShortcut: quickAddShortcut === null ? null : acceleratorValue(quickAddShortcut) ?? DEFAULTS.quickAddShortcut,
    showAppShortcut: acceleratorValue(showAppShortcut),
    backupIntervalHours: backupIntervalHours === 12 || backupIntervalHours === 24 ? backupIntervalHours : 6,
    backupKeep:
      typeof backupKeep === 'number' && Number.isInteger(backupKeep) && backupKeep >= 1 && backupKeep <= 365 ? backupKeep : 30,
    zoomLevel: typeof zoomLevel === 'number' && Number.isFinite(zoomLevel) ? Math.min(5, Math.max(-3, zoomLevel)) : 0,
    alwaysOnTop: alwaysOnTop === true,
    startMinimized: startMinimized === true
  }
}

function viewConflict(): never {
  throw new AppError('view.changed', 'A visualização mudou em outra janela. Confira as opções e tente novamente.')
}

/** In the same transaction as the settings write. Compare the fields the
 * gesture changed and retain the rest, even when a window is one IPC behind. */
function editView(map: ViewOptionsMap, edit: ViewEdit, requested: ViewOptions): ViewOptionsMap {
  const connection = getSqlite()
  const { key, project } = edit
  const type = key.split(':')[0] as ListViewType
  const id = key.slice(type.length + 1)
  if (type === 'project') {
    const row = connection.prepare(
      'SELECT view_style FROM projects WHERE id = ? AND archived_at IS NULL AND deleted_at IS NULL'
    ).get(id) as { view_style: string } | undefined
    if (!row) viewConflict()
    const mode = isViewLayout(row.view_style) ? row.view_style : 'list'
    if (project && mode !== project.from) viewConflict()
    if (project && row.view_style !== project.to) {
      // As with updateProject, changing only the layout leaves history alone.
      connection.prepare('UPDATE projects SET view_style = ?, updated_at = ? WHERE id = ?')
        .run(project.to, new Date().toISOString(), id)
    }
  } else if (type === 'label' || type === 'filter') {
    const table = type === 'label' ? 'labels' : 'filters'
    if (!connection.prepare(`SELECT 1 FROM ${table} WHERE id = ? AND deleted_at IS NULL`).get(id)) viewConflict()
  }

  const before = normalizeViewOptions(edit.before, type)
  const live = normalizeViewOptions(map[key], type)
  const next = normalizeViewOptions(requested, type)
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  const merge = <T,>(from: T, now: T, to: T): T => {
    if (same(from, to)) return now
    if (!same(now, from) && !same(now, to)) viewConflict()
    return to
  }
  if (edit.replace && !same(before, live)) viewConflict()
  const order = ({ sortBy, sortDirection }: ViewOptions) => ({ sortBy, sortDirection })
  const filterBy = { ...live.filterBy }
  if (!edit.replace) {
    for (const name of ['due', 'deadline', 'created', 'priorities', 'labelIds'] as const) {
      const value = merge(before.filterBy[name], live.filterBy[name], next.filterBy[name])
      Object.assign(filterBy, { [name]: value })
    }
  }
  const result = withViewOptions(map, key, edit.replace ? next : normalizeViewOptions({
    ...merge(order(before), order(live), order(next)),
    groupBy: merge(before.groupBy, live.groupBy, next.groupBy),
    showCompleted: merge(before.showCompleted, live.showCompleted, next.showCompleted),
    layout: merge(before.layout, live.layout, next.layout),
    filterBy
  }, type))
  if (Object.keys(result).length > 1_000) {
    // Keep preferences for archived projects. Recover slots from deleted views only.
    const rows = connection.prepare(`
      SELECT 'project:' || id AS key FROM projects WHERE deleted_at IS NULL
      UNION ALL SELECT 'label:' || id FROM labels WHERE deleted_at IS NULL
      UNION ALL SELECT 'filter:' || id FROM filters WHERE deleted_at IS NULL
    `).all() as { key: string }[]
    const keep = new Set(rows.map(item => item.key))
    for (const name in result) if (name.includes(':') && !keep.has(name)) delete result[name]
    if (Object.keys(result).length > 1_000) throw new AppError('view.limit', 'Limite de visualizações atingido.')
  }
  return result
}

export function updateSettings(patch: Partial<AppSettings>, viewEdit?: ViewEdit): AppSettings {
  const connection = getSqlite()
  const current = getSettings()
  const merged = { ...current, ...patch }
  // Vacation keeps its periods for the past streaks (plan E26b).
  if (patch.vacationMode !== undefined && patch.vacationMode !== current.vacationMode) {
    merged.vacationPeriods = toggleVacation(current.vacationPeriods, patch.vacationMode, formatDateKey(new Date()))
  }

  const run = connection.transaction(() => {
    if (viewEdit) {
      const requested = patch.viewOptions?.[viewEdit.key]
      if (!requested) viewConflict()
      merged.viewOptions = editView(current.viewOptions, viewEdit, requested)
    }
    for (const [key, value] of Object.entries(merged)) {
      connection
        .prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
        .run(key, JSON.stringify(value))
    }
  })
  run()

  return getSettings()
}

export function getSetting(key: string): string | null {
  const row = getDatabase().select().from(settings).where(eq(settings.key, key)).get()
  return row?.value ?? null
}

export function setSetting(key: string, value: unknown): void {
  getSqlite()
    .prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, JSON.stringify(value))
}
