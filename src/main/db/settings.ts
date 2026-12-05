import { eq } from 'drizzle-orm'
import { DEFAULT_SETTINGS, type AppSettings } from '@shared/types'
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

export function getSettings(): AppSettings {
  const rows = getDatabase().select().from(settings).all()
  const map = new Map(rows.map((row) => [row.key, row.value]))

  const language = parseValue(map.get('language') ?? '"pt-BR"', DEFAULTS.language)
  const theme = parseValue(map.get('theme') ?? '"system"', DEFAULTS.theme)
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

  return {
    language: language === 'system' || language === 'en' ? language : 'pt-BR',
    theme: theme === 'light' || theme === 'dark' ? theme : 'system',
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
    resetRecurringSubtasks: resetRecurringSubtasks !== false
  }
}

export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  const connection = getSqlite()
  const merged = { ...getSettings(), ...patch }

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
