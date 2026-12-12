import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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
    attachmentsDirectory: '/attachments',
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
    // join: the restore builds the path with the platform separator (\ on Windows).
    expect([...files.files.keys()]).toEqual([join('/attachments', `a-${task.id}-nota.txt`)])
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
    expect(result.warnings.some((warning) => warning.includes('DROP TABLE'))).toBe(true)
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
    const { BackupBuilder } = await import('../../shared/testing/backup-builder')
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
