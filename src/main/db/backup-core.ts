import { isUtf8 } from 'node:buffer'
import { DEFAULT_SETTINGS } from '@shared/types'
import { createHash, randomUUID } from 'node:crypto'
import type Database from 'better-sqlite3'
import { basename, join } from 'node:path'
import { storedClock } from '@shared/floating-time'
import { normalizeText } from '@shared/text'
import type { BackupMergeSummary } from '@shared/types'
import type { BackupWarnings, RecoveryArea } from '@shared/backup'
import { LATEST_SCHEMA_VERSION, runBackfillsSince } from './database'
import { backfillProjectLayouts, storedViewOptions } from './project-layouts'
import { managedAttachment, protectedAttachments, reservedAttachmentIds, retainAttachment } from './attachment-retention'
import { finishCollapseMigration } from './collapsed'
import { parseStoredHistoryPayload, planCompletions, type HistoryEntryRef } from '../history-payload'
import { invalidateFocusSlot, measureFocus } from './focus'
import { finishImported, validFocusDay, validFocusRow, type FocusRow } from './focus-row'
import { sanitizeAllTaskContainers, sanitizeTaskContainers } from './tasks'

/**
 * Backup format, independent of Electron so it can be unit tested against a
 * real (in-memory) database.
 *
 * Format 2 adds `schemaVersion` (the database `user_version`), so an app can
 * refuse a backup written by a newer schema and re-run data backfills for a
 * backup written by an older one. Format 1 files (v0.1–v0.3) are still read.
 */

export const BACKUP_FORMAT_VERSION = 2
/** Format 1 files were written by v0.1–v0.3.x, whose newest schema was 7. */
const LEGACY_SCHEMA_VERSION = 7

type Connection = Database.Database
type Row = Record<string, unknown>

export interface BackupBlob {
  fileName: string
  mimeType: string
  dataBase64: string
}

export interface BackupFile {
  formatVersion: number
  schemaVersion: number
  appVersion: string
  exportedAt: string
  tables: Record<string, Row[]>
  files?: Record<string, BackupBlob>
  /** Missing or unsafe local references. Never publish their names or paths. */
  omittedAttachments?: number
}

export class BackupError extends Error {
  constructor(
    readonly code: string,
    message: string
  ) {
    super(message)
    this.name = 'BackupError'
  }
}

type MergeRule =
  /** insert rows whose id does not exist yet */
  | 'insert'
  /** reuse labels by (normalized) name, remap links */
  | 'labels'
  /** only rows whose task was inserted by this same merge */
  | 'task-children'
  /** only files of comments inserted by this same merge */
  | 'attachments'
  /** origins of records inserted by this merge */
  | 'origins'
  /** never merged */
  | 'skip'

interface TableSpec {
  name: RecoveryArea | 'attachment_retention'
  exported: boolean
  /** First schema exporting this table (default: 1). */
  since?: number
  merge: MergeRule
  summary?: Exclude<keyof BackupMergeSummary, 'skipped' | 'labelsReused'>
}

/**
 * Every table of the database, in insert (dependency) order; import deletes
 * in reverse order. A table missing here is a bug: the test "nenhuma tabela
 * esquecida" compares this list with sqlite_master.
 */
export const TABLES: readonly TableSpec[] = [
  { name: 'projects', exported: true, merge: 'insert', summary: 'projects' },
  { name: 'sections', exported: true, merge: 'insert', summary: 'sections' },
  { name: 'labels', exported: true, merge: 'labels', summary: 'labels' },
  { name: 'filters', exported: true, merge: 'insert', summary: 'filters' },
  { name: 'templates', exported: true, since: 4, merge: 'insert', summary: 'templates' },
  { name: 'tasks', exported: true, merge: 'insert', summary: 'tasks' },
  { name: 'task_labels', exported: true, merge: 'task-children', summary: 'taskLabels' },
  { name: 'comments', exported: true, since: 2, merge: 'task-children', summary: 'comments' },
  { name: 'attachments', exported: true, since: 3, merge: 'attachments', summary: 'attachments' },
  { name: 'reminders', exported: true, since: 5, merge: 'task-children', summary: 'reminders' },
  { name: 'task_completions', exported: true, since: 10, merge: 'task-children', summary: 'completions' },
  { name: 'focus_sessions', exported: true, since: 26, merge: 'task-children', summary: 'focusSessions' },
  { name: 'settings', exported: true, merge: 'skip' },
  { name: 'external_refs', exported: true, since: 19, merge: 'origins' },
  // Only local paths, retained even on a full restore (E117).
  { name: 'attachment_retention', exported: false, merge: 'skip' },
  // Undo journal: local to this database, never exported; cleared on import.
  { name: 'change_log', exported: false, merge: 'skip' },
  // Activity (plan E25e): a local journal too, up to 100,000 rows of ids a
  // full import replaces; not exported, cleared on import.
  { name: 'activity_log', exported: false, merge: 'skip' }
]

