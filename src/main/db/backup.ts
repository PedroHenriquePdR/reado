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
 * Import and merge have no undo, so the current database is saved first to
 * `<data>/backups/pre-import/` (newest copies kept). Best effort: a failed
 * copy is logged and the operation continues.
 */
function backupBeforeImport(): void {
  try {
    const folder = join(app.getPath('userData'), 'backups', 'pre-import')
    mkdirSync(folder, { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    writeBackupToFile(join(folder, `ReaDo-pre-import-${stamp}.json`))
    const copies = readdirSync(folder)
      .filter((name) => /^ReaDo-pre-import-.+\.json$/.test(name))
      .map((name) => ({ name, mtime: statSync(join(folder, name)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime)
    for (const copy of copies.slice(PRE_IMPORT_COPIES)) {
      unlinkSync(join(folder, copy.name))
    }
  } catch (error) {
    console.warn('[backup] could not save the database before importing:', error)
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
  backupBeforeImport()
  const { warnings } = restoreBackup(getSqlite(), payload, fileStore())
  return { path: filePath, imported: true, warnings }
}

/** Adds what the backup has and the database does not; changes nothing else. */
export function mergeBackupFromFile(filePath: string): BackupMergeResult {
  const payload = parseBackup(readFileSync(filePath, 'utf8'))
  backupBeforeImport()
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
