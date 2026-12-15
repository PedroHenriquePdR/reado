import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { localIso } from '@shared/testing/clock'
import { redo, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { archiveTasks } from './archive'
import { buildBackup, mergeBackup, parseBackup, restoreBackup, type FileStore } from './backup-core'
import { listRecurringCompletedOn, productivityStats } from './completions'
import { backfillCompletionsFromJournal, backfillCompletionsFromTasks } from './completions-backfill'
import { applyMigrations, closeDatabase, getSqlite, initDatabase } from './database'
import { bulkTasks, createTask, deleteTask, getTask, getTaskSnapshot, toggleTask, updateTask } from './tasks'

/** The migration chain is slow on the Windows CI runner (5.6 s and more): an explicit budget (plan E98). */
const MIGRATION_CHAIN_TIMEOUT = 30_000

useTestDatabase()

const temporaryFolders: string[] = []
afterAll(() => {
  for (const folder of temporaryFolders) rmSync(folder, { recursive: true, force: true })
})

/** Fixes "now" at Friday 4 Dec 2026, local wall clock. */
function at(hour: number, minute = 0, day = 4): void {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(localIso(2026, 12, day, hour, minute)))
}

afterEach(() => {
  vi.useRealTimers()
})

interface StoredCompletion {
  id: string
  task_id: string
  content: string
  priority: number
  is_recurring: number
  completed_at: string
  completed_day: string
}

function completions(taskId?: string): StoredCompletion[] {
  const connection = getSqlite()
  return (
    taskId
      ? connection
          .prepare('SELECT * FROM task_completions WHERE task_id = ? ORDER BY completed_at, id')
          .all(taskId)
      : connection.prepare('SELECT * FROM task_completions ORDER BY completed_at, id').all()
  ) as StoredCompletion[]
}

function journalSize(): number {
  return (getSqlite().prepare('SELECT COUNT(*) AS n FROM change_log').get() as { n: number }).n
}

function memoryFiles(): FileStore {
  const files = new Map<string, Buffer>()
  return {
    attachmentsDirectory: '/attachments',
    writeFile: (path, data) => files.set(path, data),
    removeFile: (path) => files.delete(path)
  }
}

/** A backup of the current database as an app before v10 wrote it. */
function backupWithoutCompletions(): string {
  const backup = buildBackup(getSqlite(), { appVersion: '0.3.1', readAttachment: () => null })
  const tables = { ...backup.tables }
  delete tables.task_completions
  return JSON.stringify({ ...backup, schemaVersion: 9, tables })
}

describe('registro de conclusões (E7)', () => {
  it('concluir e reabrir gravam e removem a conclusão; desfazer e refazer acompanham', () => {
    at(10)
    const task = createTask({ content: 'Pagar conta', priority: 1 })
    toggleTask({ id: task.id, completed: true })
    expect(completions(task.id)).toHaveLength(1)
    expect(productivityStats()).toMatchObject({ totalCompleted: 1, points: 4 })

    undo()
    expect(completions(task.id)).toHaveLength(0)
    redo()
    expect(completions(task.id)).toHaveLength(1)

    toggleTask({ id: task.id, completed: false })
    expect(completions(task.id)).toHaveLength(0)
    undo()
    expect(getTask(task.id)?.isCompleted).toBe(true)
    expect(completions(task.id)).toHaveLength(1)
  })

  it('recorrente concluída duas vezes conta duas vezes; o desfazer tira só a última', () => {
    at(10)
    const task = createTask({
      content: 'Remédio',
      dueDate: '2026-12-04',
      recurrence: 'FREQ=DAILY',
      priority: 2
    })
    toggleTask({ id: task.id, completed: true })
    at(10, 5)
    toggleTask({ id: task.id, completed: true })

    const recorded = completions(task.id)
    expect(recorded).toHaveLength(2)
    expect(new Set(recorded.map((row) => row.id)).size).toBe(2)
    expect(recorded.every((row) => row.is_recurring === 1)).toBe(true)
    expect(getTask(task.id)).toMatchObject({ isCompleted: false, dueDate: '2026-12-06' })
    expect(productivityStats()).toMatchObject({ totalCompleted: 2, points: 6 })
    expect(listRecurringCompletedOn('2026-12-04')).toHaveLength(2)

    undo()
    expect(completions(task.id)).toHaveLength(1)
    expect(getTask(task.id)?.dueDate).toBe('2026-12-05')
  })

  it('reabrir uma recorrente ativa não cria passo vazio no histórico (E7f)', () => {
    at(10)
    const task = createTask({ content: 'Diária', dueDate: '2026-12-04', recurrence: 'FREQ=DAILY' })
    toggleTask({ id: task.id, completed: true })
    const steps = journalSize()

    toggleTask({ id: task.id, completed: false })
    expect(journalSize()).toBe(steps)
    expect(completions(task.id)).toHaveLength(1)
  })

  it('arquivar ou excluir não mexe nas estatísticas (E7c)', () => {
    at(10)
    const archived = createTask({ content: 'Arquivar depois', priority: 1 })
    const deleted = createTask({ content: 'Excluir depois' })
    toggleTask({ id: archived.id, completed: true })
    toggleTask({ id: deleted.id, completed: true })
    const before = productivityStats()

    archiveTasks([archived.id])
    deleteTask(deleted.id)
    expect(productivityStats()).toEqual(before)
  })

  it('os pontos usam a prioridade do momento da conclusão', () => {
    at(10)
    const task = createTask({ content: 'Urgente', priority: 1 })
    toggleTask({ id: task.id, completed: true })
    updateTask({ id: task.id, priority: 4 })
    expect(productivityStats().points).toBe(4)
  })

  it('conclusão em lote grava uma linha por tarefa num passo só', () => {
    at(10)
    const ids = ['Um', 'Dois', 'Três'].map((content) => createTask({ content }).id)
    const steps = journalSize()

    bulkTasks({ action: 'complete', ids, completed: true })
    expect(completions()).toHaveLength(3)
    expect(journalSize()).toBe(steps + 1)

    undo()
    expect(completions()).toHaveLength(0)
    redo()
    expect(completions()).toHaveLength(3)
  })
})

