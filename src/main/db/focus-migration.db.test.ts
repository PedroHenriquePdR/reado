import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { applyMigrations } from './database'

const version = (db: Database.Database) => db.pragma('user_version', { simple: true })
const contents = (db: Database.Database) => db.prepare('SELECT id, content FROM tasks').all()
const marker = { id: 'anterior', content: 'Conferir a cópia' }

function prepare(db: Database.Database): void {
  applyMigrations(db, ':memory:', 25)
  db.prepare("INSERT INTO tasks (id, content, created_at, updated_at) VALUES (?, ?, 'a', 'a')")
    .run(marker.id, marker.content)
}

describe('E162, migração de foco', () => {
  it('preserva o perfil 25 e a cópia anterior, inclusive ao abrir outra vez', () => {
    const dir = mkdtempSync(join(tmpdir(), 'reado-foco-'))
    const file = join(dir, 'reado.db')
    const db = new Database(file)
    try {
      prepare(db)
      applyMigrations(db, file)
      expect(version(db)).toBe(26)
      expect(contents(db)).toEqual([marker])
      expect(db.prepare('SELECT * FROM focus_sessions').all()).toEqual([])
      expect(db.pragma('foreign_key_check')).toEqual([])
      applyMigrations(db, file)
      const folder = join(dir, 'pre-migration')
      const copies = readdirSync(folder)
      expect(copies).toEqual([expect.stringMatching(/^reado-v25-/)])
      const old = new Database(join(folder, copies[0]), { readonly: true })
      try {
        expect(version(old)).toBe(25)
        expect(contents(old)).toEqual([marker])
        expect(old.pragma('integrity_check', { simple: true })).toBe('ok')
        expect(old.pragma('table_info(focus_sessions)')).toEqual([])
      } finally {
        old.close()
      }
    } finally {
      db.close()
      rmSync(dir, { recursive: true, force: true })
    }
  }, 30_000)

  it('desfaz inclusive o DDL se o índice único não puder ser criado', () => {
    const db = new Database(':memory:')
    try {
      prepare(db)
      db.exec('CREATE INDEX focus_one_open ON tasks(id)')
      expect(() => applyMigrations(db, ':memory:')).toThrow(/focus_one_open/)
      expect(version(db)).toBe(25)
      expect(db.pragma('table_info(focus_sessions)')).toEqual([])
      expect(contents(db)).toEqual([marker])
      db.exec('DROP INDEX focus_one_open')
      applyMigrations(db, ':memory:')
      expect(version(db)).toBe(26)
    } finally {
      db.close()
    }
  }, 30_000)
})
