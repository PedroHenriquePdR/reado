import { mainT } from '../i18n'
import { app, dialog } from 'electron'
import { randomUUID } from 'node:crypto'
import {
  describeBackupIssue,
  type BackupSafety,
  type BackupWriteIssue,
  type MergedBackup,
  type RecoveredBackup,
  type RecoveryResult
} from '@shared/backup'
import { datedBackupName, isPreImportBackupName, isReservedBackupName } from '../backup-names'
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
import { basename, join } from 'node:path'
import { AppError } from '@shared/errors'
import { attachmentsDirectory } from './attachments'
import { readableAttachment } from './attachment-retention'
import {
  BackupError,
  buildBackup,
  mergeBackup as mergeBackupPayload,
  parseBackup,
  validateBackupTables,
  restoreBackup,
  type BackupFile,
  type FileStore
} from './backup-core'
import { getSqlite } from './database'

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

function writeBackupPayload(filePath: string, payload: BackupFile, preserveExisting = false) {
  // A local legacy key can make our own JSON ineligible for restore.
  validateBackupTables(payload, 'restore')
  publishBackup(filePath, JSON.stringify(payload, null, 2), preserveExisting)
  return { path: filePath, tables: Object.keys(payload.tables).length, omittedAttachments: payload.omittedAttachments ?? 0 }
}

export function writeDatedBackup(folder: string, payload: BackupFile, kind: 'backup' | 'pre-import') {
  // Two requests can share a millisecond. Skip broken links, directories
  // and leftover staging files as well as backups already published.
  let stamp = Date.now()
  let name: string
  do {
    name = datedBackupName(kind, new Date(stamp++), Boolean(payload.omittedAttachments))
  } while (lstatSync(join(folder, name), { throwIfNoEntry: false }) ||
    lstatSync(join(folder, name + '.tmp'), { throwIfNoEntry: false }))
  const path = join(folder, name)
  writeBackupPayload(path, payload, true)
  return { name, path }
}

export function writeBackupToFile(filePath: string) {
  // A folder can become the automatic destination even after this export.
  if (isReservedBackupName(basename(filePath))) throw backupWriteError({ kind: 'reservedName' })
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
function backupBeforeImport(mode: 'restore' | 'merge', source: string): BackupSafety {
  let folder: string
  let saved: string
  let omitted: number
  try {
    folder = join(app.getPath('userData'), 'backups', 'pre-import')
    mkdirSync(folder, { recursive: true })
    const backup = buildCurrentBackup()
    omitted = backup.omittedAttachments ?? 0
    saved = writeDatedBackup(folder, backup, 'pre-import').name
  } catch {
    console.warn('[backup] pre-import copy failed')
    if (mode === 'restore') throw new AppError('backup.preImportFailed', mainT()('system.preImportFailed'))
    return { kind: 'failed' }
  }
  try {
    // The selected input itself may be the oldest safety copy. Compare
    // file identities so aliases and different spellings stay protected.
    const input = statSync(source, { bigint: true })
    const copies = readdirSync(folder)
      .filter(name => name !== saved && isPreImportBackupName(name) &&
        name.endsWith('.partial.json') === Boolean(omitted))
      .map(name => ({ name, stat: lstatSync(join(folder, name), { bigint: true }) }))
      .filter(copy => copy.stat.isFile())
      .map(({ name, stat }) => ({
        name, time: stat.mtimeMs, selected: stat.dev === input.dev && stat.ino === input.ino
      }))
      .sort((a, b) => Number(b.selected) - Number(a.selected) || Number(b.time - a.time) ||
        b.name.localeCompare(a.name))
    for (const copy of copies.slice(PRE_IMPORT_COPIES - 1)) {
      if (!copy.selected) unlinkSync(join(folder, copy.name))
    }
  } catch {
    console.warn('[backup] pre-import retention failed')
  }
  return omitted ? { kind: 'partial', count: omitted } : { kind: 'complete' }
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

/** Recoverable failures use trusted, translated messages only. */
function recoveryError(error: unknown): AppError {
  if (error instanceof AppError && error.code === 'backup.preImportFailed') return error
  if (error instanceof BackupError) {
    const key = error.code === 'backup.newerSchema' ? 'newerSchema'
      : error.code === 'backup.cycle' ? 'cycle'
      : error.code === 'backup.invalidReferences' ? 'invalidReferences'
      : 'invalid'
    return new AppError(error.code, mainT()(`preferences.backups.${key}`))
  }
  return new AppError('backup.recoveryFailed', mainT()('preferences.backups.recoveryFailed'))
}

async function chooseBackup(mode: 'restore' | 'merge'): Promise<string | null> {
  try {
    const result = await dialog.showOpenDialog({
      title: mainT()(mode === 'restore' ? 'system.dialogs.importBackup' : 'system.dialogs.mergeBackup'),
      properties: ['openFile'],
      filters: [{ name: mainT()('system.dialogs.backupFiles'), extensions: ['json'] }]
    })
    return result.canceled ? null : result.filePaths[0] || null
  } catch {
    throw new AppError('backup.openFailed', mainT()('preferences.backups.openFailed'))
  }
}

export async function importBackup(): Promise<RecoveryResult> {
  const path = await chooseBackup('restore')
  return path ? readBackupFromFile(path) : { path: null, imported: false }
}

/** Replaces the whole database with the backup (local machine settings stay). */
export function readBackupFromFile(filePath: string): RecoveredBackup {
  try {
    const payload = parseBackup(readFileSync(filePath, 'utf8'))
    validateBackupTables(payload, 'restore')
    const safety = backupBeforeImport('restore', filePath)
    const { warnings } = restoreBackup(getSqlite(), payload, fileStore())
    return { path: filePath, imported: true, warnings: { ...warnings, safety } }
  } catch (error) {
    throw recoveryError(error)
  }
}

/** Adds what the backup has and the database does not; changes nothing else. */
export function mergeBackupFromFile(filePath: string): MergedBackup {
  try {
    const payload = parseBackup(readFileSync(filePath, 'utf8'))
    validateBackupTables(payload, 'merge')
    const safety = backupBeforeImport('merge', filePath)
    const { summary, warnings } = mergeBackupPayload(getSqlite(), payload, fileStore())
    return { path: filePath, imported: true, summary, warnings: { ...warnings, safety } }
  } catch (error) {
    throw recoveryError(error)
  }
}

export async function mergeBackup(): Promise<RecoveryResult<MergedBackup>> {
  const path = await chooseBackup('merge')
  return path ? mergeBackupFromFile(path) : { path: null, imported: false }
}