describe('conclusões anteriores à tabela (E7a)', () => {
  // Runs the whole migration chain: past 5 s on the Windows CI runner (E98).
  it('a migração v10 preenche a partir das tarefas concluídas e do diário', () => {
    closeDatabase()
    const folder = mkdtempSync(join(tmpdir(), 'reado-completions-'))
    temporaryFolders.push(folder)
    const path = join(folder, 'reado.db')
    const raw = new Database(path)
    applyMigrations(raw, path, 9)
    const now = new Date().toISOString()
    const insertTask = raw.prepare(
      `INSERT INTO tasks (id, content, priority, is_completed, completed_at, deleted_at, is_recurring, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    insertTask.run('feita', 'Feita', 1, 1, '2026-11-30T13:00:00.000Z', null, 0, now, now)
    insertTask.run('excluida', 'Excluída', 4, 1, '2026-11-29T13:00:00.000Z', now, 0, now, now)
    insertTask.run('aberta', 'Aberta', 4, 0, null, null, 0, now, now)
    insertTask.run('diaria', 'Diária', 2, 0, null, null, 1, now, now)
    raw
      .prepare(
        `INSERT INTO change_log (id, entity_type, entity_id, operation, payload, created_at, undoable, action, seq)
         VALUES ('avanco', 'task', 'diaria', 'update', ?, '2026-12-01T12:00:00.000Z', 1, 'task.advanceRecurrence', 1)`
      )
      .run(
        JSON.stringify({
          undoable: true,
          action: 'update',
          label: 'Avançar recorrência',
          before: [{ id: 'diaria', content: 'Diária', priority: 2, projectId: null, dueDate: '2026-12-01' }],
          after: [{ id: 'diaria', content: 'Diária', priority: 2, projectId: null, dueDate: '2026-12-02' }]
        })
      )
    raw.close()

    initDatabase(path)
    const rows = completions()
    expect(rows.map((row) => row.id).sort()).toEqual([
      'log:avanco',
      'task:excluida:2026-11-29T13:00:00.000Z',
      'task:feita:2026-11-30T13:00:00.000Z'
    ])
    expect(rows.find((row) => row.id === 'log:avanco')).toMatchObject({
      task_id: 'diaria',
      content: 'Diária',
      priority: 2,
      is_recurring: 1
    })
    expect(productivityStats()).toMatchObject({ totalCompleted: 3, points: 4 + 1 + 3 })
  }, MIGRATION_CHAIN_TIMEOUT)

  it('repetir o backfill não duplica conclusões gravadas depois da migração', () => {
    at(10)
    const task = createTask({ content: 'Ao vivo' })
    toggleTask({ id: task.id, completed: true })

    backfillCompletionsFromTasks(getSqlite())
    expect(completions(task.id)).toHaveLength(1)
  })

  it('mesclar backup antigo preenche as tarefas novas sem duplicar as daqui', () => {
    at(10)
    const imported = createTask({ content: 'Do outro computador' })
    toggleTask({ id: imported.id, completed: true })
    const json = backupWithoutCompletions()

    closeDatabase()
    initDatabase(':memory:')
    const local = createTask({ content: 'Daqui' })
    toggleTask({ id: local.id, completed: true })
    mergeBackup(getSqlite(), parseBackup(json), memoryFiles())

    expect(completions(local.id)).toHaveLength(1)
    expect(completions(imported.id)).toHaveLength(1)
  })

  it('restaurar backup antigo gera as conclusões; backup novo traz as próprias', () => {
    at(10)
    const recurring = createTask({ content: 'Semanal', dueDate: '2026-12-04', recurrence: 'FREQ=WEEKLY' })
    const plain = createTask({ content: 'Simples' })
    toggleTask({ id: recurring.id, completed: true })
    toggleTask({ id: plain.id, completed: true })
    const current = JSON.stringify(
      buildBackup(getSqlite(), { appVersion: '0.4.0', readAttachment: () => null })
    )
    const old = backupWithoutCompletions()

    restoreBackup(getSqlite(), parseBackup(current), memoryFiles())
    expect(completions()).toHaveLength(2)

    // Format before v10: only the task still completed can be rebuilt.
    restoreBackup(getSqlite(), parseBackup(old), memoryFiles())
    expect(completions().map((row) => row.task_id)).toEqual([plain.id])
  })

  it('desfazer entradas antigas (sem conclusões no payload) remove a linha do backfill', () => {
    at(10)
    const plain = createTask({ content: 'Antiga' })
    const recurring = createTask({
      content: 'Antiga recorrente',
      dueDate: '2026-12-04',
      recurrence: 'FREQ=DAILY'
    })
    toggleTask({ id: plain.id, completed: true })
    at(11)
    toggleTask({ id: recurring.id, completed: true })

    // As v0.3.x left them: payloads without `completions`, rows rebuilt by
    // the migration backfill.
    const connection = getSqlite()
    connection.prepare("UPDATE change_log SET payload = json_remove(payload, '$.completions')").run()
    connection.prepare('DELETE FROM task_completions').run()
    backfillCompletionsFromTasks(connection)
    backfillCompletionsFromJournal(connection)
    expect(completions()).toHaveLength(2)

    undo()
    expect(completions(recurring.id)).toHaveLength(0)
    expect(getTask(recurring.id)?.dueDate).toBe('2026-12-04')
    undo()
    expect(completions(plain.id)).toHaveLength(0)
    expect(getTask(plain.id)?.isCompleted).toBe(false)

    redo()
    redo()
    const advance = connection
      .prepare("SELECT id FROM change_log WHERE action = 'task.advanceRecurrence'")
      .get() as { id: string }
    expect(completions().map((row) => row.id).sort()).toEqual(
      [`log:${advance.id}`, `task:${plain.id}:${getTask(plain.id)?.completedAt}`].sort()
    )
  })
})

it('E133: 501 conclusões com série e subtarefa se desfazem juntas, inclusive após uma falha no fim', () => {
  at(10)
  const db = getSqlite()
  const stamp = new Date().toISOString()
  const insert = db.prepare('INSERT INTO tasks (id, content, priority, created_at, updated_at) VALUES (?, ?, 4, ?, ?)')
  const ids = Array.from({ length: 499 }, (_, index) => 'avulsa-' + index)
  db.transaction(() => {
    for (const id of [...ids, 'recusar']) insert.run(id, id, stamp, stamp)
  })()
  const series = createTask({ content: 'Encontro', dueDate: '2026-12-04', recurrence: 'FREQ=DAILY;COUNT=3' })
  const child = createTask({ content: 'Pauta', parentId: series.id })
  ids.push(series.id, child.id)
  db.exec(`CREATE TRIGGER fail_at_end BEFORE INSERT ON task_completions
    WHEN NEW.task_id = 'recusar' AND (SELECT COUNT(*) FROM task_completions) = 501
    BEGIN SELECT RAISE(ABORT, 'falha depois de 501'); END`)
  const steps = journalSize()
  const complete = (selected: string[]) => bulkTasks({ action: 'complete', ids: selected, completed: true })
  const finished = () => db.prepare('SELECT COUNT(*) AS n FROM tasks WHERE is_completed = 1').get()
  const checkBefore = () => {
    expect(finished()).toEqual({ n: 0 })
    expect(completions()).toHaveLength(0)
    expect(getTask(series.id)).toMatchObject({ isCompleted: false, dueDate: '2026-12-04', recurrence: 'FREQ=DAILY;COUNT=3' })
    expect(getTask(child.id)).toMatchObject({ isCompleted: false, parentId: series.id })
  }
  const checkAfter = () => {
    expect(finished()).toEqual({ n: 500 })
    const records = completions()
    expect(records).toHaveLength(501)
    expect(new Set(records.map(row => row.task_id))).toEqual(new Set(ids))
    expect(getTask(series.id)).toMatchObject({ isCompleted: false, dueDate: '2026-12-05', recurrence: 'FREQ=DAILY;COUNT=2' })
    expect(getTask(child.id)).toMatchObject({ isCompleted: true, parentId: series.id })
    expect(getTask('recusar')?.isCompleted).toBe(false)
  }
  expect(() => complete([...ids, 'recusar'])).toThrow('falha depois de 501')
  expect(journalSize()).toBe(steps)
  checkBefore()
  expect(complete(ids).count).toBe(501)
  expect(journalSize()).toBe(steps + 1)
  checkAfter()
  expect(undo()).toMatchObject({ performed: true, action: 'task.complete' })
  checkBefore()
  expect(redo()).toMatchObject({ performed: true, action: 'task.complete' })
  checkAfter()
}, 30_000)

describe('E133: consultas da tarefa e de suas etiquetas', () => {
  it('prepara as leituras uma vez por banco sem guardar resultados', () => {
    const db = getSqlite()
    db.exec(`
      INSERT INTO tasks (id, content, created_at, updated_at) VALUES ('a','A','2026-01-01','2026-01-01'), ('b','B','2026-01-01','2026-01-01');
      INSERT INTO labels (id, name, created_at, updated_at) VALUES ('x','X','2026-01-01','2026-01-01'), ('y','Y','2026-01-01','2026-01-01');
      INSERT INTO task_labels (task_id, label_id) VALUES ('a','x'), ('b','y');
    `)
    const prepare = vi.spyOn(db, 'prepare')
    try {
      for (let i = 0; i < 25; i++) {
        expect(getTask('a')?.labelIds).toEqual(['x'])
        expect(getTaskSnapshot('b')?.labelIds).toEqual(['y'])
      }
      expect(prepare.mock.calls.length).toBeLessThanOrEqual(2)
    } finally {
      prepare.mockRestore()
    }
    expect(() => db.transaction(() => {
      db.exec("UPDATE task_labels SET label_id='y' WHERE task_id='a'")
      expect(getTask('a')?.labelIds).toEqual(['y'])
      expect(getTaskSnapshot('a')?.labelIds).toEqual(['y'])
      throw new Error('voltar')
    })()).toThrow('voltar')
    expect(getTask('a')?.labelIds).toEqual(['x'])
    expect(getTaskSnapshot('a')?.labelIds).toEqual(['x'])

    closeDatabase()
    initDatabase(':memory:')
    expect(getTask('a')).toBeNull()
    getSqlite().exec("INSERT INTO tasks (id, content, created_at, updated_at) VALUES ('a','Outro banco','2026-01-01','2026-01-01')")
    expect(getTask('a')).toMatchObject({ content: 'Outro banco', labelIds: [] })
    expect(getTaskSnapshot('a')).toMatchObject({ content: 'Outro banco', labelIds: [] })
  })

  it('mantém o instante original no histórico e a hora local só na leitura da interface', () => {
    const db = getSqlite()
    const task = createTask({ content: 'Horário' })
    const instant = '2026-01-05T23:23:11.456Z'
    db.prepare(`UPDATE tasks SET due_date = '2026-01-05', due_datetime = ?, due_local_time = '09:15:10.123'
      WHERE id = ?`).run(instant, task.id)
    expect(getTask(task.id)?.dueDatetime).toBe(new Date(2026, 0, 5, 9, 15, 10, 123).toISOString())
    expect(getTaskSnapshot(task.id)?.dueDatetime).toBe(instant)
    db.prepare("UPDATE tasks SET archived_at = '2026-01-02' WHERE id = ?").run(task.id)
    expect(getTask(task.id)?.content).toBe('Horário')
    expect(getTaskSnapshot(task.id)?.archivedAt).toBe('2026-01-02')
    db.prepare("UPDATE tasks SET deleted_at = '' WHERE id = ?").run(task.id)
    expect(getTask(task.id)).toBeNull()
    expect(getTaskSnapshot(task.id)?.deletedAt).toBe('')
  })
})
