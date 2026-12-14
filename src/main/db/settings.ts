import { formatDateKey } from '@shared/date'
import { normalizeQuickAddBar } from '@shared/quick-add-actions'
import { toggleVacation, type VacationPeriod, type Weekday } from '@shared/goals'
import { eq } from 'drizzle-orm'
import { ACCELERATOR_PATTERN } from '../shortcuts'
import { DEFAULT_SETTINGS, SIDEBAR_VIEWS, THEME_PALETTES, type AppSettings } from '@shared/types'
import { normalizeViewOptionsMap } from '@shared/view-options'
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
    checkUpdatesOnStartup: Boolean(checkUpdatesOnStartup),
    autoDownloadUpdates: Boolean(autoDownloadUpdates),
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

export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  const connection = getSqlite()
  const current = getSettings()
  const merged = { ...current, ...patch }
  // Vacation keeps its periods for the past streaks (plan E26b).
  if (patch.vacationMode !== undefined && patch.vacationMode !== current.vacationMode) {
    merged.vacationPeriods = toggleVacation(current.vacationPeriods, patch.vacationMode, formatDateKey(new Date()))
  }

  const run = connection.transaction(() => {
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
