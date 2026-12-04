import { dialog } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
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
  'reminders',
  'settings'
] as const

interface BackupFile {
  formatVersion: number
  appVersion: string
  exportedAt: string
  tables: Record<string, Array<Record<string, unknown>>>
}

function backupFileName(): string {
  return `ReaDo-backup-${new Date().toISOString().slice(0, 10)}.json`
}

export function writeBackupToFile(filePath: string): { path: string; tables: number } {
  const sqlite = getSqlite()
  const tables: Record<string, Array<Record<string, unknown>>> = {}
  for (const table of EXPORT_TABLES) {
    const rows = sqlite.prepare(`SELECT * FROM ${table}`).all() as Array<
      Record<string, unknown>
    >
    tables[table] =
      table === 'settings' ? rows.filter((row) => row.key !== 'windowState') : rows
  }

  const payload: BackupFile = {
    formatVersion: FORMAT_VERSION,
    appVersion: '0.1.0',
    exportedAt: new Date().toISOString(),
    tables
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

      const violations = sqlite.pragma('foreign_key_check') as unknown[]
      if (violations.length > 0) {
        throw new Error('O backup contém referências inválidas entre registros')
      }
    })
    run()
  } finally {
    sqlite.pragma('foreign_keys = ON')
  }

  return { path: filePath, imported: true }
}
