import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import {
  BackupBuilder,
  BUILDER_LEGACY_SCHEMA_VERSION,
  BUILDER_SCHEMA_VERSION,
  BUILDER_TABLES,
  builderColumns
} from '../../shared/testing/backup-builder'
import { useTestDatabase } from '../testing/database'
import { parseBackup, restoreBackup, TABLES, type FileStore } from './backup-core'
import { applyMigrations, getSqlite, LATEST_SCHEMA_VERSION } from './database'

useTestDatabase()

function columnsOf(connection: Database.Database, table: string): string[] {
  return (connection.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>)
    .map((column) => column.name)
    .sort()
}

function tableNames(connection: Database.Database): string[] {
  return (
    connection
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .all() as Array<{ name: string }>
  ).map((row) => row.name)
}

function memoryFiles(): FileStore & { files: Map<string, Buffer> } {
  const files = new Map<string, Buffer>()
  return {
    files,
    attachmentsDirectory: '/attachments',
    writeFile: (path, data) => files.set(path, data),
    removeFile: (path) => files.delete(path)
  }
}

function count(table: string): number {
  return (getSqlite().prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n
}

describe('backup builder (E37g)', () => {
  it('escreve as tabelas exportadas, na ordem do app, no esquema atual', () => {
    expect(BUILDER_SCHEMA_VERSION).toBe(LATEST_SCHEMA_VERSION)
    expect(BUILDER_TABLES).toEqual(TABLES.filter((spec) => spec.exported).map((spec) => spec.name))
  })

  it('formato 2: as colunas de cada tabela são as do esquema atual', () => {
    for (const table of BUILDER_TABLES) {
      expect({ table, columns: builderColumns(table, 2).sort() }).toEqual({
        table,
        columns: columnsOf(getSqlite(), table)
      })
    }
  })

  it('formato 1: as colunas são as do esquema 7, sem as tabelas que vieram depois', () => {
    const legacy = new Database(':memory:')
    applyMigrations(legacy, ':memory:', BUILDER_LEGACY_SCHEMA_VERSION)
    const existing = tableNames(legacy)
    for (const table of BUILDER_TABLES) {
      const expected = existing.includes(table) ? columnsOf(legacy, table) : []
      expect({ table, columns: builderColumns(table, 1).sort() }).toEqual({ table, columns: expected })
    }
    legacy.close()
  })

  it('o backup do builder restaura todas as tabelas e passa no foreign_key_check', () => {
    const builder = new BackupBuilder()
      .project('p', 'Projeto')
      .section('s', 'p', 'Seção')
      .label('l', 'casa', { color: 'blue' })
      .filter('f', 'Urgentes', 'p1 & hoje')
      .template('tpl', 'Modelo', { sections: [], tasks: [] })
      .task('t', 'Tarefa', { project_id: 'p', section_id: 's', priority: 1, due_date: '2026-12-10' })
      .task('sub', 'Subtarefa', { project_id: 'p', section_id: 's', parent_id: 't' })
      .task('done', 'Concluída', { is_completed: 1, completed_at: '2026-12-02T12:00:00.000Z' })
      .taskLabel('t', 'l')
      .comment('c', 't', 'Comentário')
      .attachment('a', 'c', 'nota.txt', 'anexo')
      .reminder('r', 't', '2026-12-10T12:00:00.000Z')
      .completion('done:1', 'done', 'Concluída', '2026-12-02T12:00:00.000Z', '2026-12-02')
      .focus('foco', 'done', { completion_id: 'done:1' })
      .setting('theme', 'dark')
    const files = memoryFiles()

    const result = restoreBackup(getSqlite(), parseBackup(builder.toJSON()), files)

    expect(result.warnings).toEqual({ sourceOmissions: 0, missingAttachments: 0, ignoredColumns: 0 })
    for (const table of BUILDER_TABLES) {
      if (table === 'settings') continue
      expect({ table, rows: count(table) }).toEqual({ table, rows: builder.count(table) })
    }
    expect(getSqlite().prepare('PRAGMA foreign_key_check').all()).toEqual([])
    expect([...files.files.values()].map((data) => data.toString())).toEqual(['anexo'])
  })

  it('formato 1 é lido como esquema 7 e passa pelos backfills de conclusões', () => {
    const json = new BackupBuilder()
      .task('old-done', 'Concluída antiga', { is_completed: 1, completed_at: '2026-11-20T12:00:00.000Z' })
      .toJSON({ format: 1 })
    const payload = parseBackup(json)
    expect(payload.formatVersion).toBe(1)
    expect(payload.schemaVersion).toBe(BUILDER_LEGACY_SCHEMA_VERSION)
    expect(Object.keys(payload.tables.tasks[0])).not.toContain('day_order')

    restoreBackup(getSqlite(), payload, memoryFiles())

    expect(count('task_completions')).toBe(1)
  })

  it('recusa coluna que não existe e coluna nova num backup do formato 1', () => {
    expect(() => new BackupBuilder().task('x', 'X', { prioridade: 1 })).toThrow(/coluna desconhecida tasks\.prioridade/)
    expect(() => new BackupBuilder().task('x', 'X', { day_order: 3 }).build({ format: 1 })).toThrow(
      /tasks\.day_order não existia no formato 1/
    )
    expect(() =>
      new BackupBuilder().completion('c', 't', 'X', '2026-12-02T12:00:00.000Z', '2026-12-02').build({ format: 1 })
    ).toThrow(/task_completions não existia/)
    expect(() => new BackupBuilder().focus('x', 't').build({ format: 1 })).toThrow(/focus_sessions não existia/)
  })
})
