import Database from 'better-sqlite3'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { inspectBackup } from './backup-preview'
import { createTask } from './tasks'
import { updateComment } from './comments'
import type { BackupInspection, RecoveryArea } from '@shared/backup'
import { BackupBuilder, BUILDER_BASE_DATE } from '@shared/testing/backup-builder'
import { useTestDatabase } from '../testing/database'
import { BackupError, mergeBackup, parseBackup, restoreBackup, TABLES, type FileStore } from './backup-core'
import { closeDatabase, getSqlite, initDatabase } from './database'

const io = vi.hoisted(() => ({ watch: false, calls: [] as string[] }))
vi.mock('node:fs', async importOriginal => {
  const original = await importOriginal<typeof import('node:fs')>()
  const methods = ['statSync', 'lstatSync', 'mkdirSync', 'readFileSync', 'writeFileSync', 'unlinkSync', 'openSync']
  return {
    ...original,
    ...Object.fromEntries(methods.map(method => [method, (...args: unknown[]) => {
      if (io.watch) io.calls.push(method)
      return Reflect.apply(original[method as keyof typeof original] as (...args: unknown[]) => unknown, original, args)
    }]))
  }
})

useTestDatabase()

function isolatedFiles(): FileStore {
  return { attachmentsDirectory: '/virtual', writeFile() {}, removeFile() {} }
}

function orphaned(id: string): BackupBuilder {
  return new BackupBuilder()
    .project('p', 'Arquivo', { archived_at: BUILDER_BASE_DATE })
    .task(id, 'Dentro do projeto', { project_id: 'p' })
}

function seedActive(): void {
  const db = getSqlite()
  const data = new BackupBuilder().project('p', 'Local').task('t', 'Local', { project_id: 'p' })
  restoreBackup(db, parseBackup(data.toJSON()), isolatedFiles())
  db.prepare('UPDATE projects SET archived_at = ?').run(BUILDER_BASE_DATE)
}

describe('E158 — isolamento das correções', () => {
  it.each(['restore', 'merge'] as const)('prévia não altera o perfil ativo (%s)', mode => {
    seedActive()
    const db = getSqlite()
    const before = db.prepare('SELECT * FROM tasks').all()
    expect(before).toMatchObject([{ id: 't', project_id: 'p' }])
    const clone = new Database(db.serialize())
    try {
      const id = mode === 'restore' ? 't' : 'nova'
      const apply = mode === 'restore' ? restoreBackup : mergeBackup
      apply(clone, parseBackup(orphaned(id).toJSON()), isolatedFiles())
      expect(db.prepare('SELECT * FROM tasks').all()).toEqual(before)
      expect(clone.prepare('SELECT project_id FROM tasks WHERE id = ?').get(id)).toEqual({ project_id: null })
      if (mode === 'merge') {
        expect(clone.prepare('SELECT project_id FROM tasks WHERE id = ?').get('t')).toEqual({ project_id: 'p' })
      }
    } finally {
      clone.close()
    }
  })
})

function difference(result: BackupInspection, area: RecoveryArea) {
  return result.differences.find(row => row.area === area)
}

function profileRows() {
  return Object.fromEntries(TABLES.map(({ name }) => [name, getSqlite().prepare(`SELECT * FROM "${name}"`).all()]))
}

const folders: string[] = []
afterEach(() => {
  closeDatabase()
  for (const path of folders.splice(0)) rmSync(path, { recursive: true, force: true })
})