/**
 * Settings that describe this machine. A full import keeps the local values
 * instead of taking them from the backup (another computer's backup folder,
 * login item or update preferences must not leak in).
 */
export const MACHINE_LOCAL_SETTINGS = [
  'windowState',
  'backupFolder',
  'autoBackup',
  'openAtLogin',
  'checkUpdatesOnStartup',
  'autoDownloadUpdates',
  // Global shortcuts and the backup schedule belong to this machine (E27).
  'quickAddShortcut',
  'showAppShortcut',
  'backupIntervalHours',
  'backupKeep',
  // Zoom and keep on top describe this window on this screen (E51).
  'zoomLevel',
  'alwaysOnTop',
  'startMinimized'
] as const

const LOCAL_SETTING_KEYS: ReadonlySet<string> = new Set(MACHINE_LOCAL_SETTINGS)

function emptySummary(): BackupMergeSummary {
  return {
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
    completions: 0,
    focusSessions: 0,
    skipped: 0
  }
}

export function safeFileName(value: string): string {
  return (
    basename(value)
      .replace(/[^\p{L}\p{N}._ -]/gu, '_')
      .trim() || 'arquivo'
  )
}

function quoteIdentifier(identifier: string): string {
  return `"${identifier.replaceAll('"', '""')}"`
}

/** Reject malformed byte sequences before decoding can silently replace them. */
export function parseBackupBytes(bytes: Buffer): BackupFile {
  if (!isUtf8(bytes)) throw new BackupError('backup.invalid', 'Codificação de arquivo inválida')
  return parseBackup(bytes.toString('utf8'))
}

/** Parses and validates a backup file's JSON text. */
export function parseBackup(raw: string): BackupFile {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new BackupError('backup.invalid', 'Arquivo de backup inválido ou de versão incompatível')
  }
  if (parsed === null || typeof parsed !== 'object') {
    throw new BackupError('backup.invalid', 'Arquivo de backup inválido ou de versão incompatível')
  }
  const payload = parsed as Partial<BackupFile>
  if (payload.formatVersion !== 1 && payload.formatVersion !== BACKUP_FORMAT_VERSION) {
    throw new BackupError(
      'backup.unsupportedFormat',
      'Arquivo de backup inválido ou de versão incompatível'
    )
  }
  const tables = payload.tables
  if (!tables || typeof tables !== 'object' || Array.isArray(tables) ||
      !TABLES.some((spec) => spec.exported && Object.hasOwn(tables, spec.name))) {
    throw new BackupError('backup.invalid', 'Arquivo de backup inválido ou de versão incompatível')
  }
  const schema = payload.formatVersion === 1 ? LEGACY_SCHEMA_VERSION : payload.schemaVersion
  // Preserve numeric strings without treating true or [1] as version 1.
  const schemaVersion = typeof schema === 'string' && /^\d+$/.test(schema) ? Number(schema) : schema
  if (typeof schemaVersion !== 'number' || !Number.isInteger(schemaVersion) || schemaVersion < 1) {
    throw new BackupError('backup.invalid', 'Arquivo de backup inválido ou de versão incompatível')
  }
  if (schemaVersion > LATEST_SCHEMA_VERSION) {
    throw new BackupError(
      'backup.newerSchema',
      `Este backup foi feito por uma versão mais nova do ReaDo (esquema ${schemaVersion}). Atualize o app para importá-lo.`
    )
  }
  for (const [table, rows] of Object.entries(tables)) {
    if (!Array.isArray(rows) || rows.some((row) => row === null || typeof row !== 'object' || Array.isArray(row))) {
      throw new BackupError('backup.invalid', `Tabela inválida no backup: ${table}`)
    }
  }
  const omitted = payload.omittedAttachments
  if (omitted !== undefined && (!Number.isSafeInteger(omitted) || omitted < 0)) {
    throw new BackupError('backup.invalid', 'Contagem de anexos inválida no backup')
  }
  return {
    formatVersion: payload.formatVersion,
    schemaVersion,
    appVersion: String(payload.appVersion ?? ''),
    exportedAt: String(payload.exportedAt ?? ''),
    tables,
    files: payload.files ?? {},
    ...(omitted ? { omittedAttachments: omitted } : {})
  }
}

