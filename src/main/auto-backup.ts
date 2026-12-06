import { mkdirSync, readdirSync, readFileSync, statSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import {
  autoBackupDelay,
  automaticBackupFileName,
  automaticBackupsToPrune,
  isAutomaticBackupName
} from './backup-names'
import { buildCurrentBackup, writeBackupPayload } from './db/backup'
import { backupFingerprint, type BackupFile } from './db/backup-core'
import { getSettings } from './db/settings'

let timer: NodeJS.Timeout | null = null

export interface AutomaticBackup {
  name: string
  path: string
  /** When it was written (file time, ms). */
  time: number
}

/** The automatic backups of the folder, newest first (plan E27b). */
export function listAutomaticBackups(folder = getSettings().backupFolder): AutomaticBackup[] {
  if (!folder) return []
  try {
    return readdirSync(folder)
      .filter(isAutomaticBackupName)
      .map((name) => ({ name, path: join(folder, name), time: statSync(join(folder, name)).mtimeMs }))
      .sort((a, b) => b.time - a.time)
  } catch {
    return []
  }
}

function pruneOldBackups(folder: string, keep: number): void {
  try {
    // Only automatic backups rotate; manual backups in the same folder stay.
    const files = listAutomaticBackups(folder).map(({ name, time }) => ({ name, mtime: time }))
    for (const name of automaticBackupsToPrune(files, keep)) {
      unlinkSync(join(folder, name))
    }
  } catch (error) {
    console.warn('[backup] failed to prune old automatic backups:', error)
  }
}

function fingerprintOf(path: string): string | null {
  try {
    return backupFingerprint(JSON.parse(readFileSync(path, 'utf8')) as BackupFile)
  } catch {
    return null
  }
}

export interface AutoBackupResult {
  path: string | null
  /** Nothing changed since the newest automatic backup (plan E27b). */
  skipped: boolean
}

/**
 * Writes an automatic backup when it is on and has a folder. Skipped when the
 * data is the same as in the newest one, as the original keeps backups only
 * of days with changes; `force` ("Fazer backup agora") always writes.
 */
export function runAutoBackup({ force = false }: { force?: boolean } = {}): AutoBackupResult {
  const settings = getSettings()
  if (!settings.backupFolder || (!settings.autoBackup && !force)) return { path: null, skipped: false }

  try {
    const folder = settings.backupFolder
    mkdirSync(folder, { recursive: true })
    const payload = buildCurrentBackup()
    const newest = listAutomaticBackups(folder)[0]
    if (!force && newest && fingerprintOf(newest.path) === backupFingerprint(payload)) {
      console.info('[backup] nothing changed since the newest automatic backup; skipped')
      return { path: null, skipped: true }
    }
    const path = join(folder, automaticBackupFileName())
    writeBackupPayload(path, payload)
    pruneOldBackups(folder, settings.backupKeep)
    console.info('[backup] automatic backup written:', path)
    return { path, skipped: false }
  } catch (error) {
    console.error('[backup] automatic backup failed:', error)
    return { path: null, skipped: false }
  }
}

/** Schedules the next automatic backup by the interval of the preferences. */
export function startAutoBackup(): void {
  stopAutoBackup()
  const settings = getSettings()
  if (!settings.autoBackup || !settings.backupFolder) return
  const newest = listAutomaticBackups(settings.backupFolder)[0]
  const delay = autoBackupDelay(newest?.time ?? null, Date.now(), settings.backupIntervalHours)
  timer = setTimeout(() => {
    timer = null
    const result = runAutoBackup()
    if (result.path) {
      startAutoBackup()
    } else {
      // Skipped (nothing changed) or failed: wait a whole interval, so a
      // folder that cannot be written is not retried every few seconds.
      timer = setTimeout(() => startAutoBackup(), settings.backupIntervalHours * 3_600_000)
    }
  }, delay)
}

export function stopAutoBackup(): void {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
}
