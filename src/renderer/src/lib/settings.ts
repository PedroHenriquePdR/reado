import { DEFAULT_SETTINGS, type AppSettings } from '@shared/types'

/**
 * Defaults for "Restaurar padrões". The automatic backup belongs to this
 * machine (folder path + on/off), so resetting the preferences keeps it
 * instead of silently turning the backup off.
 */
export function defaultSettingsKeepingBackup(current: AppSettings): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    autoBackup: current.autoBackup,
    backupFolder: current.backupFolder
  }
}

/**
 * Only the keys the user actually changed. Sending the whole draft made the
 * main process re-run side effects (automatic backup, login item) on every
 * save, even when nothing related had changed.
 */
export function changedSettings(
  current: AppSettings,
  draft: AppSettings
): Partial<AppSettings> {
  const patch: Record<string, unknown> = {}
  for (const key of Object.keys(draft) as Array<keyof AppSettings>) {
    if (draft[key] !== current[key]) patch[key] = draft[key]
  }
  return patch as Partial<AppSettings>
}