/**
 * A merge can be partial. A restore first replaces the entire database, so
 * a missing table cannot stand for an empty one. Legacy format 1 accepts
 * just projects and tasks. Later tables depend on the exporting schema.
 */
export function validateBackupTables(backup: BackupFile, mode: 'restore' | 'merge'): void {
  for (const spec of TABLES) {
    if (!spec.exported || (mode === 'merge' && spec.merge === 'skip')) continue
    const required = mode === 'restore' && (backup.formatVersion === 1
      ? spec.name === 'projects' || spec.name === 'tasks'
      : (spec.since ?? 1) <= backup.schemaVersion)
    const rows = backup.tables[spec.name]
    if (!required && rows === undefined) continue
    if (!Array.isArray(rows)) {
      throw new BackupError('backup.invalid', 'O backup está incompleto. Confira o arquivo antes de restaurar.')
    }
    if (spec.name === 'focus_sessions' && rows.length) {
      const completions = new Map((backup.tables.task_completions ?? []).map(row => [row.id, row.task_id]))
      const tasks = new Set((backup.tables.tasks ?? []).map(row => row.id))
      // An undo leaves unlinked sessions on the same occurrence. Only
      // non-null links must agree in both directions, including on merge.
      const byOccurrence = new Map<string, string>()
      const byCompletion = new Map<string, string>()
      const invalid = () => new BackupError('backup.invalid', 'Sessão de foco inválida no backup.')
      for (const row of rows) {
        if (!validFocusRow(row) || !tasks.has(row.task_id)) throw invalid()
        const id = row.completion_id
        if (id === null) continue
        const occurrence = JSON.stringify([row.task_id, row.occurrence])
        if (completions.get(id) !== row.task_id ||
            (byOccurrence.has(occurrence) && byOccurrence.get(occurrence) !== id) ||
            (byCompletion.has(id) && byCompletion.get(id) !== occurrence)) throw invalid()
        byOccurrence.set(occurrence, id)
        byCompletion.set(id, occurrence)
      }
      for (const event of backup.tables.task_completions ?? []) {
        if (byCompletion.has(String(event.id)) && !validFocusDay(event.completed_day)) throw invalid()
      }
    }
    const keys = spec.name === 'settings' ? ['key']
      : spec.name === 'task_labels' ? ['task_id', 'label_id']
      : spec.name === 'external_refs' ? ['source', 'entity', 'external_id', 'local_id']
      : ['id']
    if (rows.some((row) => keys.some((key) => {
      const id = row[key]
      return typeof id !== 'string' || !id.trim()
    }))) {
      throw new BackupError('backup.invalid', 'O backup tem registros sem identificação.')
    }
  }
}

function toSqlValue(table: string, column: string, value: unknown): unknown {
  if (value === undefined || value === null) return null
  if (typeof value === 'boolean') return value ? 1 : 0
  if (typeof value === 'number' || typeof value === 'string' || typeof value === 'bigint') {
    return value
  }
  throw new BackupError('backup.invalidValue', `Valor inválido no backup em ${table}.${column}`)
}

/**
 * Inserts backup rows using only columns that exist in the table (names are
 * never taken verbatim from the file into SQL) and one statement per column
 * set, so rows with different keys import correctly and missing columns get
 * their DEFAULT.
 */
