import { mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { writeBackupToFile } from './db/backup'
import { getSettings } from './db/settings'

const INTERVAL_MS = 6 * 60 * 60 * 1000
const INITIAL_DELAY_MS = 5_000
const KEEP_BACKUPS = 30

let interval: NodeJS.Timeout | null = null
let initial: NodeJS.Timeout | null = null

function backupFileName(): string {
  return `ReaDo-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
}

function pruneOldBackups(folder: string): void {
  try {
    const files = readdirSync(folder)
      .filter((name) => /^ReaDo-backup-.*\.json$/.test(name))
      .map((name) => ({
        name,
        path: join(folder, name),
        mtime: statSync(join(folder, name)).mtimeMs
      }))
      .sort((a, b) => b.mtime - a.mtime)

    for (const file of files.slice(KEEP_BACKUPS)) {
      unlinkSync(file.path)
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
    const path = join(folder, backupFileName())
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
