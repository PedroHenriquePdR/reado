import { mainT } from '../i18n'
import { app, dialog } from 'electron'
import { randomUUID } from 'node:crypto'
import { describeBackupIssue, type BackupWriteIssue } from '@shared/backup'
import {
  closeSync,
  constants,
  copyFileSync,
  fsyncSync,
  linkSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'node:fs'
import { join } from 'node:path'
import { AppError } from '@shared/errors'
import type { BackupMergeSummary } from '@shared/types'
import { attachmentsDirectory } from './attachments'
import { readableAttachment } from './attachment-retention'
import {
  buildBackup,
  mergeBackup as mergeBackupPayload,
  parseBackup,
  validateBackupTables,
  restoreBackup,
  type BackupFile,
  type FileStore
} from './backup-core'
import { getSqlite } from './database'

export interface BackupMergeResult {
  path: string
  imported: boolean
  summary: BackupMergeSummary
  warnings: string[]
}

const PRE_IMPORT_COPIES = 5

function backupFileName(): string {
  return `ReaDo-backup-${new Date().toISOString().slice(0, 10)}.json`
}

function writeExclusive(path: string, data: Buffer | string): void {
  const descriptor = openSync(path, 'wx', 0o600)
  try {
    try {
      writeFileSync(descriptor, data)
      if (typeof data === 'string') fsyncSync(descriptor)
    } finally {
      closeSync(descriptor)
    }
  } catch (error) {
    // Only an exclusively created file can reach this branch.
    try { unlinkSync(path) } catch { /* Leave the original error intact. */ }
    throw error
  }
}

function fileStore(): FileStore {
  return {
    attachmentsDirectory: attachmentsDirectory(),
    writeFile: writeExclusive,
    removeFile: (path) => {
      if (!lstatSync(path).isFile()) throw new AppError('attachment.missing', 'Anexo indisponível')
      unlinkSync(path)
    }
  }
}

/** Stage and flush before publishing. Never replace a partial export's target. */
function publishBackup(path: string, content: string, preserveExisting: boolean): void {
  // One exclusive staging name serializes publishers of the same new file,
  // including on removable volumes without hard links.
  const temporary = preserveExisting ? path + '.tmp' : `${path}.tmp-${randomUUID()}`
  writeExclusive(temporary, content)
  let cleanup = true
  try {
    if (preserveExisting) {
      try {
        // Publish without replacing a file created while writing the bytes.
        linkSync(temporary, path)
        return
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code
        if (!code || !['ENOTSUP', 'EOPNOTSUPP', 'ENOSYS', 'EPERM'].includes(code)) throw error
        // On FAT and similar volumes, a reader may see a new file during
        // the copy. Exclusive creation still protects every previous file.
        copyFileSync(temporary, path, constants.COPYFILE_EXCL)
        return
      }
    }
    renameSync(temporary, path)
    cleanup = false
  } finally {
    if (cleanup) {
      try { unlinkSync(temporary) } catch { console.warn('[backup] temporary file cleanup failed') }
    }
  }
}

export function backupWriteIssue(error: unknown): BackupWriteIssue {
  switch ((error as NodeJS.ErrnoException | null)?.code) {
    case 'ENOSPC':
    case 'EDQUOT':
      return { kind: 'diskFull' }
    case 'EACCES':
    case 'EPERM':
    case 'EROFS':
      return { kind: 'accessDenied' }
    default:
      return { kind: 'writeFailed' }
  }
}

export function backupWriteError(issue: BackupWriteIssue): AppError {
  return new AppError('backup.' + issue.kind, describeBackupIssue(issue, mainT()))
}

/** The backup of the database as it is now. */
export function buildCurrentBackup(): BackupFile {
  return buildBackup(getSqlite(), {
    appVersion: app.getVersion(),
    readAttachment: (path, id) =>
      readableAttachment(join(app.getPath('userData'), 'attachments'), path, id) ? readFileSync(path) : null
  })
}

export function writeBackupPayload(filePath: string, payload: BackupFile, preserveExisting = false) {
  // A local legacy key can make our own JSON ineligible for restore.
  validateBackupTables(payload, 'restore')
  publishBackup(filePath, JSON.stringify(payload, null, 2), preserveExisting)
  return { path: filePath, tables: Object.keys(payload.tables).length, omittedAttachments: payload.omittedAttachments ?? 0 }
}

export function writeBackupToFile(filePath: string) {
  try {
    const payload = buildCurrentBackup()
    return writeBackupPayload(filePath, payload, Boolean(payload.omittedAttachments))
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === 'EEXIST') throw backupWriteError({ kind: 'partialOverwrite' })
    throw backupWriteError(backupWriteIssue(error))
  }
}