class RowWriter {
  private readonly columns = new Map<string, Set<string>>()
  private readonly statements = new Map<string, Database.Statement>()
  private readonly warned = new Set<string>()

  constructor(
    private readonly connection: Connection,
    private readonly verb: 'INSERT' | 'INSERT OR IGNORE',
    private readonly warnings: BackupWarnings
  ) {}

  private columnsOf(table: string): Set<string> {
    let set = this.columns.get(table)
    if (!set) {
      const info = this.connection.prepare(`PRAGMA table_info(${quoteIdentifier(table)})`).all() as Array<{
        name: string
      }>
      set = new Set(info.map((column) => column.name))
      this.columns.set(table, set)
    }
    return set
  }

  write(table: string, row: Row): boolean {
    if (table === 'focus_sessions') row = finishImported(row as FocusRow)
    if (table === 'tasks' && 'subtasks_collapsed' in row) {
      row = { ...row, subtasks_collapsed: row.subtasks_collapsed === 1 ? 1 : 0 }
    }
    if (table === 'tasks' && row.due_datetime) {
      const time = storedClock({
        dueDate: typeof row.due_date === 'string' ? row.due_date : null,
        dueDatetime: typeof row.due_datetime === 'string' ? row.due_datetime : null,
        dueLocalTime: typeof row.due_local_time === 'string' ? row.due_local_time : null,
        dueTimezone: typeof row.due_timezone === 'string' ? row.due_timezone : null
      })
      row = { ...row, due_local_time: time }
    }
    const allowed = this.columnsOf(table)
    const keys: string[] = []
    for (const key of Object.keys(row)) {
      if (allowed.has(key)) {
        keys.push(key)
      } else if (!this.warned.has(`${table}.${key}`)) {
        this.warned.add(`${table}.${key}`)
        this.warnings.ignoredColumns++
      }
    }
    if (keys.length === 0) return false
    const signature = `${table}\u0000${keys.join('\u0000')}`
    let statement = this.statements.get(signature)
    if (!statement) {
      statement = this.connection.prepare(
        `${this.verb} INTO ${quoteIdentifier(table)} (${keys.map(quoteIdentifier).join(', ')}) VALUES (${keys
          .map(() => '?')
          .join(', ')})`
      )
      this.statements.set(signature, statement)
    }
    return statement.run(...keys.map((key) => toSqlValue(table, key, row[key]))).changes > 0
  }
}

/** First id found inside a parent_id cycle, or null. */
function findParentCycle(connection: Connection, table: 'tasks' | 'projects'): string | null {
  const rows = connection
    .prepare(`SELECT id, parent_id FROM ${table} WHERE parent_id IS NOT NULL`)
    .all() as Array<{ id: string; parent_id: string }>
  const parentOf = new Map(rows.map((row) => [row.id, row.parent_id]))
  const acyclic = new Set<string>()
  for (const start of parentOf.keys()) {
    const path = new Set<string>()
    let current: string | undefined = start
    while (current !== undefined && parentOf.has(current) && !acyclic.has(current)) {
      if (path.has(current)) return current
      path.add(current)
      current = parentOf.get(current)
    }
    for (const id of path) acyclic.add(id)
  }
  return null
}

function assertNoCycles(connection: Connection): void {
  for (const table of ['tasks', 'projects'] as const) {
    if (findParentCycle(connection, table)) {
      throw new BackupError(
        'backup.cycle',
        table === 'tasks'
          ? 'O backup contém subtarefas em ciclo (uma tarefa é subtarefa de si mesma).'
          : 'O backup contém projetos em ciclo (um projeto é subprojeto de si mesmo).'
      )
    }
  }
}

function assertForeignKeys(connection: Connection): void {
  const violations = connection.pragma('foreign_key_check') as unknown[]
  // An id alone is insufficient when INSERT OR IGNORE kept an earlier
  // completion with the same id but a different task.
  const wrongTask = connection.prepare(`SELECT 1 FROM focus_sessions f
    JOIN task_completions c ON c.id = f.completion_id WHERE c.task_id <> f.task_id LIMIT 1`).get()
  if (violations.length > 0 || wrongTask) {
    throw new BackupError(
      'backup.invalidReferences',
      'O backup contém referências inválidas entre registros'
    )
  }
}

