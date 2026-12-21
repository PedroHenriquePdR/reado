import { mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import Database from 'better-sqlite3'
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { actionFromLegacyLabel, UNDOABLE_ENTITY_TYPES } from '@shared/history-actions'
import {
  backfillCompletionsFromJournal,
  backfillCompletionsFromTasks
} from './completions-backfill'
import { backfillRetainedAttachments } from './attachment-retention'
import { backfillProjectLayouts } from './project-layouts'
import { storedClock, type FloatingDue } from '@shared/floating-time'
import { normalizeText } from '@shared/text'
import * as schema from './schema'

export type AppDatabase = BetterSQLite3Database<typeof schema>

let sqlite: Database.Database | null = null
let db: AppDatabase | null = null
let initialized = false

/**
 * Schema migrations, append-only: migration N (1-based) brings the database
 * to `user_version = N`. Never edit or reorder a published migration, and
 * keep them additive (ADD COLUMN with NULL/DEFAULT, CREATE TABLE/INDEX) so a
 * previous app version can still open a newer database file.
 */
const migrations: Array<(connection: Database.Database) => void> = [
  (connection) => {
    connection.exec(`
      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        color TEXT NOT NULL DEFAULT 'charcoal',
        parent_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
        child_order REAL NOT NULL DEFAULT 0,
        is_favorite INTEGER NOT NULL DEFAULT 0,
        view_style TEXT NOT NULL DEFAULT 'list',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE IF NOT EXISTS sections (
        id TEXT PRIMARY KEY NOT NULL,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        section_order REAL NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );
      CREATE INDEX IF NOT EXISTS sections_project_idx ON sections(project_id);

      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY NOT NULL,
        content TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
        section_id TEXT REFERENCES sections(id) ON DELETE SET NULL,
        parent_id TEXT REFERENCES tasks(id) ON DELETE CASCADE,
        priority INTEGER NOT NULL DEFAULT 1,
        due_date TEXT,
        due_datetime TEXT,
        due_timezone TEXT,
        due_string TEXT,
        is_recurring INTEGER NOT NULL DEFAULT 0,
        recurrence TEXT,
        child_order REAL NOT NULL DEFAULT 0,
        is_completed INTEGER NOT NULL DEFAULT 0,
        completed_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );
      CREATE INDEX IF NOT EXISTS tasks_project_idx ON tasks(project_id);
      CREATE INDEX IF NOT EXISTS tasks_section_idx ON tasks(section_id);
      CREATE INDEX IF NOT EXISTS tasks_parent_idx ON tasks(parent_id);
      CREATE INDEX IF NOT EXISTS tasks_due_idx ON tasks(due_date);
      CREATE INDEX IF NOT EXISTS tasks_completed_idx ON tasks(is_completed);

      CREATE TABLE IF NOT EXISTS labels (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL UNIQUE,
        color TEXT NOT NULL DEFAULT 'charcoal',
        is_favorite INTEGER NOT NULL DEFAULT 0,
        label_order REAL NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );
      CREATE UNIQUE INDEX IF NOT EXISTS labels_name_nocase_idx ON labels(name COLLATE NOCASE);

      CREATE TABLE IF NOT EXISTS task_labels (
        task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
        label_id TEXT NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
        PRIMARY KEY (task_id, label_id)
      );

      CREATE TABLE IF NOT EXISTS filters (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        query TEXT NOT NULL,
        color TEXT NOT NULL DEFAULT 'charcoal',
        filter_order REAL NOT NULL DEFAULT 0,
        is_favorite INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS change_log (
        id TEXT PRIMARY KEY NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        operation TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      INSERT OR IGNORE INTO settings (key, value) VALUES ('theme', '"system"');
      INSERT OR IGNORE INTO settings (key, value) VALUES ('timeFormat', '"24"');
      INSERT OR IGNORE INTO settings (key, value) VALUES ('startOfWeek', '"monday"');
    `)
  },
  (connection) => {
    connection.exec(`
      CREATE TABLE IF NOT EXISTS comments (
        id TEXT PRIMARY KEY NOT NULL,
        task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
        content TEXT NOT NULL,
        posted_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );
      CREATE INDEX IF NOT EXISTS comments_task_idx ON comments(task_id);
    `)
  },
  (connection) => {
    connection.exec(`
      CREATE TABLE IF NOT EXISTS attachments (
        id TEXT PRIMARY KEY NOT NULL,
        comment_id TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
        file_name TEXT NOT NULL,
        file_path TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        size INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS attachments_comment_idx ON attachments(comment_id);
    `)
  },
  (connection) => {
    connection.exec(`
      CREATE TABLE IF NOT EXISTS templates (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        color TEXT NOT NULL DEFAULT 'charcoal',
        data TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `)
  },
  (connection) => {
    connection.exec(`
      CREATE TABLE IF NOT EXISTS reminders (
        id TEXT PRIMARY KEY NOT NULL,
        task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
        remind_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        fired_at TEXT
      );
      CREATE INDEX IF NOT EXISTS reminders_task_idx ON reminders(task_id);
      CREATE INDEX IF NOT EXISTS reminders_due_idx ON reminders(fired_at, remind_at);
    `)
  },
  (connection) => {
    connection.exec(`
      ALTER TABLE change_log ADD COLUMN undone_at TEXT;
    `)
  },
  (connection) => {
    connection.exec(`
      ALTER TABLE projects ADD COLUMN archived_at TEXT;
      ALTER TABLE tasks ADD COLUMN archived_at TEXT;
      CREATE INDEX IF NOT EXISTS tasks_archived_idx ON tasks(archived_at);
      CREATE INDEX IF NOT EXISTS projects_archived_idx ON projects(archived_at);
    `)
  },
  (connection) => {
    // v8 (0.4.0): change_log becomes an indexed undo journal (plan E9).
    // `seq` orders entries, `undoable`/`action` replace LIKE searches and
    // Portuguese labels inside the JSON payload.
    connection.exec(`
      ALTER TABLE change_log ADD COLUMN undoable INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE change_log ADD COLUMN action TEXT NOT NULL DEFAULT 'legacy';
      ALTER TABLE change_log ADD COLUMN action_args TEXT;
      ALTER TABLE change_log ADD COLUMN seq INTEGER;
    `)
    const rows = connection
      .prepare(
        'SELECT rowid AS rid, entity_type AS entityType, payload FROM change_log ORDER BY created_at, rowid'
      )
      .all() as Array<{ rid: number; entityType: string; payload: string }>
    const update = connection.prepare(
      'UPDATE change_log SET seq = ?, undoable = ?, action = ? WHERE rowid = ?'
    )
    rows.forEach((row, index) => {
      let undoable = false
      let action: string = 'legacy'
      try {
        const parsed = JSON.parse(row.payload) as { undoable?: unknown; label?: unknown }
        undoable = parsed.undoable === true && UNDOABLE_ENTITY_TYPES.has(row.entityType)
        action = actionFromLegacyLabel(parsed.label)
      } catch {
        // Unreadable payload: keep it as a non-undoable legacy entry.
      }
      update.run(index + 1, undoable ? 1 : 0, action, row.rid)
    })
    connection.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS change_log_seq_idx ON change_log(seq);
      CREATE INDEX IF NOT EXISTS change_log_undo_idx ON change_log(undoable, undone_at, seq);
      CREATE INDEX IF NOT EXISTS change_log_redo_idx ON change_log(seq)
        WHERE undone_at IS NOT NULL AND undone_at <> 'discarded';
    `)
  },
  (connection) => {
    // v9 (0.4.0): recurrence "a partir da conclusão" (plan E8c).
    connection.exec(`
      ALTER TABLE tasks ADD COLUMN recurrence_mode TEXT NOT NULL DEFAULT 'due';
    `)
  },
  (connection) => {
    // v10 (0.4.0): completions log for productivity (plan E7). No foreign
    // keys on purpose: archiving or deleting a task keeps its history.
    connection.exec(`
      CREATE TABLE IF NOT EXISTS task_completions (
        id TEXT PRIMARY KEY NOT NULL,
        task_id TEXT NOT NULL,
        project_id TEXT,
        content TEXT NOT NULL,
        priority INTEGER NOT NULL DEFAULT 4,
        due_date TEXT,
        is_recurring INTEGER NOT NULL DEFAULT 0,
        completed_at TEXT NOT NULL,
        completed_day TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS task_completions_day_idx ON task_completions(completed_day);
      CREATE INDEX IF NOT EXISTS task_completions_task_idx ON task_completions(task_id, completed_at);
    `)
    // Only here: later advances record their own rows (see the module).
    backfillCompletionsFromJournal(connection)
  },
  () => {
    // v11 (0.4.0): no schema change. Its backfill marks when this data got
    // the "new tasks are P4" fix, for the P1 review assistant (plan E29.3).
  },
  (connection) => {
    // v12 (0.5.0): order of a task inside its day, in Hoje and in each day
    // of Em breve (plan E17b). NULL until the task is placed in its day;
    // a new date clears it.
    connection.exec(`
      ALTER TABLE tasks ADD COLUMN day_order REAL;
    `)
  },
  (connection) => {
    // v13 (0.6.0): reminders "N min before the task" (plan E21a), created
    // by hand or by the automatic reminder setting (E21b), and a soft
    // delete for the undo of a removed reminder (E24).
    connection.exec(`
      ALTER TABLE reminders ADD COLUMN relative_minutes INTEGER;
      ALTER TABLE reminders ADD COLUMN source TEXT NOT NULL DEFAULT 'manual';
      ALTER TABLE reminders ADD COLUMN deleted_at TEXT;
    `)
  },
  (connection) => {
    // v14 (0.6.0): comment text without accents or case, for the global
    // search (plan E19c). Filled by the backfill below and on every write.
    connection.exec(`
      ALTER TABLE comments ADD COLUMN search_text TEXT NOT NULL DEFAULT '';
    `)
  },
  (connection) => {
    // v15 (0.7.0): the task's deadline, a day (AAAA-MM-DD) independent of
    // its due date (plan E42a). The index serves filters and sorting.
    connection.exec(`
      ALTER TABLE tasks ADD COLUMN deadline TEXT;
      CREATE INDEX IF NOT EXISTS idx_tasks_deadline ON tasks(deadline) WHERE deadline IS NOT NULL;
    `)
  },
  (connection) => {
    // v16 (0.7.0): the task's duration (plan E43a): an amount and a unit,
    // minutes from the app, days only from an import. Null: no duration.
    connection.exec(`
      ALTER TABLE tasks ADD COLUMN duration_amount INTEGER;
      ALTER TABLE tasks ADD COLUMN duration_unit TEXT;
    `)
  },
  (connection) => {
    // v17 (0.8.0): archived sections (plan E25a). Their active tasks are
    // archived with the same timestamp, so restoring brings back just those.
    connection.exec('ALTER TABLE sections ADD COLUMN archived_at TEXT;')
  },
  (connection) => {
    // v18 (0.8.0): activity (plan E25e), derived from each change and kept
    // apart from the undo history, which is pruned; up to 100,000 rows.
    connection.exec(`
      CREATE TABLE IF NOT EXISTS activity_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_date TEXT NOT NULL,
        object_type TEXT NOT NULL,
        object_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        title TEXT NOT NULL DEFAULT '',
        project_id TEXT,
        task_id TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_activity_date ON activity_log(event_date);
      CREATE INDEX IF NOT EXISTS idx_activity_project ON activity_log(project_id, id);
      CREATE INDEX IF NOT EXISTS idx_activity_task ON activity_log(task_id, id);
    `)
  },
  (connection) => {
    // v19 (0.8.0): what an import came from (plan E35b), so importing the
    // same Todoist export again reuses what is still here.
    connection.exec(`
      CREATE TABLE IF NOT EXISTS external_refs (
        source TEXT NOT NULL,
        entity TEXT NOT NULL,
        external_id TEXT NOT NULL,
        local_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (source, entity, external_id)
      );
    `)
  },
  (connection) => {
    // v20 (0.11.0): a project's description, as the original's "Adicionar
    // uma descrição" under the title (plan E55).
    connection.exec("ALTER TABLE projects ADD COLUMN description TEXT NOT NULL DEFAULT '';")
  },
  (connection) => {
    // v21 (0.15.0): project comments (plan E71). A comment belongs to a task
    // or to a project; with neither, to the Inbox. SQLite cannot drop NOT
    // NULL, so the table is rebuilt (foreign keys off for this step only,
    // see FOREIGN_KEYS_OFF): the attachments keep pointing at it by name.
    connection.exec(`
      CREATE TABLE comments_v21 (
        id TEXT PRIMARY KEY NOT NULL,
        task_id TEXT REFERENCES tasks(id) ON DELETE CASCADE,
        project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
        content TEXT NOT NULL,
        posted_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        search_text TEXT NOT NULL DEFAULT ''
      );
      INSERT INTO comments_v21 (id, task_id, project_id, content, posted_at, updated_at, deleted_at, search_text)
        SELECT id, task_id, NULL, content, posted_at, updated_at, deleted_at, search_text FROM comments;
      DROP TABLE comments;
      ALTER TABLE comments_v21 RENAME TO comments;
      CREATE INDEX IF NOT EXISTS comments_task_idx ON comments(task_id);
      CREATE INDEX IF NOT EXISTS comments_project_idx ON comments(project_id);
    `)
  },
  (connection) => {
    // v22 (0.17.0): a filter's description, as the original's "Adicionar
    // uma descrição" under the filter's title (plan E77).
    connection.exec("ALTER TABLE filters ADD COLUMN description TEXT NOT NULL DEFAULT '';")
  },
  (connection) => {
    // v23 (0.27.0): keep the original instant and the wall time (E112).
    // RowWriter does this per incoming task on restore/merge, so an old
    // backup can never backfill an unrelated task already on this machine.
    connection.exec('ALTER TABLE tasks ADD COLUMN due_local_time TEXT')
    const rows = connection.prepare(
      `SELECT id, due_date AS dueDate, due_datetime AS dueDatetime, due_timezone AS dueTimezone
       FROM tasks WHERE due_datetime IS NOT NULL`
    ).all() as Array<FloatingDue & { id: string; dueTimezone: string | null }>
    const set = connection.prepare('UPDATE tasks SET due_local_time = ? WHERE id = ?')
    for (const row of rows) set.run(storedClock(row), row.id)
  },
  (connection) => {
    // v24 (0.29.0): carry the collapsed tree with each task. The first
    // renderer transfers the old localStorage value, if present.
    connection.exec('ALTER TABLE tasks ADD COLUMN subtasks_collapsed INTEGER NOT NULL DEFAULT 0')
    backfillProjectLayouts(connection)
    // Reimporting a deleted record must not forget the
    // previous mapping. Undo may make that earlier row live again.
    connection.exec(`
      CREATE TABLE external_refs_v24 (
        source TEXT NOT NULL,
        entity TEXT NOT NULL,
        external_id TEXT NOT NULL,
        local_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (source, entity, external_id, local_id)
      );
      INSERT INTO external_refs_v24 (source, entity, external_id, local_id, created_at)
        SELECT source, entity, external_id, local_id, created_at FROM external_refs;
      DROP TABLE external_refs;
      ALTER TABLE external_refs_v24 RENAME TO external_refs;
    `)
  },
  (connection) => {
    // v25 (0.29.0): local paths retained for undo (E117).
    connection.exec(`
      CREATE TABLE attachment_retention (
        file_path TEXT PRIMARY KEY NOT NULL,
        attachment_id TEXT NOT NULL,
        removed_at TEXT NOT NULL
      );
    `)
    backfillRetainedAttachments(connection)
  },
  (connection) => {
    // v26 (0.50.0). The open slot belongs to the profile, even on pause.
    // occurrence is the previous completion's id (empty on the first one).
    // It survives undo, unlike the link to the actual completion.
    connection.exec(`
      CREATE TABLE focus_sessions (
        id TEXT PRIMARY KEY NOT NULL,
        task_id TEXT NOT NULL REFERENCES tasks(id),
        occurrence TEXT NOT NULL,
        completion_id TEXT REFERENCES task_completions(id) ON DELETE SET NULL,
        due_date TEXT,
        due_datetime TEXT,
        estimate_amount INTEGER,
        estimate_unit TEXT,
        started_at TEXT NOT NULL,
        started_day TEXT NOT NULL,
        measured_at TEXT NOT NULL,
        elapsed_ms INTEGER NOT NULL CHECK (elapsed_ms >= 0),
        elapsed_by_day TEXT NOT NULL,
        state TEXT NOT NULL CHECK (state IN ('running', 'paused', 'finished')),
        ended_at TEXT,
        revision INTEGER NOT NULL CHECK (revision > 0),
        CHECK ((ended_at IS NOT NULL) = (state = 'finished')),
        CHECK (completion_id IS NULL OR state = 'finished'),
        CHECK ((estimate_amount IS NULL AND estimate_unit IS NULL) OR
          (estimate_amount IS NOT NULL AND estimate_unit IS NOT NULL AND (
            (estimate_unit = 'minute' AND estimate_amount BETWEEN 1 AND 1439) OR
            (estimate_unit = 'day' AND estimate_amount BETWEEN 1 AND 365))))
      );
      CREATE UNIQUE INDEX focus_one_open ON focus_sessions((1)) WHERE ended_at IS NULL;
      CREATE INDEX focus_task_idx ON focus_sessions(task_id, occurrence);
      CREATE INDEX focus_completion_idx ON focus_sessions(completion_id);
    `)
  }
]

/**
 * Migrations that rebuild a table run with foreign keys off (SQLite's
 * documented way): DROP TABLE would otherwise cascade to the rows that point
 * at it. foreign_key_check runs before they are on again.
 */
const FOREIGN_KEYS_OFF = new Set([21])

/** Schema version this app writes (and the newest it can open). */
export const LATEST_SCHEMA_VERSION = migrations.length

/**
 * Data backfills for migrations whose new column/table derives from data
 * that already exists (e.g. a completions log built from completed tasks).
 * Keyed by migration version. They run right after the migration and again
 * after importing a backup written with an older schema, so they must be
 * idempotent.
 */
const backfills: Partial<Record<number, (connection: Database.Database) => void>> = {
  10: backfillCompletionsFromTasks,
  11: markPriorityReviewCutoff,
  14: backfillCommentSearchText
}

/** Fills comments.search_text where it is empty (v14; also old backups on import). */
function backfillCommentSearchText(connection: Database.Database): void {
  const rows = connection
    .prepare("SELECT id, content FROM comments WHERE search_text = '' AND content <> ''")
    .all() as Array<{ id: string; content: string }>
  const update = connection.prepare('UPDATE comments SET search_text = ? WHERE id = ?')
  for (const row of rows) update.run(normalizeText(row.content), row.id)
}

/**
 * Setting with the instant this data reached v11. Before it, a task created
 * without a priority was stored as P1 (fixed in 0.3.1); after it, a P1 task
 * was always chosen by the user, so the P1 review only lists older tasks.
 * Kept when it exists: importing a newer backup brings its own, and merging
 * an older one must not move the local mark.
 */
export const PRIORITY_REVIEW_CUTOFF_KEY = 'priorityReviewCutoff'

function markPriorityReviewCutoff(connection: Database.Database): void {
  connection
    .prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)')
    .run(PRIORITY_REVIEW_CUTOFF_KEY, JSON.stringify(new Date().toISOString()))
}

/** Re-runs the backfills of every migration newer than `fromVersion`. */
export function runBackfillsSince(connection: Database.Database, fromVersion: number): void {
  for (let version = fromVersion + 1; version <= LATEST_SCHEMA_VERSION; version += 1) {
    backfills[version]?.(connection)
  }
}

/** The database file was written by a newer app (schema we do not know). */
export class NewerSchemaError extends Error {
  readonly code = 'db.newerSchema'

  constructor(
    readonly found: number,
    readonly supported: number
  ) {
    super(
      `Este banco de dados foi criado por uma versão mais nova do ReaDo (esquema ${found}; esta versão entende até ${supported}).`
    )
    this.name = 'NewerSchemaError'
  }
}

const PRE_MIGRATION_COPIES = 3

/**
 * Copies the database before an upgrade migrates it, into
 * `<data>/pre-migration/`, keeping the newest copies. Best effort: a failed
 * copy is logged and the migration still runs.
 */
function snapshotBeforeMigration(
  connection: Database.Database,
  filePath: string,
  fromVersion: number
): void {
  try {
    const folder = join(dirname(filePath), 'pre-migration')
    mkdirSync(folder, { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    const saved = `reado-v${fromVersion}-${stamp}.db`
    connection.prepare('VACUUM INTO ?').run(join(folder, saved))
    const copies = readdirSync(folder)
      .filter((name) => name !== saved && /^reado-v\d+-.+\.db$/.test(name))
      .map((name) => ({ name, mtime: statSync(join(folder, name)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime)
    for (const copy of copies.slice(PRE_MIGRATION_COPIES - 1)) {
      unlinkSync(join(folder, copy.name))
    }
  } catch (error) {
    console.warn('[db] could not copy the database before migrating:', error)
  }
}

function supportedSchema(connection: Database.Database): number {
  const current = connection.pragma('user_version', { simple: true }) as number
  if (current > LATEST_SCHEMA_VERSION) {
    throw new NewerSchemaError(current, LATEST_SCHEMA_VERSION)
  }
  return current
}

/**
 * Brings `connection` to `target` (default: latest). Exported for tests that
 * need a database at an older schema.
 */
export function applyMigrations(
  connection: Database.Database,
  filePath: string,
  target = LATEST_SCHEMA_VERSION
): void {
  const current = supportedSchema(connection)
  if (current > 0 && current < target && filePath !== ':memory:') {
    snapshotBeforeMigration(connection, filePath, current)
  }
  for (let index = current; index < target; index += 1) {
    const version = index + 1
    const keysOff = FOREIGN_KEYS_OFF.has(version)
    const keysWereOn = keysOff && (connection.pragma('foreign_keys', { simple: true }) as number) === 1
    if (keysWereOn) connection.pragma('foreign_keys = OFF')
    try {
      const run = connection.transaction(() => {
        migrations[index](connection)
        backfills[version]?.(connection)
        if (keysOff) {
          // Only the rebuilt table and the one that points at it.
          const broken = [
            ...connection.prepare('PRAGMA foreign_key_check(comments)').all(),
            ...connection.prepare('PRAGMA foreign_key_check(attachments)').all()
          ]
          if (broken.length > 0) throw new Error(`Migração ${version}: chaves estrangeiras quebradas`)
        }
        connection.pragma(`user_version = ${version}`)
      })
      run()
    } finally {
      if (keysWereOn) connection.pragma('foreign_keys = ON')
    }
  }
}

export function initDatabase(filePath: string): AppDatabase {
  if (db) return db

  const connection = new Database(filePath)
  try {
    // Changing the journal mode writes to the file, even before a migration.
    supportedSchema(connection)
    connection.pragma('journal_mode = WAL')
    connection.pragma('foreign_keys = ON')
    connection.pragma('synchronous = NORMAL')
    applyMigrations(connection, filePath)
  } catch (error) {
    connection.close()
    throw error
  }
  sqlite = connection

  db = drizzle(sqlite, { schema })
  initialized = true
  return db
}

export function isDatabaseInitialized(): boolean {
  return initialized && sqlite !== null && db !== null
}

export function getSqlite(): Database.Database {
  if (!sqlite) throw new Error('Banco de dados não inicializado')
  return sqlite
}

export function getDatabase(): AppDatabase {
  if (!db) throw new Error('Banco de dados não inicializado')
  return db
}

export function closeDatabase(): void {
  initialized = false
  if (sqlite) {
    sqlite.close()
    sqlite = null
    db = null
  }
}
