import { lstatSync, mkdirSync, readdirSync, readFileSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import type { AutomaticBackupState, BackupIssue, BackupWriteIssue } from '@shared/backup'
import {
  autoBackupDelay,
  automaticBackupFileName,
  automaticBackupsToPrune,
  isAutomaticBackupName
} from './backup-names'
import { backupWriteIssue, buildCurrentBackup, writeBackupPayload } from './db/backup'
import { backupFingerprint, parseBackup, validateBackupTables } from './db/backup-core'
import { getSettings } from './db/settings'

let timer: NodeJS.Timeout | null = null
let lastIssue: { folder: string; issue: BackupIssue } | null = null
let latest: AutomaticBackup | undefined
let changed: ((issue: BackupIssue | null) => void) | undefined

export function onBackupChanged(listener: (issue: BackupIssue | null) => void): void {
  changed = listener
}

export interface AutomaticBackup {
  name: string
  path: string
  /** When it was written (file time, ms). */
  time: number
}

/** A clock correction must not promote an older file again when its time
 * comes around. Prefer our last write while its path and mtime still match. */
function recency(file: AutomaticBackup, now: number): number {
  if (file.path === latest?.path && file.time === latest.time) return Infinity
  return Math.floor(file.time) > now ? -Infinity : file.time
}

/** Ignore links and files that disappeared between readdir and lstat. */
function scan(folder: string): AutomaticBackup[] {
  if (!folder) return []
  const files: AutomaticBackup[] = []
  const now = Date.now()
  for (const name of readdirSync(folder)) {
    if (!isAutomaticBackupName(name)) continue
    const path = join(folder, name)
    const stat = lstatSync(path, { throwIfNoEntry: false })
    if (stat?.isFile()) files.push({ name, path, time: stat.mtimeMs })
  }
  return files.sort((a, b) => recency(b, now) - recency(a, now) || b.name.localeCompare(a.name))
}

export function listAutomaticBackups(folder = getSettings().backupFolder): AutomaticBackup[] {
  try {
    return scan(folder)
  } catch {
    return []
  }
}

export function automaticBackupState(): AutomaticBackupState {
  const folder = getSettings().backupFolder
  const issue = lastIssue?.folder === folder ? lastIssue.issue : null
  try {
    const files = scan(folder).map(({ name, time }) => ({ name, time, partial: name.endsWith('.partial.json') }))
    return { folder, files, issue, unreadable: false }
  } catch (error) {
    return { folder, files: [], issue, unreadable: (error as NodeJS.ErrnoException).code !== 'ENOENT' }
  }
}

function pruneOldBackups(folder: string, keep: number, saved: string): void {
  try {
    const items = scan(folder)
    const now = Date.now()
    const files = items.map(file => ({ name: file.name, mtime: recency(file, now) }))
    latest = items.find(file => file.name === saved)
    if (!latest) return
    for (const name of automaticBackupsToPrune(files, keep, saved)) {
      unlinkSync(join(folder, name))
    }
  } catch {
    console.warn('[backup] failed to prune old automatic backups')
  }
}

function fingerprintOf(path: string): string | null {
  try {
    const backup = parseBackup(readFileSync(path, 'utf8'))
    validateBackupTables(backup, 'restore')
    return backupFingerprint(backup)
  } catch {
    return null
  }
}

export type AutoBackupResult =
  | { status: 'disabled' }
  | { status: 'unchanged'; omittedAttachments: number }
  | { status: 'written'; path: string; omittedAttachments: number }
  | { status: 'failed'; issue: BackupWriteIssue }

function save(folder: string, keep: number, force: boolean): Exclude<AutoBackupResult, { status: 'disabled' }> {
  try {
    mkdirSync(folder, { recursive: true })
    const payload = buildCurrentBackup()
    const omittedAttachments = payload.omittedAttachments ?? 0
    if (!force) {
      const newest = listAutomaticBackups(folder)[0]
      if (newest && fingerprintOf(newest.path) === backupFingerprint(payload)) {
        return { status: 'unchanged', omittedAttachments }
      }
    }
    // Two synchronous requests can share a millisecond. Also avoid replacing
    // a directory or a broken link that wasn't included in the list.
    let stamp = Date.now()
    let name: string
    do {
      name = automaticBackupFileName(new Date(stamp++), omittedAttachments > 0)
    } while (lstatSync(join(folder, name), { throwIfNoEntry: false }) ||
      lstatSync(join(folder, name + '.tmp'), { throwIfNoEntry: false }))
    const path = join(folder, name)
    writeBackupPayload(path, payload, true)
    pruneOldBackups(folder, keep, name)
    return { status: 'written', path, omittedAttachments }
  } catch (error) {
    const issue = backupWriteIssue(error)
    console.error('[backup] automatic backup failed', issue.kind)
    return { status: 'failed', issue }
  }
}

/** The caller reports manual results. Every open list gets an invalidation. */
export function runAutoBackup({ force = false }: { force?: boolean } = {}): AutoBackupResult {
  const { autoBackup, backupFolder: folder, backupKeep } = getSettings()
  if (!folder || (!autoBackup && !force)) {
    if (lastIssue?.folder !== folder) lastIssue = null
    return { status: 'disabled' }
  }
  const result = save(folder, backupKeep, force)
  let issue: BackupIssue | null = null
  if (result.status === 'failed') issue = result.issue
  else if (result.status === 'unchanged' && lastIssue?.folder === folder) {
    // Comparing existing bytes cannot prove that a failed destination is writable again.
    issue = lastIssue.issue
  } else if (result.omittedAttachments) {
    issue = { kind: 'partial', count: result.omittedAttachments }
  }
  lastIssue = issue ? { folder, issue } : null
  try {
    changed?.(force || result.status === 'unchanged' ? null : issue)
  } catch {
    // A closing window cannot turn a published file into a failure.
    console.warn('[backup] could not notify windows')
  }
  return result
}

/** The initial delay is only for startup. After a check (including a failed
 * one) wait exactly one interval, even if the folder cannot be listed. */
export function startAutoBackup(checked = false): void {
  stopAutoBackup()
  const settings = getSettings()
  if (!settings.autoBackup || !settings.backupFolder) return
  const interval = settings.backupIntervalHours * 3_600_000
  const delay = checked ? interval : autoBackupDelay(
    listAutomaticBackups(settings.backupFolder)[0]?.time ?? null, Date.now(), settings.backupIntervalHours
  )
  const tick = (): void => {
    timer = null
    if (runAutoBackup().status !== 'disabled') timer = setTimeout(tick, interval)
  }
  timer = setTimeout(tick, delay)
}

export function stopAutoBackup(): void {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
}