export interface ExportOptions {
  appVersion: string
  /** File contents of a stored attachment, or null when it is missing. */
  readAttachment: (storedPath: string, id: string) => Buffer | null
  now?: Date
}

/**
 * What a backup holds, without when it was made (plan E27b): equal
 * fingerprints mean nothing changed, so the automatic backup is skipped.
 */
export function backupFingerprint(backup: Pick<BackupFile, 'tables' | 'files' | 'omittedAttachments'>): string {
  // Settings of this machine are not restored by an import, so they are no
  // change; neither is a default written for the first time (absent = default).
  const defaults = DEFAULT_SETTINGS as unknown as Record<string, unknown>
  const tables = {
    ...backup.tables,
    settings: (backup.tables.settings ?? []).filter((row) => {
      const key = String(row.key)
      return !LOCAL_SETTING_KEYS.has(key) && row.value !== JSON.stringify(defaults[key])
    })
  }
  return createHash('sha256')
    .update(JSON.stringify({ tables, files: backup.files ?? {}, omittedAttachments: backup.omittedAttachments ?? 0 }))
    .digest('hex')
}

/** Builds the backup payload of the whole database. */
export function buildBackup(connection: Connection, options: ExportOptions): BackupFile {
  const tables: Record<string, Row[]> = {}
  const files: Record<string, BackupBlob> = Object.create(null)
  let omittedAttachments = 0

  for (const spec of TABLES) {
    if (!spec.exported) continue
    const rows = connection.prepare(`SELECT * FROM ${quoteIdentifier(spec.name)}`).all() as Row[]
    if (spec.name === 'focus_sessions') {
      tables.focus_sessions = rows.map(row => measureFocus(connection, row as FocusRow))
      continue
    }

    if (spec.name === 'attachments') {
      tables.attachments = []
      for (const row of rows) {
        const data = options.readAttachment(String(row.file_path ?? ''), String(row.id))
        if (data === null) {
          omittedAttachments += 1
          continue
        }
        tables.attachments.push({ ...row, file_path: '' })
        files[String(row.id)] = {
          fileName: String(row.file_name),
          mimeType: String(row.mime_type),
          dataBase64: data.toString('base64')
        }
      }
      continue
    }

    tables[spec.name] =
      spec.name === 'settings' ? rows.filter((row) => row.key !== 'windowState') : rows
  }

  return {
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: connection.pragma('user_version', { simple: true }) as number,
    appVersion: options.appVersion,
    exportedAt: (options.now ?? new Date()).toISOString(),
    tables,
    files,
    ...(omittedAttachments ? { omittedAttachments } : {})
  }
}

export interface FileStore {
  /** A simulation must never inspect or enqueue old paths in the real profile. */
  simulation?: true
  attachmentsDirectory: string
  /** Creates exclusively and cleans its own partial output on error. */
  writeFile: (path: string, data: Buffer) => void
  removeFile: (path: string) => void
}

export interface RestoreResult {
  warnings: BackupWarnings
}

function recoveryWarnings(payload: BackupFile): BackupWarnings {
  return { sourceOmissions: payload.omittedAttachments ?? 0, missingAttachments: 0, ignoredColumns: 0 }
}

function storedAttachmentPath(directory: string, fileName: string): string {
  // The backup id is an opaque key. Reusing it as a filename could also
  // overwrite the very bytes we must preserve if the transaction fails.
  return join(directory, `${randomUUID()}-${safeFileName(fileName)}`)
}

function attachmentFile(payload: BackupFile, row: Row): { fileName: string; bytes: Buffer } | null {
  const id = String(row.id)
  if (!payload.files || !Object.hasOwn(payload.files, id)) return null
  const file = payload.files[id]
  const raw = file?.dataBase64
  const name = file?.fileName || row.file_name
  if (typeof raw !== 'string' || typeof name !== 'string') {
    throw new BackupError('backup.invalid', 'Anexo inválido no backup')
  }
  const encoded = raw.replace(/[ \r\n\t]/g, '')
  const bytes = Buffer.from(encoded, 'base64')
  // Buffer.from silently ignores invalid characters and truncated groups.
  if (bytes.toString('base64') !== encoded) {
    throw new BackupError('backup.invalid', 'Conteúdo de anexo inválido no backup')
  }
  return { fileName: name, bytes }
}

