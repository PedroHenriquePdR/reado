import { app, dialog } from 'electron'
import {
  existsSync,
  readFileSync,
  unlinkSync,
  writeFileSync
} from 'node:fs'
import { basename, join } from 'node:path'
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

function backupFileName(): string {
  return `ReaDo-backup-${new Date().toISOString().slice(0, 10)}.json`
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
  if (result.canceled || !result.filePath) return { path: null }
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
  const raw = readFileSync(filePath, 'utf8')
  const payload = JSON.parse(raw) as Partial<BackupFile>
  if (payload.formatVersion !== FORMAT_VERSION || !payload.tables) {
    throw new Error('Arquivo de backup inválido ou de versão incompatível')
  }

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
        const safeName = basename(file.fileName || row.file_name)
          .replace(/[^\p{L}\p{N}._ -]/gu, '_')
          .trim()
        const storedPath = join(
          attachmentDirectory,
          `${id}-${safeName || 'arquivo'}`
        )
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
