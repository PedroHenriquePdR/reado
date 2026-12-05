import { mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import {
  automaticBackupFileName,
  automaticBackupsToPrune,
  isAutomaticBackupName
} from './backup-names'
import { writeBackupToFile } from './db/backup'
import { getSettings } from './db/settings'

const INTERVAL_MS = 6 * 60 * 60 * 1000
const INITIAL_DELAY_MS = 5_000
const KEEP_BACKUPS = 30

let interval: NodeJS.Timeout | null = null
let initial: NodeJS.Timeout | null = null

function pruneOldBackups(folder: string): void {
  try {
    // Only automatic backups rotate; manual backups in the same folder stay.
    const files = readdirSync(folder)
      .filter(isAutomaticBackupName)
      .map((name) => ({ name, mtime: statSync(join(folder, name)).mtimeMs }))

    for (const name of automaticBackupsToPrune(files, KEEP_BACKUPS)) {
      unlinkSync(join(folder, name))
    }
  } catch (error) {
    console.warn('[backup] failed to prune old automatic backups:', error)
  }
}

export function runAutoBackup(): string | null {
  const settings = getSettings()
  if (!settings.autoBackup || !settings.backupFolder) return null

  try {
    const folder = settings.backupFolder
    mkdirSync(folder, { recursive: true })
    const path = join(folder, automaticBackupFileName())
    writeBackupToFile(path)
    pruneOldBackups(folder)
    console.info('[backup] automatic backup written:', path)
    return path
  } catch (error) {
    console.error('[backup] automatic backup failed:', error)
    return null
  }
}

export function startAutoBackup(): void {
  stopAutoBackup()
  initial = setTimeout(() => runAutoBackup(), INITIAL_DELAY_MS)
  interval = setInterval(() => runAutoBackup(), INTERVAL_MS)
}

export function stopAutoBackup(): void {
  if (initial) {
    clearTimeout(initial)
    initial = null
  }
  if (interval) {
    clearInterval(interval)
    interval = null
  }
}