/** The database has rolled back, so a file in use needs a new, independent
 * queue entry. Do not mask the import error if even the queue is unavailable. */
function cleanupFailedImport(connection: Connection, files: FileStore, paths: Map<string, string>): void {
  for (const [path, id] of paths) {
    try {
      files.removeFile(path)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue
      try {
        retainAttachment(connection, id, path, new Date().toISOString())
      } catch {
        console.warn('[backup] could not queue an incomplete attachment')
      }
    }
  }
}

function requireOwnTransaction(connection: Connection): void {
  if (connection.inTransaction) throw new BackupError('backup.invalid', 'A importação precisa de uma transação própria')
}

/**
 * Replaces the whole database with the backup (one transaction), keeping
 * this machine's local settings. Attachment files are written first and
 * removed again if anything fails; replaced files are removed only after
 * the commit.
 */
export function restoreBackup(
  connection: Connection,
  payload: BackupFile,
  files: FileStore
): RestoreResult {
  validateBackupTables(payload, 'restore')
  requireOwnTransaction(connection)
  const warnings = recoveryWarnings(payload)
  const writer = new RowWriter(connection, 'INSERT', warnings)
  const obsolete = new Set<string>()
  const localSettings = connection
    .prepare(
      `SELECT key, value FROM settings WHERE key IN (${MACHINE_LOCAL_SETTINGS.map(() => '?').join(', ')})`
    )
    .all(...MACHINE_LOCAL_SETTINGS) as Array<{ key: string; value: string }>
  const writtenPaths = new Map<string, string>()

  connection.pragma('foreign_keys = OFF')
  try {
    const run = connection.transaction(() => {
      if (!files.simulation) {
        // Record replacements before commit. A crash or sharing violation
        // leaves a retryable entry without invalidating a successful restore.
        const retained = new Set(connection.prepare('SELECT file_path FROM attachment_retention').pluck().all() as string[])
        const isProtected = protectedAttachments(files.attachmentsDirectory, retained)
        const previous = connection.prepare('SELECT id, file_path FROM attachments').all() as Array<{
          id: string; file_path: string
        }>
        const now = new Date().toISOString()
        for (const { id, file_path: path } of previous) {
          if (!managedAttachment(files.attachmentsDirectory, path, id) || retained.has(path)) continue
          retainAttachment(connection, id, path, now)
          if (!isProtected(path)) obsolete.add(path)
        }
      }
      for (const spec of [...TABLES].reverse()) {
        if (spec.name === 'attachment_retention') continue
        connection.prepare(`DELETE FROM ${quoteIdentifier(spec.name)}`).run()
      }

      for (const spec of TABLES) {
        if (!spec.exported) continue
        for (const row of payload.tables[spec.name] ?? []) {
          if (spec.name === 'settings' && LOCAL_SETTING_KEYS.has(String(row.key))) {
            continue
          }
          if (spec.name === 'attachments') {
            const file = attachmentFile(payload, row)
            if (!file) {
              warnings.missingAttachments++
              continue
            }
            const path = storedAttachmentPath(files.attachmentsDirectory, file.fileName)
            writer.write(spec.name, { ...row, file_path: path })
            files.writeFile(path, file.bytes)
            writtenPaths.set(path, String(row.id))
            continue
          }
          writer.write(spec.name, row)
        }
      }

      const keepLocal = connection.prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      )
      for (const setting of localSettings) keepLocal.run(setting.key, setting.value)
      finishCollapseMigration(connection)
      backfillProjectLayouts(connection)

      runBackfillsSince(connection, payload.schemaVersion)
      assertNoCycles(connection)
      sanitizeAllTaskContainers(connection)
      assertForeignKeys(connection)
    })
    run()
    invalidateFocusSlot(connection)
  } catch (error) {
    cleanupFailedImport(connection, files, writtenPaths)
    throw error
  } finally {
    connection.pragma('foreign_keys = ON')
  }

  for (const path of obsolete) {
    if (writtenPaths.has(path)) continue
    try {
      files.removeFile(path)
      connection.prepare('DELETE FROM attachment_retention WHERE file_path = ?').run(path)
    } catch {
      // Retry after the retention period at startup.
    }
  }

  return { warnings }
}

