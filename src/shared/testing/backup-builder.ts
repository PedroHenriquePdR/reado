/**
 * Test-only builder of ReaDo backup files (plan E37g). The E2E fixtures
 * (merge, legacy P1, invalid recurrence, performance) and the database tests
 * build their backups here instead of writing raw rows by hand.
 *
 * - `build()` writes format 2 with `schemaVersion` = BUILDER_SCHEMA_VERSION
 *   and every column of that schema;
 * - `build({ format: 1 })` writes a legacy backup (before v0.4.0): no
 *   `schemaVersion` (the importer reads it as schema 7), only the columns
 *   that existed at schema 7.
 *
 * The test "backup builder" (src/main/db/backup-builder.db.test.ts) checks
 * these column lists against the real schema at both versions, so a new
 * migration that forgets this file fails there.
 *
 * No Node or Electron imports: the Playwright suite imports it directly.
 */

export const BUILDER_SCHEMA_VERSION = 26
export const BUILDER_LEGACY_SCHEMA_VERSION = 7
export const BUILDER_BASE_DATE = '2026-01-01T00:00:00.000Z'

export type BackupRow = Record<string, unknown>
export type BackupTable =
  | 'projects'
  | 'sections'
  | 'labels'
  | 'filters'
  | 'templates'
  | 'tasks'
  | 'task_labels'
  | 'comments'
  | 'attachments'
  | 'reminders'
  | 'task_completions'
  | 'focus_sessions'
  | 'settings'
  | 'external_refs'

/** Export order of the app (backup-core TABLES, without change_log). */
export const BUILDER_TABLES: readonly BackupTable[] = [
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
  'task_completions',
  'focus_sessions',
  'settings',
  'external_refs'
]

/** Default row of every table at BUILDER_SCHEMA_VERSION (`at` = timestamps). */
const DEFAULTS: Record<BackupTable, (at: string) => BackupRow> = {
  projects: (at) => ({
    id: '',
    name: '',
    color: 'charcoal',
    parent_id: null,
    child_order: 1,
    is_favorite: 0,
    view_style: 'list',
    description: '',
    created_at: at,
    updated_at: at,
    deleted_at: null,
    archived_at: null
  }),
  sections: (at) => ({
    id: '',
    project_id: '',
    name: '',
    section_order: 1,
    created_at: at,
    updated_at: at,
    deleted_at: null,
    archived_at: null
  }),
  labels: (at) => ({
    id: '',
    name: '',
    color: 'charcoal',
    is_favorite: 0,
    label_order: 1,
    created_at: at,
    updated_at: at,
    deleted_at: null
  }),
  filters: (at) => ({
    id: '',
    name: '',
    query: '',
    description: '',
    color: 'charcoal',
    filter_order: 1,
    is_favorite: 0,
    created_at: at,
    updated_at: at,
    deleted_at: null
  }),
  templates: (at) => ({
    id: '',
    name: '',
    description: '',
    color: 'charcoal',
    data: '{}',
    created_at: at,
    updated_at: at
  }),
  tasks: (at) => ({
    id: '',
    content: '',
    description: '',
    project_id: null,
    section_id: null,
    parent_id: null,
    priority: 4,
    due_date: null,
    due_datetime: null,
    due_local_time: null,
    due_timezone: null,
    due_string: null,
    is_recurring: 0,
    recurrence: null,
    child_order: 1,
    is_completed: 0,
    subtasks_collapsed: 0,
    completed_at: null,
    created_at: at,
    updated_at: at,
    deleted_at: null,
    archived_at: null,
    recurrence_mode: 'due',
    day_order: null,
    deadline: null,
    duration_amount: null,
    duration_unit: null
  }),
  task_labels: () => ({ task_id: '', label_id: '' }),
  comments: (at) => ({
    id: '',
    task_id: '',
    project_id: null,
    content: '',
    posted_at: at,
    updated_at: at,
    deleted_at: null,
    search_text: ''
  }),
  attachments: (at) => ({
    id: '',
    comment_id: '',
    file_name: '',
    file_path: '',
    mime_type: 'application/octet-stream',
    size: 0,
    created_at: at
  }),
  reminders: (at) => ({
    id: '',
    task_id: '',
    remind_at: at,
    created_at: at,
    fired_at: null,
    relative_minutes: null,
    source: 'manual',
    deleted_at: null
  }),
  task_completions: (at) => ({
    id: '',
    task_id: '',
    project_id: null,
    content: '',
    priority: 4,
    due_date: null,
    is_recurring: 0,
    completed_at: at,
    completed_day: at.slice(0, 10)
  }),
  focus_sessions: (at) => ({
    id: '', task_id: '', occurrence: '', completion_id: null, due_date: null, due_datetime: null,
    estimate_amount: null, estimate_unit: null, started_at: at, started_day: at.slice(0, 10),
    measured_at: at, elapsed_ms: 0, elapsed_by_day: '[]', state: 'finished', ended_at: at, revision: 1
  }),
  settings: () => ({ key: '', value: '' }),
  external_refs: (at) => ({ source: 'todoist', entity: '', external_id: '', local_id: '', created_at: at })
}

