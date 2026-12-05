import { app, dialog } from 'electron'
import {
  existsSync,
  readFileSync,
  unlinkSync,
  writeFileSync
} from 'node:fs'
import { basename, join } from 'node:path'
import type { BackupMergeSummary } from '@shared/types'
import { attachmentsDirectory } from './attachments'
import { getSqlite } from './database'

const FORMAT_VERSION = 1
const EXPORT_TABLES = [
  'projects',
  'sections',
  'labels',
  'filters',
  'templates',
  'tasks',
  'task_labels',
  'comments',
  'attachments',
  'reminders',
  'settings'
] as const

const IMPORT_DELETE_ORDER = [
  'attachments',
  'task_labels',
  'comments',
  'reminders',
  'change_log',
  'tasks',
  'sections',
  'labels',
  'filters',
  'templates',
  'projects',
  'settings'
] as const

const IMPORT_INSERT_ORDER = [
  'projects',
  'sections',
  'labels',
  'filters',
  'templates',
  'tasks',
  'task_labels',
  'comments',
  'attachments',
  'reminders',
  'settings'
] as const

interface BackupFile {
  formatVersion: number
  appVersion: string
  exportedAt: string
  tables: Record<string, Array<Record<string, unknown>>>
  files?: Record<
    string,
    {
      fileName: string
      mimeType: string
      dataBase64: string
    }
  >
}

export interface BackupMergeResult {
  path: string
  imported: boolean
  summary: BackupMergeSummary
}

function backupFileName(): string {
  return `ReaDo-backup-${new Date().toISOString().slice(0, 10)}.json`
}

function safeFileName(value: string): string {
  return (
    basename(value)
      .replace(/[^\p{L}\p{N}._ -]/gu, '_')
      .trim() || 'arquivo'
  )
}

function readBackupPayload(filePath: string): BackupFile {
  const raw = readFileSync(filePath, 'utf8')
  const payload = JSON.parse(raw) as Partial<BackupFile>
  if (payload.formatVersion !== FORMAT_VERSION || !payload.tables) {
    throw new Error('Arquivo de backup inválido ou de versão incompatível')
  }
  return payload as BackupFile
}

function insertRow(
  connection: ReturnType<typeof getSqlite>,
  table: string,
  row: Record<string, unknown>
): boolean {
  const columns = Object.keys(row)
  const placeholders = columns.map(() => '?').join(', ')
  const result = connection
    .prepare(
      `INSERT OR IGNORE INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`
    )
    .run(...columns.map((column) => row[column]))
  return result.changes > 0
}

export function writeBackupToFile(filePath: string): { path: string; tables: number } {
  const sqlite = getSqlite()
  const tables: Record<string, Array<Record<string, unknown>>> = {}
  const files: NonNullable<BackupFile['files']> = {}

  for (const table of EXPORT_TABLES) {
    const rows = sqlite.prepare(`SELECT * FROM ${table}`).all() as Array<
      Record<string, unknown>
    >

    if (table === 'attachments') {
      const included: Array<Record<string, unknown>> = []
      for (const row of rows) {
        const storedPath = String(row.file_path)
        if (!existsSync(storedPath)) continue
        included.push({ ...row, file_path: '' })
        files[String(row.id)] = {
          fileName: String(row.file_name),
          mimeType: String(row.mime_type),
          dataBase64: readFileSync(storedPath).toString('base64')
        }
      }
      tables[table] = included
      continue
    }

    tables[table] =
      table === 'settings' ? rows.filter((row) => row.key !== 'windowState') : rows
  }

  const payload: BackupFile = {
    formatVersion: FORMAT_VERSION,
    appVersion: app.getVersion(),
    exportedAt: new Date().toISOString(),
    tables,
    files
  }
  writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8')
  return { path: filePath, tables: Object.keys(tables).length }
}

export async function exportBackup(): Promise<{ path: string | null }> {
  const result = await dialog.showSaveDialog({
    title: 'Exportar backup do ReaDo',
    defaultPath: backupFileName(),
    filters: [{ name: 'Backup JSON', extensions: ['json'] }]
  })
  if (result.canceled || !result.filePath) {
    return { path: null }
  }
  writeBackupToFile(result.filePath)
  return { path: result.filePath }
}