export interface MergeResult extends RestoreResult {
  summary: BackupMergeSummary
}

/** Undo may have detached the completion while retaining its session ids.
 * Importing a different task under that id would let a later redo/undo
 * remove the imported completion. Include the old pre-E7 payloads too. */
function reservedCompletionIds(db: Connection): Set<string> {
  const ids = new Set<string>()
  const entries = db.prepare(`SELECT id, entity_id AS entityId, created_at AS createdAt, payload
    FROM change_log WHERE entity_type IN ('task', 'batch') AND undoable = 1
      AND coalesce(undone_at, '') <> 'discarded' AND coalesce(action, '') <> 'history.invalid'`)
    .iterate() as Iterable<HistoryEntryRef & { payload: string }>
  for (const entry of entries) {
    const payload = parseStoredHistoryPayload(entry.payload)
    if (!payload) continue
    for (const item of payload.entity === 'batch' ? payload.items : [payload]) {
      const changes = planCompletions(item, 'redo', entry)
      for (const row of changes.insert) ids.add(row.id)
      for (const id of changes.remove) ids.add(id)
    }
  }
  return ids
}

/**
 * Adds what does not exist yet and never changes existing records:
 * - projects, sections, filters, templates and tasks are inserted when their
 *   id is new;
 * - labels are reused by name (accents and case ignored) or id;
 * - links, comments and reminders only come with tasks inserted by this
 *   merge, and attachment files only with comments inserted by it (older
 *   versions attached them to existing, even deleted, records).
 */
