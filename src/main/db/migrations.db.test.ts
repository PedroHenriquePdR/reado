import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { BackupBuilder, BUILDER_LEGACY_SCHEMA_VERSION } from '../../shared/testing/backup-builder'
import { useTestDatabase } from '../testing/database'
import { applyMigrations, getSqlite, LATEST_SCHEMA_VERSION, PRIORITY_REVIEW_CUTOFF_KEY } from './database'

useTestDatabase()

type Row = Record<string, unknown>

/** A v0.3.0 database (schema 7) with rows in every table it had. */
function legacyDatabase(): { connection: Database.Database; rows: Record<string, Row[]> } {
  const connection = new Database(':memory:')
  applyMigrations(connection, ':memory:', BUILDER_LEGACY_SCHEMA_VERSION)
  const backup = new BackupBuilder('2026-11-01T10:00:00.000Z')
    .project('p', 'Projeto', { color: 'blue', is_favorite: 1 })
    .project('p-child', 'Subprojeto', { parent_id: 'p' })
    .section('s', 'p', 'Seção')
    .label('l', 'casa')
    .filter('f', 'Hoje P1', 'hoje & p1')
    .template('tpl', 'Modelo', { sections: [], tasks: [{ content: 'Passo' }] })
    .task('t', 'Recorrente', {
      project_id: 'p',
      section_id: 's',
      priority: 1,
      due_date: '2026-11-10',
      is_recurring: 1,
      recurrence: 'FREQ=WEEKLY;BYDAY=MO',
      due_string: 'toda segunda'
    })
    .task('sub', 'Subtarefa', { project_id: 'p', section_id: 's', parent_id: 't' })
    .task('done', 'Concluída', { priority: 2, is_completed: 1, completed_at: '2026-11-05T15:00:00.000Z' })
    .task('timed', 'Com hora', { due_date: '2026-11-12', due_datetime: '2026-11-12T13:30:00.000Z' })
    .taskLabel('t', 'l')
    .comment('c', 't', 'Comentário')
    .attachment('a', 'c', 'nota.txt', 'anexo')
    .reminder('r', 't', '2026-11-10T11:00:00.000Z')
    .setting('theme', 'dark')
    .build({ format: 1 })

  const rows: Record<string, Row[]> = backup.tables
  for (const [table, tableRows] of Object.entries(rows)) {
    for (const row of tableRows) {
      const columns = Object.keys(row)
      connection
        .prepare(`INSERT ${table === 'settings' ? 'OR REPLACE ' : ''}INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`)
        .run(...columns.map((column) => row[column] as string | number | null))
    }
  }
  connection
    .prepare(
      `INSERT INTO change_log (id, entity_type, entity_id, operation, payload, created_at, undone_at)
       VALUES ('log', 'task', 't', 'update', ?, '2026-11-06T10:00:00.000Z', NULL)`
    )
    .run(JSON.stringify({ undoable: true, action: 'update', label: 'Editar tarefa', before: [], after: [] }))
  return { connection, rows }
}

function columnsOf(connection: Database.Database, table: string): string[] {
  return (connection.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((column) => column.name).sort()
}

describe('migração de um banco v7 até a última versão (E37k)', () => {
  it('mantém cada linha e coluna antiga, preenche as novas e fica igual a um banco novo', () => {
    const { connection, rows } = legacyDatabase()

    applyMigrations(connection, ':memory:')

    expect(connection.pragma('user_version', { simple: true })).toBe(LATEST_SCHEMA_VERSION)
    expect(connection.pragma('integrity_check', { simple: true })).toBe('ok')
    expect(connection.prepare('PRAGMA foreign_key_check').all()).toEqual([])

    // Every legacy row survives with its legacy values (settings: only the
    // keys written here; a new database has defaults of its own).
    const sortKey = (row: Row): string => String(row.id ?? row.key ?? `${String(row.task_id)}/${String(row.label_id)}`)
    for (const [table, expected] of Object.entries(rows)) {
      if (expected.length === 0) continue
      const columns = Object.keys(expected[0])
      const actual = (connection.prepare(`SELECT ${columns.join(', ')} FROM ${table}`).all() as Row[])
        .filter((row) => table !== 'settings' || expected.some((wanted) => wanted.key === row.key))
        .sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
      const wanted = [...expected].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
      expect({ table, rows: actual }).toEqual({ table, rows: wanted })
    }

    // Columns and tables added after v7 got their defaults and backfills.
    expect(connection.prepare('SELECT id, recurrence_mode, day_order FROM tasks ORDER BY id').all()).toEqual([
      { id: 'done', recurrence_mode: 'due', day_order: null },
      { id: 'sub', recurrence_mode: 'due', day_order: null },
      { id: 't', recurrence_mode: 'due', day_order: null },
      { id: 'timed', recurrence_mode: 'due', day_order: null }
    ])
    expect(connection.prepare('SELECT seq, undoable, action FROM change_log').all()).toEqual([
      { seq: 1, undoable: 1, action: 'task.update' }
    ])
    expect(connection.prepare('SELECT task_id, content, priority, completed_at FROM task_completions').all()).toEqual([
      { task_id: 'done', content: 'Concluída', priority: 2, completed_at: '2026-11-05T15:00:00.000Z' }
    ])
    expect(
      connection.prepare('SELECT COUNT(*) AS n FROM settings WHERE key = ?').get(PRIORITY_REVIEW_CUTOFF_KEY)
    ).toEqual({ n: 1 })

    // Same tables and columns as a database created at the latest version.
    const fresh = getSqlite()
    const names = (db: Database.Database): string[] =>
      (db.prepare("SELECT name FROM sqlite_master WHERE type IN ('table', 'index') AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as Array<{ name: string }>).map(
        (row) => row.name
      )
    // v20 (E55): projects get an empty description.
    const descriptions = connection.prepare('SELECT description FROM projects').all() as Array<{ description: string }>
    expect(descriptions.length).toBeGreaterThan(0)
    expect(descriptions.every((row) => row.description === '')).toBe(true)
    expect(names(connection)).toEqual(names(fresh))
    for (const name of names(fresh)) {
      if (fresh.prepare("SELECT type FROM sqlite_master WHERE name = ?").pluck().get(name) !== 'table') continue
      expect({ name, columns: columnsOf(connection, name) }).toEqual({ name, columns: columnsOf(fresh, name) })
    }
    connection.close()
  })
})