/** What schema 7 did not have yet (legacy backups leave it out). */
const NEWER_THAN_LEGACY: Partial<Record<BackupTable, readonly string[] | 'table'>> = {
  tasks: ['recurrence_mode', 'day_order', 'deadline', 'duration_amount', 'duration_unit', 'due_local_time', 'subtasks_collapsed'],
  reminders: ['relative_minutes', 'source', 'deleted_at'],
  comments: ['search_text', 'project_id'],
  sections: ['archived_at'],
  projects: ['description'],
  filters: ['description'],
  task_completions: 'table',
  focus_sessions: 'table',
  external_refs: 'table'
}

/** Column names of `table` in the backup this builder writes. */
export function builderColumns(table: BackupTable, format: 1 | 2 = 2): string[] {
  const columns = Object.keys(DEFAULTS[table](BUILDER_BASE_DATE))
  if (format === 2) return columns
  const newer = NEWER_THAN_LEGACY[table]
  if (newer === 'table') return []
  return newer ? columns.filter((column) => !newer.includes(column)) : columns
}

export interface BuiltBackup {
  formatVersion: 1 | 2
  schemaVersion?: number
  appVersion: string
  exportedAt: string
  tables: Record<BackupTable, BackupRow[]>
  files: Record<string, { fileName: string; mimeType: string; dataBase64: string }>
}

export interface BuildOptions {
  /** 2 (default) or 1 for a backup made before v0.4.0. */
  format?: 1 | 2
  /** Default: '0.4.0' for format 2, '0.3.0' for format 1. */
  appVersion?: string
  exportedAt?: string
}

export class BackupBuilder {
  private readonly tables = new Map<BackupTable, BackupRow[]>()
  private readonly files: BuiltBackup['files'] = Object.create(null)
  private readonly at: string

  /** `at` fills every created/updated timestamp left out. */
  constructor(at: string = BUILDER_BASE_DATE) {
    this.at = at
  }

  /** Adds a row; columns not given take the app's defaults. Unknown columns throw. */
  row(table: BackupTable, values: BackupRow): this {
    const base = DEFAULTS[table](this.at)
    for (const key of Object.keys(values)) {
      if (!(key in base)) throw new Error(`BackupBuilder: coluna desconhecida ${table}.${key}`)
    }
    const rows = this.tables.get(table) ?? []
    rows.push({ ...base, ...values })
    this.tables.set(table, rows)
    return this
  }

  project(id: string, name: string, extra: BackupRow = {}): this {
    return this.row('projects', { id, name, child_order: this.count('projects') + 1, ...extra })
  }

  section(id: string, projectId: string, name: string, extra: BackupRow = {}): this {
    return this.row('sections', { id, project_id: projectId, name, section_order: this.count('sections') + 1, ...extra })
  }

