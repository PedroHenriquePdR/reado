import { mainT } from '../i18n'
import { app, dialog } from 'electron'
import {
  closeSync,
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

function writeAttachment(path: string, data: Buffer): void {
  const descriptor = openSync(path, 'wx')
  try {
    try {
      writeFileSync(descriptor, data)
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
    writeFile: writeAttachment,
    removeFile: (path) => {
      if (!lstatSync(path).isFile()) throw new AppError('attachment.missing', 'Anexo indisponível')
      unlinkSync(path)
    }
  }
}

/** Writes to a temporary file first, so a crash never leaves half a backup. */
function writeFileAtomically(path: string, content: string): void {
  const temporary = `${path}.tmp-${process.pid}-${Date.now()}`
  writeFileSync(temporary, content, 'utf8')
  renameSync(temporary, path)
}

/** The backup of the database as it is now. */
export function buildCurrentBackup(): BackupFile {
  return buildBackup(getSqlite(), {
    appVersion: app.getVersion(),
    readAttachment: (path, id) =>
      readableAttachment(join(app.getPath('userData'), 'attachments'), path, id) ? readFileSync(path) : null
  })
}

export function writeBackupPayload(filePath: string, payload: BackupFile): { path: string; tables: number } {
  writeFileAtomically(filePath, JSON.stringify(payload, null, 2))
  return { path: filePath, tables: Object.keys(payload.tables).length }
}

export function writeBackupToFile(filePath: string): { path: string; tables: number } {
  return writeBackupPayload(filePath, buildCurrentBackup())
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
    // The existing database may contain invalid keys from an older import.
    validateBackupTables(backup, 'restore')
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

export async function exportBackup(): Promise<{ path: string | null }> {
  const result = await dialog.showSaveDialog({
    title: mainT()('system.dialogs.exportBackup'),
    defaultPath: backupFileName(),
    filters: [{ name: mainT()('system.dialogs.backupFiles'), extensions: ['json'] }]
  })
  if (result.canceled || !result.filePath) {
    return { path: null }
  }
  writeBackupToFile(result.filePath)
  return { path: result.filePath }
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