/**
 * The restore replaces everything. Require a published safety copy first.
 * A merge is additive, so keep its best-effort copy. Retention failures
 * are separate: the new copy is already usable even when pruning fails.
 */
function backupBeforeImport(mode: 'restore' | 'merge'): void {
  let folder: string
  let saved: string
  try {
    folder = join(app.getPath('userData'), 'backups', 'pre-import')
    mkdirSync(folder, { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    saved = `ReaDo-pre-import-${stamp}.json`
    const backup = buildCurrentBackup()
    writeBackupPayload(join(folder, saved), backup)
  } catch {
    console.warn('[backup] pre-import copy failed')
    if (mode === 'restore') throw new AppError('backup.preImportFailed', mainT()('system.preImportFailed'))
    return
  }
  try {
    // Exclude the fresh copy even if the clock went backwards.
    const copies = readdirSync(folder)
      .filter((name) => name !== saved && /^ReaDo-pre-import-.+\.json$/.test(name))
      .map((name) => ({ name, mtime: statSync(join(folder, name)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime)
    for (const copy of copies.slice(PRE_IMPORT_COPIES - 1)) {
      unlinkSync(join(folder, copy.name))
    }
  } catch {
    console.warn('[backup] pre-import retention failed')
  }
}

export async function exportBackup(): Promise<{ path: string | null; omittedAttachments: number }> {
  const result = await dialog.showSaveDialog({
    title: mainT()('system.dialogs.exportBackup'),
    defaultPath: backupFileName(),
    filters: [{ name: mainT()('system.dialogs.backupFiles'), extensions: ['json'] }]
  })
  if (result.canceled || !result.filePath) {
    return { path: null, omittedAttachments: 0 }
  }
  const { path, omittedAttachments } = writeBackupToFile(result.filePath)
  return { path, omittedAttachments }
}

export async function importBackup(): Promise<{ path: string | null; imported: boolean }> {
  const result = await dialog.showOpenDialog({
    title: mainT()('system.dialogs.importBackup'),
    properties: ['openFile'],
    filters: [{ name: mainT()('system.dialogs.backupFiles'), extensions: ['json'] }]
  })
  if (result.canceled || result.filePaths.length === 0) {
    return { path: null, imported: false }
  }
  return readBackupFromFile(result.filePaths[0])
}

/** Replaces the whole database with the backup (local machine settings stay). */
export function readBackupFromFile(filePath: string): {
  path: string
  imported: boolean
  warnings: string[]
} {
  const payload = parseBackup(readFileSync(filePath, 'utf8'))
  validateBackupTables(payload, 'restore')
  backupBeforeImport('restore')
  const { warnings } = restoreBackup(getSqlite(), payload, fileStore())
  return { path: filePath, imported: true, warnings }
}

/** Adds what the backup has and the database does not; changes nothing else. */
export function mergeBackupFromFile(filePath: string): BackupMergeResult {
  const payload = parseBackup(readFileSync(filePath, 'utf8'))
  backupBeforeImport('merge')
  const { summary, warnings } = mergeBackupPayload(getSqlite(), payload, fileStore())
  return { path: filePath, imported: true, summary, warnings }
}

export async function mergeBackup(): Promise<{
  path: string | null
  imported: boolean
  summary: BackupMergeSummary | null
}> {
  const result = await dialog.showOpenDialog({
    title: mainT()('system.dialogs.mergeBackup'),
    properties: ['openFile'],
    filters: [{ name: mainT()('system.dialogs.backupFiles'), extensions: ['json'] }]
  })
  if (result.canceled || result.filePaths.length === 0) {
    return { path: null, imported: false, summary: null }
  }
  const merged = mergeBackupFromFile(result.filePaths[0])
  return {
    path: merged.path,
    imported: merged.imported,
    summary: merged.summary
  }
}
