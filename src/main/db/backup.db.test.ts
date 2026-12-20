import { existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { BackupBuilder } from '@shared/testing/backup-builder'
import { collectAttachments, managedAttachment } from './attachment-retention'
import { listComments, updateComment } from './comments'
import { getHistoryStatus, redo, undo } from '../history'
import Database from 'better-sqlite3'
import { afterAll, describe, expect, it } from 'vitest'
import { useTestDatabase } from '../testing/database'
import {
  BACKUP_FORMAT_VERSION,
  BackupError,
  buildBackup,
  mergeBackup,
  parseBackup,
  restoreBackup,
  TABLES,
  type BackupFile,
  type FileStore
} from './backup-core'
import {
  applyMigrations,
  closeDatabase,
  getSqlite,
  initDatabase,
  LATEST_SCHEMA_VERSION,
  NewerSchemaError
} from './database'
import { createLabel, listLabels } from './labels'
import { createProject } from './projects'
import { createSection } from './sections'
import { getSettings, setSetting } from './settings'
import { DEFAULT_QUICK_ADD_BAR } from '@shared/quick-add-actions'
import { createTask, getTask, listTasks } from './tasks'

/** The migration chain is slow on the Windows CI runner (5.6 s and more): an explicit budget (plan E98). */
const MIGRATION_CHAIN_TIMEOUT = 30_000

useTestDatabase()

const temporaryFolders: string[] = []
afterAll(() => {
  for (const folder of temporaryFolders) rmSync(folder, { recursive: true, force: true })
})

function memoryFiles(): FileStore & { files: Map<string, Buffer> } {
  const files = new Map<string, Buffer>()
  return {
    files,
    attachmentsDirectory: resolve('/attachments'),
    writeFile: (path, data) => files.set(path, data),
    removeFile: (path) => files.delete(path)
  }
}

function exportJson(): string {
  return JSON.stringify(
    buildBackup(getSqlite(), { appVersion: '0.4.0-test', readAttachment: () => Buffer.from('anexo') })
  )
}

/** Imports `json` into a brand-new empty database. */
function importIntoFreshDatabase(json: string, files = memoryFiles()): void {
  closeDatabase()
  initDatabase(':memory:')
  restoreBackup(getSqlite(), parseBackup(json), files)
}

function addCommentWithAttachment(taskId: string, deleted = false): { commentId: string } {
  const commentId = `c-${taskId}`
  const now = '2026-12-04T10:00:00.000Z'
  getSqlite()
    .prepare(
      'INSERT INTO comments (id, task_id, content, posted_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(commentId, taskId, 'Comentário', now, now, deleted ? now : null)
  getSqlite()
    .prepare(
      'INSERT INTO attachments (id, comment_id, file_name, file_path, mime_type, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(`a-${taskId}`, commentId, 'nota.txt', '/old/nota.txt', 'text/plain', 5, now)
  return { commentId }
}

describe('registro de tabelas', () => {
  it('nenhuma tabela esquecida', () => {
    const tables = (
      getSqlite()
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
        .all() as Array<{ name: string }>
    )
      .map((row) => row.name)
      .sort()
    expect(TABLES.map((spec) => spec.name).sort()).toEqual(tables)
  })
})

describe('exportar e importar (E1a–d)', () => {
  it('faz round-trip com projeto, seção, etiqueta, comentário e anexo', () => {
    const project = createProject({ name: 'Projeto' })
    const section = createSection({ projectId: project.id, name: 'Seção' })
    const label = createLabel({ name: 'casa' })
    const task = createTask({
      content: 'Tarefa',
      projectId: project.id,
      sectionId: section.id,
      labelIds: [label.id],
      priority: 2
    })
    addCommentWithAttachment(task.id)

    const json = exportJson()
    const payload = JSON.parse(json) as BackupFile
    expect(payload.formatVersion).toBe(BACKUP_FORMAT_VERSION)
    expect(payload.schemaVersion).toBe(LATEST_SCHEMA_VERSION)
    expect(payload.tables.change_log).toBeUndefined()

    const files = memoryFiles()
    importIntoFreshDatabase(json, files)
    const restored = getTask(task.id)
    expect(restored).toMatchObject({
      content: 'Tarefa',
      projectId: project.id,
      sectionId: section.id,
      priority: 2,
      labelIds: [label.id]
    })
    expect(files.files.size).toBe(1)
    const [path] = files.files.keys()
    expect(dirname(path)).toBe(files.attachmentsDirectory)
    expect(path).toMatch(/[0-9a-f-]{36}-nota\.txt$/)
    expect(files.files.get(path)?.toString()).toBe('anexo')
  })

  it('lê backup do formato 1 com booleanos e linhas de colunas diferentes', () => {
    const legacy = {
      formatVersion: 1,
      appVersion: '0.2.0',
      exportedAt: '2026-12-01T00:00:00.000Z',
      tables: {
        projects: [
          {
            id: 'p1',
            name: 'Antigo',
            color: 'blue',
            parent_id: null,
            child_order: 1,
            is_favorite: true,
            view_style: 'list',
            created_at: '2026-12-01T00:00:00.000Z',
            updated_at: '2026-12-01T00:00:00.000Z',
            deleted_at: null
          }
        ],
        tasks: [
          {
            id: 't1',
            content: 'Sem archived_at',
            project_id: 'p1',
            priority: 4,
            child_order: 1,
            is_completed: false,
            created_at: '2026-12-01T00:00:00.000Z',
            updated_at: '2026-12-01T00:00:00.000Z'
          },
          {
            id: 't2',
            content: 'Com descrição',
            description: 'só nesta linha',
            project_id: 'p1',
            priority: 1,
            child_order: 2,
            is_completed: true,
            completed_at: '2026-12-02T00:00:00.000Z',
            created_at: '2026-12-01T00:00:00.000Z',
            updated_at: '2026-12-01T00:00:00.000Z'
          }
        ]
      }
    }
    importIntoFreshDatabase(JSON.stringify(legacy))
    expect(listTasks().map((task) => task.content).sort()).toEqual([
      'Com descrição',
      'Sem archived_at'
    ])
    expect(getTask('t2')).toMatchObject({ description: 'só nesta linha', isCompleted: true })
  })

  it('recusa backup de esquema mais novo sem tocar nos dados', () => {
    const task = createTask({ content: 'Fica' })
    const newer = JSON.stringify({ ...JSON.parse(exportJson()), schemaVersion: 999 })
    expect(() => parseBackup(newer)).toThrow(BackupError)
    try {
      parseBackup(newer)
    } catch (error) {
      expect((error as BackupError).code).toBe('backup.newerSchema')
    }
    expect(getTask(task.id)?.content).toBe('Fica')
  })

  it('ignora colunas desconhecidas sem levá-las ao SQL', () => {
    const payload = JSON.parse(exportJson()) as BackupFile
    payload.tables.tasks = [
      {
        id: 't-hack',
        content: 'Normal',
        priority: 4,
        child_order: 1,
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-01T00:00:00.000Z',
        'content) VALUES (1); DROP TABLE tasks; --': 'x'
      }
    ]
    closeDatabase()
    initDatabase(':memory:')
    const result = restoreBackup(getSqlite(), parseBackup(JSON.stringify(payload)), memoryFiles())
    expect(result.warnings.ignoredColumns).toBe(1)
    expect(JSON.stringify(result)).not.toContain('DROP TABLE')
    expect(getTask('t-hack')?.content).toBe('Normal')
  })

  it('valor inválido aborta a importação inteira', () => {
    const existing = createTask({ content: 'Antes da importação' })
    const payload = JSON.parse(exportJson()) as BackupFile
    payload.tables.tasks = [
      { ...payload.tables.tasks[0], content: { objeto: 'inválido' } as unknown as string }
    ]
    expect(() =>
      restoreBackup(getSqlite(), parseBackup(JSON.stringify(payload)), memoryFiles())
    ).toThrow(/Valor inválido/)
    expect(getTask(existing.id)?.content).toBe('Antes da importação')
  })

  it('recusa subtarefas em ciclo', () => {
    const existing = createTask({ content: 'Antes' })
    const payload = JSON.parse(exportJson()) as BackupFile
    const base = payload.tables.tasks[0]
    payload.tables.tasks = [
      { ...base, id: 'x', parent_id: 'y' },
      { ...base, id: 'y', parent_id: 'x' }
    ]
    expect(() =>
      restoreBackup(getSqlite(), parseBackup(JSON.stringify(payload)), memoryFiles())
    ).toThrow(/ciclo/)
    expect(getTask(existing.id)?.content).toBe('Antes')
  })

  it('restaura a barra da Adição rápida e usa o padrão em um backup antigo (E101)', () => {
    const old = exportJson()
    setSetting('quickAddBar', ['labels', 'date'])
    const current = exportJson()
    setSetting('quickAddBar', ['priority'])
    restoreBackup(getSqlite(), parseBackup(current), memoryFiles())
    expect(getSettings().quickAddBar).toEqual(['labels', 'date'])
    restoreBackup(getSqlite(), parseBackup(old), memoryFiles())
    expect(getSettings().quickAddBar).toEqual(DEFAULT_QUICK_ADD_BAR)
  })

  it('restaura a paleta, mantendo a escolha local ao mesclar (E127)', () => {
    setSetting('themePalette', 'raspberry')
    setSetting('theme', 'dark')
    const source = parseBackup(exportJson())
    setSetting('themePalette', 'tangerine')
    setSetting('theme', 'light')
    mergeBackup(getSqlite(), source, memoryFiles())
    expect(getSettings()).toMatchObject({ themePalette: 'tangerine', theme: 'light' })
    restoreBackup(getSqlite(), source, memoryFiles())
    expect(getSettings()).toMatchObject({ themePalette: 'raspberry', theme: 'dark' })
  })

  it('restaura um backup antigo ou com paleta desconhecida usando o padrão (E127)', () => {
    const source = JSON.parse(exportJson()) as BackupFile
    source.tables.settings = [{ key: 'theme', value: '"light"' }]
    for (const extra of [[], [{ key: 'themePalette', value: '"inexistente"' }]]) {
      source.tables.settings.push(...extra)
      setSetting('themePalette', 'lavender')
      restoreBackup(getSqlite(), parseBackup(JSON.stringify(source)), memoryFiles())
      expect(getSettings()).toMatchObject({ themePalette: 'reado', theme: 'light' })
    }
  })

  it('mantém as preferências locais desta máquina (E1i)', () => {
    setSetting('theme', 'light')
    setSetting('backupFolder', '/meu/backup')
    setSetting('autoBackup', true)
    setSetting('checkUpdatesOnStartup', false)
    const payload = JSON.parse(exportJson()) as BackupFile
    payload.tables.settings = [
      { key: 'theme', value: '"dark"' },
      { key: 'backupFolder', value: '"/outra/maquina"' },
      { key: 'autoBackup', value: 'false' },
      { key: 'checkUpdatesOnStartup', value: 'true' }
    ]
    restoreBackup(getSqlite(), parseBackup(JSON.stringify(payload)), memoryFiles())
    expect(getSettings()).toMatchObject({
      theme: 'dark',
      backupFolder: '/meu/backup',
      autoBackup: true,
      checkUpdatesOnStartup: false
    })
  })

  it('tarefa ativa de projeto arquivado no backup vai para a Caixa de entrada', () => {
    const project = createProject({ name: 'Arquivado' })
    const task = createTask({ content: 'Órfã', projectId: project.id })
    const payload = JSON.parse(exportJson()) as BackupFile
    payload.tables.projects = payload.tables.projects.map((row) => ({
      ...row,
      archived_at: '2026-12-01T00:00:00.000Z'
    }))
    importIntoFreshDatabase(JSON.stringify(payload))
    expect(getTask(task.id)?.projectId).toBeNull()
  })
})

describe('mesclar (E1g, E1j)', () => {
  it('não vincula etiquetas a tarefas existentes e é idempotente', () => {
    const existing = createTask({ content: 'Existente' })
    const json = exportJson()
    const payload = JSON.parse(json) as BackupFile
    payload.tables.labels = [
      {
        id: 'l-nova',
        name: 'nova',
        color: 'red',
        is_favorite: 0,
        label_order: 1,
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-01T00:00:00.000Z',
        deleted_at: null
      }
    ]
    const base = payload.tables.tasks[0]
    payload.tables.tasks = [base, { ...base, id: 't-nova', content: 'Nova' }]
    payload.tables.task_labels = [
      { task_id: existing.id, label_id: 'l-nova' },
      { task_id: 't-nova', label_id: 'l-nova' }
    ]
    const merged = JSON.stringify(payload)

    const first = mergeBackup(getSqlite(), parseBackup(merged), memoryFiles())
    expect(first.summary).toMatchObject({ tasks: 1, labels: 1, taskLabels: 1 })
    expect(getTask(existing.id)?.labelIds).toEqual([])
    expect(getTask('t-nova')?.labelIds).toEqual(['l-nova'])

    const second = mergeBackup(getSqlite(), parseBackup(merged), memoryFiles())
    expect(second.summary).toMatchObject({ tasks: 0, labels: 0, taskLabels: 0 })
  })

  it('reaproveita etiqueta com o mesmo nome sem acento e caixa', () => {
    const cafe = createLabel({ name: 'Café' })
    const payload = JSON.parse(exportJson()) as BackupFile
    const base = payload.tables.tasks[0] ?? {
      id: 'x',
      content: 'x',
      priority: 4,
      child_order: 1,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z'
    }
    payload.tables.labels = [
      {
        id: 'l-outra-maquina',
        name: 'cafe',
        color: 'red',
        is_favorite: 0,
        label_order: 1,
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-01T00:00:00.000Z',
        deleted_at: null
      }
    ]
    payload.tables.tasks = [{ ...base, id: 't-cafe', content: 'Tomar café' }]
    payload.tables.task_labels = [{ task_id: 't-cafe', label_id: 'l-outra-maquina' }]

    const result = mergeBackup(getSqlite(), parseBackup(JSON.stringify(payload)), memoryFiles())
    expect(result.summary.labelsReused).toBe(1)
    expect(listLabels().map((label) => label.name)).toEqual(['Café'])
    expect(getTask('t-cafe')?.labelIds).toEqual([cafe.id])
  })

  it('não traz anexos de comentários excluídos nem de comentários existentes', () => {
    const task = createTask({ content: 'Com comentário' })
    addCommentWithAttachment(task.id)
    const json = exportJson()
    const payload = JSON.parse(json) as BackupFile
    const base = payload.tables.tasks[0]
    payload.tables.tasks = [{ ...base, id: 't-x', content: 'Nova com comentário excluído' }]
    payload.tables.comments = [
      { ...payload.tables.comments[0], id: 'c-x', task_id: 't-x', deleted_at: '2026-12-02T00:00:00.000Z' }
    ]
    payload.tables.attachments = [
      ...payload.tables.attachments,
      { ...payload.tables.attachments[0], id: 'a-x', comment_id: 'c-x' }
    ]
    payload.files = { ...payload.files, 'a-x': { fileName: 'x.txt', mimeType: 'text/plain', dataBase64: 'eA==' } }

    const files = memoryFiles()
    const result = mergeBackup(getSqlite(), parseBackup(JSON.stringify(payload)), files)
    expect(result.summary.attachments).toBe(0)
    expect(files.files.size).toBe(0)
  })
})

describe('banco mais novo e cópia antes de migrar (E1f)', () => {
  function temporaryDatabase(): string {
    const folder = mkdtempSync(join(tmpdir(), 'reado-db-'))
    temporaryFolders.push(folder)
    return join(folder, 'reado.db')
  }

  it('E134: recusa um banco de outra versão antes de mudar seu modo de diário ou seus bytes', () => {
    closeDatabase()
    const path = temporaryDatabase()
    const raw = new Database(path)
    raw.pragma('journal_mode = DELETE')
    raw.exec("CREATE TABLE antiga (nome TEXT); INSERT INTO antiga VALUES ('Guardado')")
    raw.pragma('user_version = 999')
    raw.close()
    const original = readFileSync(path)
    expect(() => initDatabase(path)).toThrow(NewerSchemaError)
    const check = new Database(path, { readonly: true })
    try {
      expect(check.pragma('journal_mode', { simple: true })).toBe('delete')
      expect(check.prepare('SELECT * FROM antiga').get()).toEqual({ nome: 'Guardado' })
      expect(readFileSync(path).equals(original)).toBe(true)
    } finally {
      check.close()
    }
  })

  it('E134: falha na migração 21 restaura a etapa e as chaves e permite corrigir e reabrir', () => {
    closeDatabase()
    const path = temporaryDatabase()
    const raw = new Database(path)
    try {
      applyMigrations(raw, path, 20)
      raw.pragma('foreign_keys = OFF')
      raw.exec(`INSERT INTO comments(id, task_id, content, posted_at, updated_at)
        VALUES ('c', 't', 'Comentário', '2026-01-01', '2026-01-01')`)
      raw.pragma('foreign_keys = ON')
      expect(() => applyMigrations(raw, path)).toThrow(/Migração 21/)
      expect(raw.pragma('user_version', { simple: true })).toBe(20)
      expect(raw.pragma('foreign_keys', { simple: true })).toBe(1)
      expect(raw.prepare('SELECT content FROM comments').pluck().get()).toBe('Comentário')
      expect(raw.prepare("SELECT name FROM pragma_table_info('comments') WHERE name='project_id'").get()).toBeUndefined()
      const folder = join(dirname(path), 'pre-migration')
      const [saved] = readdirSync(folder)
      const safety = new Database(join(folder, saved), { readonly: true })
      try {
        expect(safety.pragma('user_version', { simple: true })).toBe(20)
        expect(safety.prepare('SELECT content FROM comments').pluck().get()).toBe('Comentário')
      } finally {
        safety.close()
      }
      raw.exec("INSERT INTO tasks(id, content, created_at, updated_at) VALUES ('t', 'Local', '2026-01-01', '2026-01-01')")
      applyMigrations(raw, path)
      expect(raw.pragma('user_version', { simple: true })).toBe(LATEST_SCHEMA_VERSION)
      expect(raw.pragma('foreign_key_check')).toEqual([])
    } finally {
      raw.close()
    }
  }, MIGRATION_CHAIN_TIMEOUT)

  it('E134: migra de 24, reabre e preserva a cópia da versão anterior com dados', () => {
    closeDatabase()
    const path = temporaryDatabase()
    const raw = new Database(path)
    try {
      applyMigrations(raw, path, 24)
      raw.exec("INSERT INTO tasks(id, content, created_at, updated_at) VALUES ('t', 'Anterior', '2026-01-01', '2026-01-01')")
    } finally {
      raw.close()
    }
    initDatabase(path)
    expect(getTask('t')?.content).toBe('Anterior')
    createTask({ content: 'Atual' })
    closeDatabase()
    initDatabase(path)
    expect(listTasks()).toHaveLength(2)
    const folder = join(dirname(path), 'pre-migration')
    const copies = readdirSync(folder)
    expect(copies).toHaveLength(1)
    const copy = new Database(join(folder, copies[0]), { readonly: true })
    try {
      expect(copy.pragma('user_version', { simple: true })).toBe(24)
      expect(copy.prepare('SELECT content FROM tasks').all()).toEqual([{ content: 'Anterior' }])
      expect(copy.pragma('integrity_check', { simple: true })).toBe('ok')
    } finally {
      copy.close()
    }
  }, MIGRATION_CHAIN_TIMEOUT)

  it('E134: mesclar uma linha sem identificação não pode invalidar a próxima cópia', () => {
    const original = createTask({ content: 'Manter' })
    const backup = parseBackup(new BackupBuilder().project('p', 'Exemplo').toJSON())
    const tables = { projects: [{ ...backup.tables.projects[0], id: ' ' }] }
    const db = getSqlite()
    expect(() => mergeBackup(db, { ...backup, tables }, memoryFiles())).toThrow(BackupError)
    expect(db.prepare('SELECT id FROM projects').all()).toEqual([])
    expect(getTask(original.id)).toEqual(original)
    expect(getHistoryStatus().canUndo).toBe(true)
  })

  it('E134: guarda a cópia recém-criada na migração mesmo com relógio atrasado', () => {
    closeDatabase()
    const path = temporaryDatabase()
    const folder = join(dirname(path), 'pre-migration')
    mkdirSync(folder)
    for (let i = 0; i < 3; i++) {
      const file = join(folder, 'reado-v20-futura' + i + '.db')
      writeFileSync(file, 'Anterior')
      const future = new Date(Date.now() + 86_400_000)
      utimesSync(file, future, future)
    }
    const raw = new Database(path)
    try {
      applyMigrations(raw, path, 24)
      applyMigrations(raw, path)
      const names = readdirSync(folder)
      expect(names).toHaveLength(3)
      expect(names.some(name => name.startsWith('reado-v24-'))).toBe(true)
    } finally {
      raw.close()
    }
  }, MIGRATION_CHAIN_TIMEOUT)

  it('E134: dados incompletos não substituem tarefa, anexo ou histórico', () => {
    const task = createTask({ content: 'Continuar aqui' })
    addCommentWithAttachment(task.id)
    const db = getSqlite()
    const original = db.prepare('SELECT * FROM change_log').all()
    const sample = JSON.parse(exportJson()) as BackupFile
    const files = memoryFiles()
    const noLabels = { ...sample.tables }
    delete noLabels.labels
    for (const tables of [
      {}, [], { desconhecida: [] }, { tasks: [] }, noLabels,
      { ...sample.tables, tasks: [[]] }, { ...sample.tables, tasks: [{ inexistente: 1 }] }
    ]) {
      const attempt = () => restoreBackup(db, parseBackup(JSON.stringify({ ...sample, tables })), files)
      expect(attempt).toThrow(BackupError)
      expect(getTask(task.id)).toEqual(task)
      expect(listComments(task.id)[0].attachments).toHaveLength(1)
      expect(db.prepare('SELECT * FROM change_log').all()).toEqual(original)
      expect(files.files.size).toBe(0)
    }
  })

  it('E134: recusa versões ambíguas e chaves inválidas antes de substituir o banco', () => {
    const original = createTask({ content: 'Fica aqui' })
    const sample = new BackupBuilder().task('nova', 'Importada').build()
    for (const schemaVersion of [true, [1], {}, '2.5']) {
      expect(() => parseBackup(JSON.stringify({ ...sample, schemaVersion }))).toThrow(BackupError)
    }
    expect(parseBackup(JSON.stringify({ ...sample, schemaVersion: '25' })).schemaVersion).toBe(25)
    const restore = (data: unknown) => restoreBackup(getSqlite(), parseBackup(JSON.stringify(data)), memoryFiles())
    expect(() => restore({ ...sample, formatVersion: 1, tables: { tasks: [] } })).toThrow(BackupError)
    for (const invalid of [
      ...['  ', false, null].map((id) => ({ tasks: [{ ...sample.tables.tasks[0], id }] })),
      { settings: [{ key: '', value: '10' }] },
      { task_labels: [{ task_id: 'nova', label_id: '' }] },
      { external_refs: [{ source: 'todoist', entity: 'task', external_id: '1', local_id: ' ' }] }
    ]) {
      expect(() => restore({ ...sample, tables: { ...sample.tables, ...invalid } })).toThrow(BackupError)
      expect(listTasks()).toEqual([original])
      expect(getHistoryStatus().canUndo).toBe(true)
    }
  })

  it('E134: aceita backup completo vazio, esquema anterior às origens e mescla parcial', () => {
    const database = getSqlite()
    const files = memoryFiles()
    const empty = parseBackup(new BackupBuilder().toJSON())
    createTask({ content: 'Atual' })
    restoreBackup(database, empty, files)
    expect(listTasks()).toHaveLength(0)
    const older = parseBackup(new BackupBuilder().task('t', 'Antiga').toJSON())
    older.schemaVersion = 18
    delete older.tables.external_refs
    restoreBackup(database, older, files)
    expect(getTask('t')?.content).toBe('Antiga')
    const { tasks } = new BackupBuilder().task('nova', 'Adicionada').build().tables
    const partial = parseBackup(JSON.stringify({ ...empty, tables: { tasks } }))
    mergeBackup(database, partial, files)
    expect(listTasks()).toHaveLength(2)
  })

  it('E134: exige valores booleanos para autorizar verificações e downloads automáticos', () => {
    const write = getSqlite().prepare('INSERT OR REPLACE INTO settings(key, value) VALUES (?, ?)')
    for (const value of ['false', 'true', 1, [], {}, null, true, false]) {
      for (const key of ['checkUpdatesOnStartup', 'autoDownloadUpdates']) write.run(key, JSON.stringify(value))
      expect(getSettings()).toMatchObject({
        checkUpdatesOnStartup: value === true, autoDownloadUpdates: value === true
      })
    }
  })

  it('recusa abrir banco de esquema mais novo', () => {
    closeDatabase()
    const path = temporaryDatabase()
    const raw = new Database(path)
    raw.pragma('user_version = 999')
    raw.close()
    expect(() => initDatabase(path)).toThrow(NewerSchemaError)
  })

  // Runs the whole migration chain: past 5 s on the Windows CI runner (E98).
  it('copia o banco antes de migrar uma versão antiga', () => {
    closeDatabase()
    const path = temporaryDatabase()
    const raw = new Database(path)
    applyMigrations(raw, path, LATEST_SCHEMA_VERSION - 1)
    raw.close()

    initDatabase(path)
    const copies = readdirSync(join(path, '..', 'pre-migration'))
    expect(copies).toHaveLength(1)
    expect(copies[0]).toMatch(new RegExp(`^reado-v${LATEST_SCHEMA_VERSION - 1}-.+\\.db$`))
  }, MIGRATION_CHAIN_TIMEOUT)
})

describe('mescla com comentários de projeto (E73)', () => {
  it('traz os do projeto que está aqui e os da Entrada; pula o de projeto que não veio', async () => {
    const { listProjectComments } = await import('./comments')
    const payload = new BackupBuilder()
      .project('p-e73', 'Projeto E73')
      .comment('pc-1', '', 'do projeto', { task_id: null, project_id: 'p-e73' })
      .comment('pc-2', '', 'da Entrada', { task_id: null, project_id: null })
      .comment('pc-3', '', 'de projeto ausente', { task_id: null, project_id: 'p-sumiu' })
      .build()
    const result = mergeBackup(getSqlite(), parseBackup(JSON.stringify(payload)), memoryFiles())
    expect(result.summary.comments).toBe(2)
    expect(listProjectComments('p-e73').map((comment) => comment.content)).toEqual(['do projeto'])
    expect(listProjectComments(null).map((comment) => comment.content)).toContain('da Entrada')
    // Merging the same backup again brings nothing twice.
    const again = mergeBackup(getSqlite(), parseBackup(JSON.stringify(payload)), memoryFiles())
    expect(again.summary.comments).toBe(0)
  })
})

describe('arquivos locais e restauração (E117)', () => {
  const folder = mkdtempSync(join(tmpdir(), 'reado-retention-'))
  temporaryFolders.push(folder)

  it('a pasta na grafia anterior só vale se apontar para o mesmo diretório', () => {
    const path = join(folder, 'arquivo-nota.txt')
    const other = join(dirname(folder), basename(folder).toUpperCase())
    expect(managedAttachment(folder, path, 'arquivo')).toBe(true)
    expect(managedAttachment(other, path, 'arquivo')).toBe(existsSync(other))
  })

  const sample = (id = 'arquivo') => parseBackup(new BackupBuilder()
    .task('t', 'Anexo')
    .comment('n', 't', 'Texto')
    .attachment(id, 'n', 'nota.txt', 'conteúdo')
    .toJSON())
  const paths = () => getSqlite().prepare('SELECT file_path FROM attachments').pluck().all() as string[]

  it('não usa caminho recebido nem cria caminho a partir do ID no backup', () => {
    const files = memoryFiles()
    const payload = sample('../fora')
    const missing = { ...payload.tables.attachments[0], id: 'ausente', file_path: '/outro/caminho.txt' }
    payload.tables.attachments.push(missing)
    restoreBackup(getSqlite(), payload, files)
    expect(paths()).toHaveLength(1)
    const destination = paths()[0]
    expect(dirname(destination)).toBe(files.attachmentsDirectory)
    expect(files.files.get(destination)?.toString()).toBe('conteúdo')
    expect(exportJson()).not.toContain(missing.file_path)
  })

  it('uma restauração que falha não substitui nem apaga bytes anteriores do mesmo ID', () => {
    const files = memoryFiles()
    restoreBackup(getSqlite(), sample(), files)
    const path = paths()[0]
    const payload = sample()
    payload.files!.arquivo.dataBase64 = Buffer.from('diferente').toString('base64')
    payload.tables.tasks[0].parent_id = 'não existe'
    expect(() => restoreBackup(getSqlite(), payload, files)).toThrow(BackupError)
    expect(paths()).toEqual([path])
    expect([...files.files.keys()]).toEqual([path])
    expect(files.files.get(path)?.toString()).toBe('conteúdo')
  })

  it('não apaga a cópia anterior se a chamada estiver numa transação externa', () => {
    const db = getSqlite()
    const files = memoryFiles()
    restoreBackup(db, sample(), files)
    const previous = paths()[0]
    for (const apply of [restoreBackup, mergeBackup]) {
      expect(() => db.transaction(() => {
        apply(db, sample(), files)
        throw new Error('Falha simulada após importar')
      })()).toThrow()
      expect(paths()).toEqual([previous])
      expect([...files.files.keys()]).toEqual([previous])
      expect(files.files.get(previous)?.toString()).toBe('conteúdo')
    }
  })

  it('a cópia mantém mesmo uma chave herdada do protótipo como ID de anexo', () => {
    const files = memoryFiles()
    const payload = sample()
    payload.tables.attachments[0].id = '__proto__'
    payload.files = { ['__proto__']: payload.files!.arquivo }
    restoreBackup(getSqlite(), payload, files)
    expect(paths()).toHaveLength(1)
    const exported = parseBackup(exportJson())
    expect(Object.keys(exported.files!)).toEqual(['__proto__'])
    restoreBackup(getSqlite(), exported, files)
    expect(files.files.size).toBe(1)
    expect(files.files.get(paths()[0])?.toString()).toBe('anexo')
  })

  it('usa o nome da linha antiga quando o arquivo só traz o conteúdo', () => {
    const files = memoryFiles()
    restoreBackup(getSqlite(), sample(), files)
    const legacy = sample()
    Reflect.deleteProperty(legacy.files!.arquivo, 'fileName')
    restoreBackup(getSqlite(), legacy, files)
    expect(paths()).toHaveLength(1)
    expect(paths()[0]).toMatch(/-nota\.txt$/)
    expect(files.files.get(paths()[0])?.toString()).toBe('conteúdo')
  })

  it('conteúdo inválido aborta a substituição e a mesclagem, mas arquivo vazio é válido', () => {
    const files = memoryFiles()
    restoreBackup(getSqlite(), sample(), files)
    const original = paths()[0]
    for (const data of ['%%%%', 'YWJj====', 'Y\u0000Q==', 'YWJjZ']) {
      const payload = parseBackup(new BackupBuilder().task('t2', 'Outra')
        .comment('c2', 't2', 'Outro texto').attachment('b', 'c2', 'outro.txt', 'novo').toJSON())
      payload.files!.b.dataBase64 = data
      for (const apply of [restoreBackup, mergeBackup]) {
        expect(() => apply(getSqlite(), payload, files)).toThrow(BackupError)
        expect(paths()).toEqual([original])
        expect([...files.files.keys()]).toEqual([original])
        expect(files.files.get(original)?.toString()).toBe('conteúdo')
      }
    }
    const empty = sample()
    empty.files!.arquivo.dataBase64 = ''
    restoreBackup(getSqlite(), empty, files)
    expect(files.files.get(paths()[0])?.length).toBe(0)
  })

  it('uma restauração mantém a retenção mesmo quando varia a caixa do caminho', () => {
    const db = getSqlite()
    const files = memoryFiles()
    restoreBackup(db, sample(), files)
    const original = paths()[0]
    db.prepare('INSERT INTO attachment_retention VALUES (?, ?, ?)').run(
      original.toUpperCase(), 'outra', new Date().toISOString()
    )
    restoreBackup(db, sample(), files)
    expect(files.files.get(original)?.toString()).toBe('conteúdo')
    expect(db.prepare('SELECT count(*) FROM attachment_retention').pluck().get()).toBe(2)
  })

  it('a pendência é atômica se falhar a limpeza após substituir o backup', () => {
    const db = getSqlite()
    const files = memoryFiles()
    restoreBackup(db, sample(), files)
    const original = paths()[0]
    let queued: unknown
    files.removeFile = () => {
      queued = db.prepare('SELECT file_path FROM attachment_retention').pluck().get()
      throw Object.assign(new Error('Ocupado'), { code: 'EPERM' })
    }
    restoreBackup(db, sample(), files)
    expect(paths()[0]).not.toBe(original)
    expect(queued).toBe(original)
    expect(db.prepare('SELECT file_path FROM attachment_retention').pluck().get()).toBe(original)
    expect(files.files.get(original)?.toString()).toBe('conteúdo')
  })

  it('a restauração registra também o segundo nome de um arquivo protegido', () => {
    const db = getSqlite()
    const files = memoryFiles()
    files.attachmentsDirectory = folder
    files.writeFile = (path, data) => writeFileSync(path, data, { flag: 'wx' })
    const task = createTask({ content: 'Antigo' })
    addCommentWithAttachment(task.id)
    const first = join(folder, 'arquivo-primeiro.txt')
    const second = join(folder, 'segundo-outro.txt')
    writeFileSync(first, 'manter')
    linkSync(first, second)
    db.prepare('UPDATE attachments SET id = ?, file_path = ?').run('segundo', second)
    db.prepare('INSERT INTO attachment_retention VALUES (?, ?, ?)').run(first, 'arquivo', new Date().toISOString())
    restoreBackup(db, parseBackup(new BackupBuilder().toJSON()), files)
    expect(db.prepare('SELECT file_path FROM attachment_retention').pluck().all().sort()).toEqual([first, second].sort())
    expect(readFileSync(first, 'utf8')).toBe('manter')
    expect(readFileSync(second, 'utf8')).toBe('manter')
    expect(collectAttachments(db, folder, new Date(Date.now() + 31 * 86_400_000))).toBe(2)
  })

  it('uma falha de remoção após o rollback conserva o erro e deixa uma pendência', () => {
    const files = memoryFiles()
    const db = getSqlite()
    restoreBackup(db, sample(), files)
    const original = paths()[0]
    const payload = parseBackup(new BackupBuilder().task('outro', 'Outra', { parent_id: 'outro' })
      .comment('c2', 'outro', 'Outro texto').attachment('b', 'c2', 'outro.txt', 'novo').toJSON())
    files.removeFile = () => { throw Object.assign(new Error('Ocupado'), { code: 'EBUSY' }) }
    for (const apply of [restoreBackup, mergeBackup]) {
      expect(() => apply(db, payload, files)).toThrow(/ciclo/)
      expect(paths()).toEqual([original])
      expect(files.files.get(original)?.toString()).toBe('conteúdo')
      const waiting = db.prepare('SELECT file_path FROM attachment_retention').pluck().all()
      const copies = [...files.files.keys()].filter((path) => path !== original)
      expect(copies.length).toBeGreaterThan(0)
      expect(waiting.sort()).toEqual(copies.sort())
    }
  })

  it('a mesclagem com o mesmo ID reserva os bytes necessários para desfazer', () => {
    const files = memoryFiles()
    restoreBackup(getSqlite(), sample(), files)
    const original = paths()[0]
    updateComment({ id: 'n', content: 'Sem arquivo', removeAttachmentIds: ['arquivo'] })
    const another = parseBackup(new BackupBuilder().task('p', 'Importada')
      .comment('x', 'p', 'Outro texto').attachment('arquivo', 'x', 'nota.txt', 'novo').toJSON())
    const merged = mergeBackup(getSqlite(), another, files)
    expect(merged.summary.attachments).toBe(1)
    const independent = paths()[0]
    expect(independent).not.toBe(original)
    expect(files.files.get(independent)?.toString()).toBe('novo')
    expect(files.files.get(original)?.toString()).toBe('conteúdo')
    expect(undo().performed).toBe(true)
    expect(paths().sort()).toEqual([original, independent].sort())
    expect(listComments('p')[0].attachments[0].id).not.toBe('arquivo')
    expect(listComments('t')[0].attachments[0].id).toBe('arquivo')
    expect(redo().performed).toBe(true)
    expect(paths()).toEqual([independent])
    expect(files.files.get(independent)?.toString()).toBe('novo')
    expect(mergeBackup(getSqlite(), another, files).summary.attachments).toBe(0)
    expect(files.files.size).toBe(2)
  })

  it('a mesclagem não cria arquivo solto se o registro for ignorado ou houver falha posterior', () => {
    const files = memoryFiles()
    const withError = sample()
    withError.tables.tasks[0].parent_id = 't'
    expect(() => mergeBackup(getSqlite(), withError, files)).toThrow(BackupError)
    expect(files.files.size).toBe(0)
    const invalid = sample()
    invalid.tables.attachments[0].file_name = null
    expect(mergeBackup(getSqlite(), invalid, files).summary.attachments).toBe(0)
    expect(paths()).toEqual([])
    expect(files.files.size).toBe(0)
  })

  it('a restauração não toma como sua uma localização antiga externa', () => {
    const files = memoryFiles()
    const task = createTask({ content: 'Anterior' })
    addCommentWithAttachment(task.id)
    const original = paths()[0]
    files.files.set(original, Buffer.from('intacto'))
    restoreBackup(getSqlite(), sample(), files)
    expect(files.files.get(original)?.toString()).toBe('intacto')
  })

  it('a fila de remoção não é portátil e sobrevive à restauração local', () => {
    const files = memoryFiles()
    restoreBackup(getSqlite(), sample(), files)
    const original = paths()[0]
    updateComment({ id: 'n', content: 'Sem arquivo', removeAttachmentIds: ['arquivo'] })
    const exported = JSON.parse(exportJson()) as BackupFile
    expect(exported.tables.attachment_retention).toBeUndefined()
    expect(exported.tables.attachments).toEqual([])
    const next = sample()
    next.tables.attachment_retention = [{ file_path: '/externo/falso', removed_at: '2001-01-01' }]
    restoreBackup(getSqlite(), next, files)
    expect(paths()[0]).not.toBe(original)
    expect(getSqlite().prepare('SELECT file_path FROM attachment_retention').pluck().all()).toEqual([original])
  })
})

describe('E157: contagens da recuperação', () => {
  for (const [mode, apply] of [['importar', restoreBackup], ['mesclar', mergeBackup]] as const) {
    it(mode + ' separa origens, campos, ausências e arquivos vazios sem devolver chaves privadas', () => {
      const source = new BackupBuilder()
        .task('t', 'Anexos').task('u', 'Também')
        .comment('c', 't', 'Nota')
        .attachment('a', 'c', 'presente.txt', 'Conteúdo')
        .attachment('b', 'c', 'ausente.txt', 'Ausente')
        .attachment('z', 'c', 'vazio.txt', '')
        .build()
      const payload = parseBackup(JSON.stringify({ ...source, omittedAttachments: 3 }))
      delete payload.files!.b
      for (const task of payload.tables.tasks) task['marcador-privado'] = 'Dado privado'
      const files = memoryFiles()
      const result = apply(getSqlite(), payload, files)
      expect(result.warnings).toEqual({ sourceOmissions: 3, missingAttachments: 1, ignoredColumns: 1 })
      expect(JSON.stringify(result)).not.toContain('privado')
      expect([...files.files.values()].map(data => data.toString()).sort()).toEqual(['', 'Conteúdo'])
      expect(getSqlite().prepare('SELECT id FROM attachments ORDER BY id').pluck().all()).toEqual(['a', 'z'])
      expect(getSqlite().pragma('foreign_key_check')).toEqual([])
      if ('summary' in result) {
        expect(result.summary).toMatchObject({ tasks: 2, comments: 1, attachments: 2, skipped: 1 })
        const repeat = mergeBackup(getSqlite(), payload, files)
        expect(repeat.warnings).toMatchObject({ sourceOmissions: 3, missingAttachments: 0 })
        expect(repeat.summary).toMatchObject({ tasks: 0, comments: 0, attachments: 0, skipped: 6 })
        expect(files.files.size).toBe(2)
      }
    })
  }

  it('mesclar ignora um comentário excluído sem atribuir a ele uma nova ausência', () => {
    const payload = parseBackup(new BackupBuilder()
      .task('t', 'Tarefa')
      .comment('c', 't', 'Nota', { deleted_at: '2025-01-01' })
      .attachment('a', 'c', 'ausente.txt', 'Ausente')
      .toJSON())
    delete payload.files!.a
    const result = mergeBackup(getSqlite(), payload, memoryFiles())
    expect(result.summary).toMatchObject({ attachments: 0, skipped: 1 })
    expect(result.warnings.missingAttachments).toBe(0)
  })
})