  label(id: string, name: string, extra: BackupRow = {}): this {
    return this.row('labels', { id, name, label_order: this.count('labels') + 1, ...extra })
  }

  filter(id: string, name: string, query: string, extra: BackupRow = {}): this {
    return this.row('filters', { id, name, query, filter_order: this.count('filters') + 1, ...extra })
  }

  template(id: string, name: string, data: unknown, extra: BackupRow = {}): this {
    return this.row('templates', { id, name, data: JSON.stringify(data), ...extra })
  }

  task(id: string, content: string, extra: BackupRow = {}): this {
    return this.row('tasks', { id, content, child_order: this.count('tasks') + 1, ...extra })
  }

  taskLabel(taskId: string, labelId: string): this {
    return this.row('task_labels', { task_id: taskId, label_id: labelId })
  }

  comment(id: string, taskId: string, content: string, extra: BackupRow = {}): this {
    return this.row('comments', { id, task_id: taskId, content, ...extra })
  }

  /** Attachment row plus its file (base64), as the app exports them. */
  attachment(id: string, commentId: string, fileName: string, text: string, mimeType = 'text/plain'): this {
    const dataBase64 = toBase64(text)
    this.files[id] = { fileName, mimeType, dataBase64 }
    return this.row('attachments', {
      id,
      comment_id: commentId,
      file_name: fileName,
      file_path: '',
      mime_type: mimeType,
      size: new TextEncoder().encode(text).length
    })
  }

  reminder(id: string, taskId: string, remindAt: string, extra: BackupRow = {}): this {
    return this.row('reminders', { id, task_id: taskId, remind_at: remindAt, ...extra })
  }

  completion(id: string, taskId: string, content: string, completedAt: string, completedDay: string, extra: BackupRow = {}): this {
    return this.row('task_completions', {
      id,
      task_id: taskId,
      content,
      completed_at: completedAt,
      completed_day: completedDay,
      ...extra
    })
  }

  focus(id: string, taskId: string, extra: BackupRow = {}): this {
    return this.row('focus_sessions', { id, task_id: taskId, ...extra })
  }

  setting(key: string, value: unknown): this {
    return this.row('settings', { key, value: JSON.stringify(value) })
  }

  count(table: BackupTable): number {
    return this.tables.get(table)?.length ?? 0
  }

  build(options: BuildOptions = {}): BuiltBackup {
    const format = options.format ?? 2
    const tables = {} as Record<BackupTable, BackupRow[]>
    for (const table of BUILDER_TABLES) {
      const columns = builderColumns(table, format)
      if (columns.length === 0) continue
      const rows = this.tables.get(table) ?? []
      if (format === 2) {
        tables[table] = rows
        continue
      }
      for (const row of rows) {
        for (const key of Object.keys(row)) {
          if (!columns.includes(key) && row[key] !== DEFAULTS[table](this.at)[key]) {
            throw new Error(`BackupBuilder: ${table}.${key} não existia no formato 1`)
          }
        }
      }
      tables[table] = rows.map((row) => Object.fromEntries(columns.map((column) => [column, row[column]])))
    }
    if (format === 1 && this.count('focus_sessions') > 0) {
      throw new Error('BackupBuilder: focus_sessions não existia no formato 1')
    }
    if (format === 1 && this.count('task_completions') > 0) {
      throw new Error('BackupBuilder: task_completions não existia no formato 1')
    }
    return {
      formatVersion: format,
      ...(format === 2 ? { schemaVersion: BUILDER_SCHEMA_VERSION } : {}),
      appVersion: options.appVersion ?? (format === 2 ? '0.4.0' : '0.3.0'),
      exportedAt: options.exportedAt ?? this.at,
      tables,
      files: { ...this.files }
    }
  }

  toJSON(options: BuildOptions = {}): string {
    return JSON.stringify(this.build(options))
  }
}

function toBase64(text: string): string {
  let binary = ''
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte)
  return btoa(binary)
}
