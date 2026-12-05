import { afterEach, describe, expect, it, vi } from 'vitest'
import { undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { archiveTasks } from './archive'
import { buildBackup, mergeBackup, parseBackup, restoreBackup, type FileStore } from './backup-core'
import { getSqlite, PRIORITY_REVIEW_CUTOFF_KEY } from './database'
import { listPriorityReview, resetPriorities } from './priority-review'
import { getSetting, setSetting } from './settings'
import { bulkTasks, createTask, deleteTask, getTask, toggleTask, updateTask } from './tasks'

useTestDatabase()

const BEFORE_FIX = '2026-11-01T12:00:00.000Z'
const CUTOFF = '2026-11-15T12:00:00.000Z'
const AFTER_FIX = '2026-12-01T12:00:00.000Z'

function at(iso: string): void {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(iso))
}

afterEach(() => {
  vi.useRealTimers()
})

function memoryFiles(): FileStore {
  const files = new Map<string, Buffer>()
  return {
    attachmentsDirectory: '/attachments',
    writeFile: (path, data) => files.set(path, data),
    removeFile: (path) => files.delete(path)
  }
}

function cutoff(): string | null {
  const raw = getSetting(PRIORITY_REVIEW_CUTOFF_KEY)
  return raw ? (JSON.parse(raw) as string) : null
}

function journalSize(): number {
  return (getSqlite().prepare('SELECT COUNT(*) AS n FROM change_log').get() as { n: number }).n
}

/** Backup as an app before v11 wrote it: older schema, no P1 mark. */
function olderBackup(): string {
  const backup = buildBackup(getSqlite(), { appVersion: '0.3.1', readAttachment: () => null })
  const settings = (backup.tables.settings ?? []).filter(
    (row) => row.key !== PRIORITY_REVIEW_CUTOFF_KEY
  )
  return JSON.stringify({
    ...backup,
    schemaVersion: 10,
    tables: { ...backup.tables, settings }
  })
}

describe('assistente de P1 (E29.3)', () => {
  it('lista só as P1 abertas de antes da correção que ninguém marcou como P1', () => {
    setSetting(PRIORITY_REVIEW_CUTOFF_KEY, CUTOFF)
    at(BEFORE_FIX)
    createTask({ content: 'Velha P1', priority: 1 })
    const completed = createTask({ content: 'Concluída P1', priority: 1 })
    const archived = createTask({ content: 'Arquivada P1', priority: 1 })
    const deleted = createTask({ content: 'Excluída P1', priority: 1 })
    createTask({ content: 'Velha P2', priority: 2 })
    const edited = createTask({ content: 'Editada para P1', priority: 4 })
    const bulk = createTask({ content: 'Lote para P1', priority: 3 })
    toggleTask({ id: completed.id, completed: true })
    archiveTasks([archived.id])
    deleteTask(deleted.id)
    updateTask({ id: edited.id, priority: 1 })
    bulkTasks({ action: 'priority', ids: [bulk.id], priority: 1 })

    at(AFTER_FIX)
    createTask({ content: 'Nova P1 escolhida', priority: 1 })

    const review = listPriorityReview()
    expect(review.candidates.map((task) => task.content)).toEqual(['Velha P1'])
    expect(review.cutoff).toBe(CUTOFF)
    expect(review.historyEntries).toBeGreaterThan(0)
  })

  it('edição desfeita para P1 não conta como escolha', () => {
    setSetting(PRIORITY_REVIEW_CUTOFF_KEY, CUTOFF)
    at(BEFORE_FIX)
    const task = createTask({ content: 'Voltou a P1', priority: 1 })
    updateTask({ id: task.id, priority: 2 })
    updateTask({ id: task.id, priority: 1 })
    expect(listPriorityReview().candidates).toHaveLength(0)
    undo()
    undo()
    expect(getTask(task.id)?.priority).toBe(1)
    expect(listPriorityReview().candidates.map((item) => item.id)).toEqual([task.id])
  })

  it('muda as escolhidas para P4 num passo só, desfazível', () => {
    setSetting(PRIORITY_REVIEW_CUTOFF_KEY, CUTOFF)
    at(BEFORE_FIX)
    const first = createTask({ content: 'Primeira', priority: 1 })
    const second = createTask({ content: 'Segunda', priority: 1 })
    const kept = createTask({ content: 'De propósito', priority: 1 })
    at(AFTER_FIX)
    const steps = journalSize()

    expect(resetPriorities([first.id, second.id])).toMatchObject({ count: 2 })
    expect(journalSize()).toBe(steps + 1)
    expect([first, second, kept].map((task) => getTask(task.id)?.priority)).toEqual([4, 4, 1])

    const undone = undo()
    expect(undone.action).toBe('task.priorityReview')
    expect([first, second].map((task) => getTask(task.id)?.priority)).toEqual([1, 1])
  })
})

describe('marco da correção (migração v11)', () => {
  it('banco novo nasce com o marco', () => {
    expect(cutoff()).not.toBeNull()
  })

  it('restaurar backup antigo marca agora: as tarefas dele entram na revisão', () => {
    setSetting(PRIORITY_REVIEW_CUTOFF_KEY, '2000-01-01T00:00:00.000Z')
    at(BEFORE_FIX)
    createTask({ content: 'Do backup antigo', priority: 1 })
    const json = olderBackup()

    at(AFTER_FIX)
    restoreBackup(getSqlite(), parseBackup(json), memoryFiles())
    expect(cutoff()).toBe(AFTER_FIX)
    expect(listPriorityReview().candidates.map((task) => task.content)).toEqual([
      'Do backup antigo'
    ])
  })

  it('restaurar backup novo traz o marco dele; mesclar backup antigo mantém o daqui', () => {
    setSetting(PRIORITY_REVIEW_CUTOFF_KEY, CUTOFF)
    const current = JSON.stringify(
      buildBackup(getSqlite(), { appVersion: '0.4.0', readAttachment: () => null })
    )
    setSetting(PRIORITY_REVIEW_CUTOFF_KEY, BEFORE_FIX)
    restoreBackup(getSqlite(), parseBackup(current), memoryFiles())
    expect(cutoff()).toBe(CUTOFF)

    const old = olderBackup()
    setSetting(PRIORITY_REVIEW_CUTOFF_KEY, AFTER_FIX)
    mergeBackup(getSqlite(), parseBackup(old), memoryFiles())
    expect(cutoff()).toBe(AFTER_FIX)
  })
})