describe('E158 — conteúdo e impacto da prévia', () => {
  it('lê a linha mais recente em WAL sem alterar histórico, retenção, anexos ou cópias', () => {
    closeDatabase()
    const root = mkdtempSync(join(tmpdir(), 'reado-preview-'))
    folders.push(root)
    const path = join(root, 'perfil.db')
    initDatabase(path)
    const db = getSqlite()
    const attachments = join(root, 'attachments')
    const safety = join(root, 'backups', 'pre-import')
    const pending = join(attachments, 'a-retido.txt')
    const data = new BackupBuilder().task('t', 'Atual').comment('c', 't', 'Comentário')
      .attachment('a', 'c', 'local.txt', 'original')
    mkdirSync(attachments)
    mkdirSync(safety, { recursive: true })
    const saved = join(safety, 'anterior.json')
    writeFileSync(saved, data.toJSON())
    restoreBackup(db, parseBackup(data.toJSON()), {
      attachmentsDirectory: attachments, writeFile: writeFileSync, removeFile() {}
    })
    writeFileSync(pending, 'retido')
    db.prepare('INSERT INTO attachment_retention (file_path, attachment_id, removed_at) VALUES (?, ?, ?)')
      .run(pending, 'retido', BUILDER_BASE_DATE)
    // A path in the simulated store itself reaches statSync if the guard
    // against inspecting old paths is removed, even when the file is absent.
    db.prepare('INSERT INTO attachment_retention (file_path, attachment_id, removed_at) VALUES (?, ?, ?)')
      .run(resolve('virtual', 'sentinela.txt'), 'sentinela', BUILDER_BASE_DATE)
    db.pragma('wal_checkpoint(TRUNCATE)')
    createTask({ content: 'Ainda no WAL' })
    expect(readFileSync(path + '-wal').length).toBeGreaterThan(32)
    const before = profileRows()
    expect(before.change_log.length).toBeGreaterThan(0)
    expect(before.activity_log.length).toBeGreaterThan(0)
    expect(before.attachment_retention).toHaveLength(2)
    const files = () => [attachments, safety].map(dir =>
      readdirSync(dir).sort().map(name => [name, readFileSync(join(dir, name)).toString()]))
    const priorFiles = files()
    expect(priorFiles[0]).toHaveLength(2)
    const payload = new BackupBuilder().task('t', 'Substituta').task('x', 'Nova')
      .comment('nova', 'x', 'Texto').attachment('nova', 'nova', '../../alvo', 'ok').build()
    payload.tables.attachments[0].file_path = pending
    const bytes = Buffer.from(JSON.stringify(payload))
    io.calls.length = 0
    io.watch = true
    let result: BackupInspection
    try {
      result = inspectBackup(db, bytes, 'restore')
      inspectBackup(db, bytes, 'merge')
    } finally {
      io.watch = false
    }
    expect(io.calls).toEqual([])
    expect(difference(result, 'tasks')).toEqual({
      area: 'tasks', source: 2, added: 1, removed: 1, replaced: 1, kept: 0, reused: 0, skipped: 0
    })
    for (const area of ['change_log', 'activity_log'] as const) {
      expect(difference(result, area)?.removed).toBe(before[area].length)
    }
    expect(result.files).toEqual({ verified: 1, empty: 0, bytes: 2 })
    expect(profileRows()).toEqual(before)
    expect(files()).toEqual(priorFiles)
    expect(db.pragma('journal_mode', { simple: true })).toBe('wal')
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1)
    expect(existsSync(join(root, 'alvo'))).toBe(false)
  }, 30_000)

  it('conta anexos elegíveis pelos bytes lidos e distingue etiquetas reutilizadas de linhas ignoradas', () => {
    const db = getSqlite()
    const base = new BackupBuilder().task('t', 'Existente').label('l', 'Café')
      .comment('c', 't', 'Existente').attachment('a', 'c', 'nota', 'original')
    restoreBackup(db, parseBackup(base.toJSON()), isolatedFiles())
    updateComment({ id: 'c', content: 'Sem anexo', removeAttachmentIds: ['a'] })
    const before = profileRows()
    expect(before.change_log.length).toBeGreaterThan(0)
    const payload = new BackupBuilder().task('t', 'Outro texto').task('u', 'Nova')
      .label('l2', 'cafe').taskLabel('u', 'l2').comment('c2', 't', 'Ignorado')
      .comment('c3', 'u', 'Importado').row('comments', { id: 'p', task_id: null, content: 'Entrada' })
      .attachment('a', 'c3', 'vazio', '').attachment('d', 'p', 'foto', 'olá')
      .attachment('x', 'c2', 'ignorado', 'texto').row('attachments', { id: 'y', comment_id: 'p' })
      .row('external_refs', { entity: 'task', external_id: 'ext', local_id: 'u' })
      .setting('backupKeep', 2).build()
    payload.tables.attachments[1].size = 999
    payload.files.x.dataBase64 = 'inutilizável'
    payload.files.solto = { ...payload.files.x }
    payload.tables.tasks[1].colunaPrivada = 'NÃO MOSTRAR'
    const raw = JSON.stringify({ ...payload, omittedAttachments: 3, appVersion: 'MARCADOR', exportedAt: 'MARCADOR' })
    const preview = inspectBackup(db, Buffer.from(raw), 'merge')
    expect(profileRows()).toEqual(before)
    expect(preview).toMatchObject({
      appVersion: null, exportedAt: null, schemaVersion: payload.schemaVersion, formatVersion: 2, mode: 'merge',
      warnings: { ignoredColumns: 1, sourceOmissions: 3, missingAttachments: 1 },
      files: { verified: 2, empty: 1, bytes: 4 },
      summary: { tasks: 1, comments: 2, labelsReused: 1, attachments: 2, skipped: 4 }
    })
    expect(JSON.stringify(preview)).not.toMatch(/MARCADOR|NÃO MOSTRAR|colunaPrivada|Importado|inutilizável/)
    expect(difference(preview, 'labels')).toMatchObject({ reused: 1, kept: 1, skipped: 0, added: 0 })
    expect(difference(preview, 'tasks')).toMatchObject({ kept: 1, added: 1, skipped: 1, replaced: 0, removed: 0 })
    expect(difference(preview, 'comments')).toMatchObject({ kept: 1, added: 2, skipped: 1 })
    expect(difference(preview, 'attachments')).toMatchObject({ added: 2, skipped: 2 })
    expect(difference(preview, 'settings')).toMatchObject({ skipped: 1 })
    expect(difference(preview, 'external_refs')).toMatchObject({ added: 1, skipped: 0 })
    expect(mergeBackup(db, parseBackup(raw), isolatedFiles())).toEqual({ summary: preview.summary, warnings: preview.warnings })
    expect(db.prepare("SELECT count(*) FROM attachments WHERE id = 'a'").pluck().get()).toBe(0)
    expect(db.prepare('SELECT * FROM task_labels').all()).toEqual([{ task_id: 'u', label_id: 'l' }])
    const again = inspectBackup(db, Buffer.from(raw), 'merge')
    expect(again.summary?.tasks).toBe(0)
    expect(again.files.verified).toBe(0)
    expect(difference(again, 'task_labels')).toMatchObject({ kept: 1, skipped: 1 })
    expect(difference(again, 'external_refs')).toMatchObject({ kept: 1, skipped: 1 })
    for (const result of [preview, again]) {
      const entities = result.differences.filter(row => !['settings', 'external_refs'].includes(row.area))
      expect(result.summary?.skipped).toBe(entities.reduce((sum, row) => sum + row.skipped, 0))
    }
  })

  it.each(['restore', 'merge'] as const)('distingue conclusões geradas das linhas da origem no formato 1 (%s)', mode => {
    const raw = new BackupBuilder().task('t', 'Feita', { is_completed: 1, completed_at: BUILDER_BASE_DATE })
      .comment('n', 't', 'Café').toJSON({ format: 1, exportedAt: BUILDER_BASE_DATE })
    const db = getSqlite()
    const prior = profileRows()
    const preview = inspectBackup(db, Buffer.from(raw), mode)
    expect(preview).toMatchObject({ formatVersion: 1, schemaVersion: 7, appVersion: '0.3.0', exportedAt: BUILDER_BASE_DATE })
    expect(difference(preview, 'task_completions')).toMatchObject({ source: 0, added: 1, skipped: 0 })
    expect(profileRows()).toEqual(prior)
    expect(existsSync(join(process.cwd(), 'virtual'))).toBe(false)
  })

  it.each(['restore', 'merge'] as const)('recusa dados truncados, referências inválidas, ciclo e anexo corrompido (%s)', mode => {
    seedActive()
    const db = getSqlite()
    const prior = profileRows()
    const broken = new BackupBuilder().task('n', 'Nova').comment('c', 'n', 'Comentário')
      .attachment('a', 'c', 'x', 'ABC').build()
    broken.files.a.dataBase64 = 'iss!'
    for (const raw of [
      '{"tables":', new BackupBuilder().task('n', 'Nova', { parent_id: 'ausente' }).toJSON(),
      new BackupBuilder().task('n', 'Nova', { parent_id: 'n' }).toJSON(), JSON.stringify(broken)
    ]) {
      expect(() => inspectBackup(db, Buffer.from(raw), mode)).toThrow(BackupError)
      expect(profileRows()).toEqual(prior)
    }
  })
})

it.each(['restore', 'merge'] as const)('E158 — exige UTF-8 inclusive dentro de uma string JSON (%s)', mode => {
  const db = getSqlite()
  const data = Buffer.from(new BackupBuilder().task('n', 'Texto com � legítimo').toJSON())
  const position = data.indexOf('Texto')
  expect(position).toBeGreaterThan(0)
  expect(difference(inspectBackup(db, data, mode), 'tasks')?.added).toBe(1)
  data[position] = 0xff
  expect(() => inspectBackup(db, data, mode)).toThrow(BackupError)
})