export function mergeBackup(
  connection: Connection,
  payload: BackupFile,
  files: FileStore
): MergeResult {
  validateBackupTables(payload, 'merge')
  requireOwnTransaction(connection)
  const warnings = recoveryWarnings(payload)
  const writer = new RowWriter(connection, 'INSERT OR IGNORE', warnings)
  const summary = emptySummary()
  const options = storedViewOptions(payload.tables.settings?.find((row) => row.key === 'viewOptions')?.value)
  const insertedTasks = new Set<string>()
  const insertedComments = new Set<string>()
  const originTypes = new Map([['projects', 'project'], ['tasks', 'task'], ['sections', 'section'], ['filters', 'filter']])
  const origins = new Map([
    ['task', insertedTasks], ['comment', insertedComments], ['project', new Set<string>()],
    ['filter', new Set<string>()], ['section', new Set<string>()], ['completion', new Set<string>()]
  ])
  const labelMap = new Map<string, string>()
  const copiedPaths = new Map<string, string>()
  const reservedCompletions = payload.tables.task_completions?.length ? reservedCompletionIds(connection) : null

  const count = (spec: TableSpec, inserted: boolean): void => {
    if (inserted && spec.summary) summary[spec.summary] += 1
    else if (!inserted) summary.skipped += 1
  }

  connection.pragma('foreign_keys = OFF')
  try {
    const run = connection.transaction(() => {
      for (const spec of TABLES) {
        const rows = payload.tables[spec.name] ?? []
        if (spec.merge === 'skip') continue

        if (spec.merge === 'insert') {
          for (const row of rows) {
            const layout = spec.name === 'projects' ? options['project:' + String(row.id)]?.layout : undefined
            const inserted = writer.write(spec.name, layout ? { ...row, view_style: layout } : row)
            const entity = originTypes.get(spec.name)
            if (inserted && entity) origins.get(entity)?.add(String(row.id))
            count(spec, inserted)
          }
          continue
        }

        if (spec.merge === 'labels') {
          const existing = connection.prepare('SELECT id, name FROM labels').all() as Array<{
            id: string
            name: string
          }>
          const byName = new Map(existing.map((label) => [normalizeText(label.name), label.id]))
          const byId = new Set(existing.map((label) => label.id))
          for (const row of rows) {
            const backupId = String(row.id)
            const key = normalizeText(String(row.name ?? ''))
            const reused = byName.get(key) ?? (byId.has(backupId) ? backupId : undefined)
            if (reused) {
              labelMap.set(backupId, reused)
              summary.labelsReused += 1
              continue
            }
            if (writer.write('labels', row)) {
              labelMap.set(backupId, backupId)
              byName.set(key, backupId)
              byId.add(backupId)
              summary.labels += 1
            } else {
              summary.skipped += 1
            }
          }
          continue
        }

        if (spec.merge === 'task-children') {
          for (const row of rows) {
            // A project comment (plan E71/E73): no task; it comes in when its
            // project is here (ids are kept on merge), or with neither = the Inbox's.
            const projectComment = spec.name === 'comments' && (row.task_id === null || row.task_id === undefined)
            if (projectComment) {
              const projectHere =
                row.project_id === null ||
                row.project_id === undefined ||
                Boolean(connection.prepare('SELECT 1 FROM projects WHERE id = ?').get(row.project_id))
              if (!projectHere) {
                summary.skipped += 1
                continue
              }
              const inserted = writer.write(spec.name, row)
              if (inserted) insertedComments.add(String(row.id))
              count(spec, inserted)
              continue
            }
            if (!insertedTasks.has(String(row.task_id))) {
              summary.skipped += 1
              continue
            }
            if (spec.name === 'task_completions' && reservedCompletions?.has(String(row.id))) {
              throw new BackupError('backup.invalidReferences', 'Conflito com uma conclusão do histórico.')
            }
            if (spec.name === 'focus_sessions' && row.completion_id !== null &&
                !origins.get('completion')?.has(String(row.completion_id))) {
              throw new BackupError('backup.invalidReferences', 'Conflito na conclusão da sessão de foco.')
            }
            const target =
              spec.name === 'task_labels'
                ? { ...row, label_id: labelMap.get(String(row.label_id)) ?? row.label_id }
                : row
            if (
              spec.name === 'task_labels' &&
              !connection.prepare('SELECT 1 FROM labels WHERE id = ?').get(target.label_id)
            ) {
              summary.skipped += 1
              continue
            }
            const inserted = writer.write(spec.name, target)
            if (inserted && spec.name === 'comments') insertedComments.add(String(row.id))
            if (inserted && spec.name === 'task_completions') origins.get('completion')?.add(String(row.id))
            count(spec, inserted)
          }
          continue
        }

        if (spec.merge === 'origins') {
          // Never assign an external identity to a pre-existing local row.
          for (const row of rows) {
            if (origins.get(String(row.entity))?.has(String(row.local_id))) writer.write(spec.name, row)
          }
          continue
        }

        // An edit may have reserved an id that isn't in attachments now.
        if (!rows.length) continue
        const reserved = reservedAttachmentIds(connection)
        const existing = connection.prepare('SELECT 1 FROM attachments WHERE id = ?')
        for (const row of rows) {
          const id = String(row.id)
          const commentId = String(row.comment_id)
          const comment = connection
            .prepare('SELECT deleted_at FROM comments WHERE id = ?')
            .get(commentId) as { deleted_at: string | null } | undefined
          if (!insertedComments.has(commentId) || !comment || comment.deleted_at) {
            summary.skipped += 1
            continue
          }
          const file = attachmentFile(payload, row)
          if (!file) {
            warnings.missingAttachments++
            summary.skipped += 1
            continue
          }
          const path = storedAttachmentPath(files.attachmentsDirectory, file.fileName)
          const localId = reserved.has(id) || existing.get(id) ? randomUUID() : id
          const inserted = writer.write('attachments', { ...row, id: localId, file_path: path })
          count(spec, inserted)
          if (!inserted) continue
          files.writeFile(path, file.bytes)
          copiedPaths.set(path, localId)
        }
      }

      runBackfillsSince(connection, payload.schemaVersion)
      assertNoCycles(connection)
      sanitizeTaskContainers([...insertedTasks], connection)
      assertForeignKeys(connection)
    })
    run()
  } catch (error) {
    cleanupFailedImport(connection, files, copiedPaths)
    throw error
  } finally {
    connection.pragma('foreign_keys = ON')
  }

  return { summary, warnings }
}