export async function importBackup(): Promise<{ path: string | null; imported: boolean }> {
  const result = await dialog.showOpenDialog({
    title: 'Importar backup do ReaDo',
    properties: ['openFile'],
    filters: [{ name: 'Backup JSON', extensions: ['json'] }]
  })
  if (result.canceled || result.filePaths.length === 0) {
    return { path: null, imported: false }
  }
  return readBackupFromFile(result.filePaths[0])
}

export function readBackupFromFile(filePath: string): {
  path: string
  imported: boolean
} {
  const payload = readBackupPayload(filePath)
  const sqlite = getSqlite()
  const oldAttachmentPaths = (
    sqlite.prepare('SELECT file_path FROM attachments').all() as Array<{
      file_path: string
    }>
  ).map((row) => row.file_path)
  const newAttachmentPaths = new Set<string>()

  sqlite.pragma('foreign_keys = OFF')
  try {
    const run = sqlite.transaction(() => {
      for (const table of IMPORT_DELETE_ORDER) {
        sqlite.prepare(`DELETE FROM ${table}`).run()
      }

      for (const table of IMPORT_INSERT_ORDER) {
        const rows = payload.tables?.[table]
        if (!Array.isArray(rows) || rows.length === 0) continue
        const columns = Object.keys(rows[0])
        const placeholders = columns.map(() => '?').join(', ')
        const statement = sqlite.prepare(
          `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`
        )
        for (const row of rows) {
          statement.run(...columns.map((column) => row[column]))
        }
      }

      const attachmentDirectory = attachmentsDirectory()
      for (const [id, file] of Object.entries(payload.files ?? {})) {
        const row = sqlite
          .prepare('SELECT file_name FROM attachments WHERE id = ?')
          .get(id) as { file_name: string } | undefined
        if (!row) continue
        const safeName = safeFileName(file.fileName || row.file_name)
        const storedPath = join(attachmentDirectory, `${id}-${safeName}`)
        writeFileSync(storedPath, Buffer.from(file.dataBase64, 'base64'))
        sqlite
          .prepare('UPDATE attachments SET file_path = ? WHERE id = ?')
          .run(storedPath, id)
        newAttachmentPaths.add(storedPath)
      }
      sqlite
        .prepare("DELETE FROM attachments WHERE file_path IS NULL OR file_path = ''")
        .run()

      const violations = sqlite.pragma('foreign_key_check') as unknown[]
      if (violations.length > 0) {
        throw new Error('O backup contém referências inválidas entre registros')
      }
    })
    run()

    for (const oldPath of oldAttachmentPaths) {
      if (!oldPath || newAttachmentPaths.has(oldPath)) continue
      try {
        unlinkSync(oldPath)
      } catch {
        // Best effort cleanup for files replaced by the imported backup.
      }
    }
  } catch (error) {
    for (const path of newAttachmentPaths) {
      try {
        unlinkSync(path)
      } catch {
        // Best effort cleanup after a failed import.
      }
    }
    throw error
  } finally {
    sqlite.pragma('foreign_keys = ON')
  }

  return { path: filePath, imported: true }
}

/**
 * Adds rows that do not exist yet. Existing rows, IDs and settings are kept.
 * Labels with the same case-insensitive name are reused and their links are
 * remapped, so merging a backup from another installation does not duplicate
 * labels or violate the unique name index.
 */
