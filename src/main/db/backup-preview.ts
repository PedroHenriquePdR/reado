import { createHash } from 'node:crypto'
import Database from 'better-sqlite3'
import type { BackupInspection, RecoveryArea, RecoveryDifference, RecoveryMode } from '@shared/backup'
import {
  BackupError, MACHINE_LOCAL_SETTINGS, TABLES, mergeBackup, parseBackupBytes, restoreBackup,
  validateBackupTables, type BackupFile, type FileStore
} from './backup-core'

type Connection = Database.Database
type Column = { name: string; pk: number }
const localSettings = new Set<string>(MACHINE_LOCAL_SETTINGS)

function copyDatabase(connection: Connection) {
  if (connection.inTransaction) throw new BackupError('backup.invalid', 'Operação em curso')
  const image = connection.serialize()
  const databaseDigest = createHash('sha256').update(image).digest('hex')
  // sqlite3_deserialize cannot open a WAL image. serialize() already included
  // the committed WAL pages. Change only this private image to rollback mode.
  image[18] = image[19] = 1
  return { db: new Database(image), databaseDigest }
}

/** Only fixed table names from TABLES and columns from our schema enter SQL. */
function compareRows(db: Connection, area: RecoveryArea): Pick<RecoveryDifference, 'added' | 'kept' | 'replaced' | 'removed'> {
  const columns = db.prepare(`PRAGMA table_info("${area}")`).all() as Column[]
  const keys = columns.filter(col => col.pk)
  const matches = keys.map(({ name }) => `a."${name}" = b."${name}"`).join(' AND ')
  const same = columns.filter(col => !col.pk).map(({ name }) => `a."${name}" IS b."${name}"`).join(' AND ') || '1'
  const { previous, common, kept, current } = db.prepare(`
    SELECT count(*) AS previous, count(b."${keys[0].name}") AS common,
           count(*) FILTER (WHERE b."${keys[0].name}" IS NOT NULL AND ${same}) AS kept,
           (SELECT count(*) FROM "${area}") AS current
    FROM "before_${area}" a LEFT JOIN "${area}" b ON ${matches}
  `).get() as Record<string, number>
  return { added: current - common, kept, replaced: common - kept, removed: previous - common }
}

function inspectRows(db: Connection, payload: BackupFile, result: Pick<BackupInspection, 'summary' | 'warnings'>): RecoveryDifference[] {
  const { summary, warnings } = result
  const differences: RecoveryDifference[] = []
  for (const spec of TABLES) {
    const area = spec.name
    if (area === 'attachment_retention') continue
    const rows = spec.exported ? payload.tables[area] ?? [] : []
    const counts = compareRows(db, area)
    const reused = area === 'labels' && summary ? summary.labelsReused : 0
    let skipped = 0
    if (summary) {
      // Backfills can add completions even when the source has none. For
      // direct inserts use the merge writer's count, not the final growth.
      const accepted = spec.merge === 'skip' ? 0 : spec.summary ? summary[spec.summary] : counts.added
      skipped = rows.length - accepted - reused
    } else if (area === 'settings') {
      skipped = rows.filter(row => localSettings.has(String(row.key))).length
    } else if (area === 'attachments') {
      skipped = warnings.missingAttachments
    }
    differences.push({ area, source: rows.length, ...counts, reused, skipped })
  }
  return differences
}

function exportDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return null
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return null
  const canonical = date.toISOString()
  return value === canonical || value === canonical.replace('.000Z', 'Z') ? canonical : null
}

/** Run the actual recovery transaction, including legacy backfills, in RAM. */
export function inspectBackup(connection: Connection, bytes: Buffer, mode: RecoveryMode): BackupInspection & { databaseDigest: string } {
  const payload = parseBackupBytes(bytes)
  validateBackupTables(payload, mode)
  const { db, databaseDigest } = copyDatabase(connection)
  try {
    db.pragma('temp_store = MEMORY')
    for (const { name } of TABLES) {
      if (name !== 'attachment_retention') {
        db.exec(`CREATE TEMP TABLE "before_${name}" AS SELECT * FROM "${name}"`)
      }
    }
    const files = { verified: 0, empty: 0, bytes: 0 }
    const store: FileStore = {
      simulation: true,
      attachmentsDirectory: 'virtual',
      writeFile(_path, data) {
        files.verified++
        files.bytes += data.length
        if (!data.length) files.empty++
      },
      removeFile() {}
    }
    const { summary, warnings } = mode === 'merge'
      ? mergeBackup(db, payload, store)
      : { ...restoreBackup(db, payload, store), summary: null }
    return {
      databaseDigest,
      mode,
      formatVersion: payload.formatVersion,
      schemaVersion: payload.schemaVersion,
      appVersion: /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(payload.appVersion) ? payload.appVersion : null,
      exportedAt: exportDate(payload.exportedAt),
      differences: inspectRows(db, payload, { summary, warnings }),
      files,
      warnings,
      summary
    }
  } finally {
    db.close()
  }
}