export function mergeBackupFromFile(filePath: string): BackupMergeResult {
  const payload = readBackupPayload(filePath)
  const sqlite = getSqlite()
  const summary: BackupMergeSummary = {
    projects: 0,
    sections: 0,
    labels: 0,
    labelsReused: 0,
    filters: 0,
    templates: 0,
    tasks: 0,
    taskLabels: 0,
    comments: 0,
    attachments: 0,
    reminders: 0,
    skipped: 0
  }
  const copiedPaths: string[] = []
  const labelMap = new Map<string, string>()

  sqlite.pragma('foreign_keys = OFF')
  try {
    const run = sqlite.transaction(() => {
      const mergeTable = (table: string, count: keyof BackupMergeSummary): void => {
        const rows = payload.tables[table]
        if (!Array.isArray(rows)) return
        for (const row of rows) {
          if (insertRow(sqlite, table, row)) {
            summary[count] = (summary[count] as number) + 1
          } else {
            summary.skipped += 1
          }
        }
      }

      mergeTable('projects', 'projects')
      mergeTable('sections', 'sections')

      const existingLabels = sqlite
        .prepare('SELECT id, name FROM labels')
        .all() as Array<{ id: string; name: string }>
      const labelByName = new Map(
        existingLabels.map((label) => [label.name.toLocaleLowerCase(), label.id])
      )
      const labelById = new Map(existingLabels.map((label) => [label.id, label.id]))

      for (const row of payload.tables.labels ?? []) {
        const backupId = String(row.id)
        const name = String(row.name ?? '')
        const normalized = name.toLocaleLowerCase()
        const byName = labelByName.get(normalized)
        if (byName) {
          labelMap.set(backupId, byName)
          summary.labelsReused += 1
          continue
        }
        if (labelById.has(backupId)) {
          labelMap.set(backupId, backupId)
          summary.labelsReused += 1
          continue
        }
        if (insertRow(sqlite, 'labels', row)) {
          summary.labels += 1
          labelMap.set(backupId, backupId)
          labelByName.set(normalized, backupId)
          labelById.set(backupId, backupId)
        } else {
          const existing = sqlite
            .prepare('SELECT id FROM labels WHERE lower(name) = lower(?)')
            .get(name) as { id: string } | undefined
          if (existing) {
            labelMap.set(backupId, existing.id)
            summary.labelsReused += 1
          } else {
            summary.skipped += 1
          }
        }
      }

      mergeTable('filters', 'filters')
      mergeTable('templates', 'templates')
      mergeTable('tasks', 'tasks')

      for (const row of payload.tables.task_labels ?? []) {
        const taskId = String(row.task_id)
        const backupLabelId = String(row.label_id)
        const labelId = labelMap.get(backupLabelId) ?? backupLabelId
        const taskExists = sqlite
          .prepare('SELECT 1 AS found FROM tasks WHERE id = ?')
          .get(taskId)
        const labelExists = sqlite
          .prepare('SELECT 1 AS found FROM labels WHERE id = ?')
          .get(labelId)
        if (!taskExists || !labelExists) {
          summary.skipped += 1
          continue
        }
        if (
          insertRow(sqlite, 'task_labels', {
            ...row,
            label_id: labelId
          })
        ) {
          summary.taskLabels += 1
        } else {
          summary.skipped += 1
        }
      }

      mergeTable('comments', 'comments')

      const directory = attachmentsDirectory()
      for (const row of payload.tables.attachments ?? []) {
        const id = String(row.id)
        const commentId = String(row.comment_id)
        const file = payload.files?.[id]
        if (!file) {
          summary.skipped += 1
          continue
        }
        const commentExists = sqlite
          .prepare('SELECT 1 AS found FROM comments WHERE id = ?')
          .get(commentId)
        if (!commentExists) {
          summary.skipped += 1
          continue
        }
        if (sqlite.prepare('SELECT 1 AS found FROM attachments WHERE id = ?').get(id)) {
          summary.skipped += 1
          continue
        }
        const storedPath = join(directory, `${id}-${safeFileName(file.fileName)}`)
        writeFileSync(storedPath, Buffer.from(file.dataBase64, 'base64'))
        copiedPaths.push(storedPath)
        const inserted = insertRow(sqlite, 'attachments', {
          ...row,
          file_path: storedPath
        })
        if (inserted) summary.attachments += 1
        else summary.skipped += 1
      }

      mergeTable('reminders', 'reminders')

      const violations = sqlite.pragma('foreign_key_check') as unknown[]
      if (violations.length > 0) {
        throw new Error('O backup contém referências inválidas entre registros')
      }
    })
    run()
  } catch (error) {
    for (const path of copiedPaths) {
      try {
        unlinkSync(path)
      } catch {
        // Best effort cleanup after a failed merge.
      }
    }
    throw error
  } finally {
    sqlite.pragma('foreign_keys = ON')
  }

  return { path: filePath, imported: true, summary }
}

export async function mergeBackup(): Promise<{
  path: string | null
  imported: boolean
  summary: BackupMergeSummary | null
}> {
  const result = await dialog.showOpenDialog({
    title: 'Mesclar backup do ReaDo',
    properties: ['openFile'],
    filters: [{ name: 'Backup JSON', extensions: ['json'] }]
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
