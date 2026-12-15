import { describe, expect, it, vi } from 'vitest'
import { getHistoryStatus, redo, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { getSqlite } from './database'
import { atomic } from './helpers'
import { resetPriorities } from './priority-review'
import { createProject } from './projects'
import { createReminder } from './reminders'
import { bulkTasks, createTask, getTask, moveTasks, reorderTasks } from './tasks'

// Fit one edit, but not its siblings. Keep serialization, pruning and SQLite real.
vi.mock('@shared/limits', async (importOriginal) => {
  const original = await importOriginal<typeof import('@shared/limits')>()
  return { ...original, LIMITS: { ...original.LIMITS, historyPayload: 16 * 1024 } }
})

useTestDatabase()

function snapshot() {
  const tables = ['tasks', 'task_labels', 'reminders', 'task_completions', 'activity_log', 'change_log']
  return tables.map(table => getSqlite().prepare(`SELECT * FROM ${table} ORDER BY rowid`).all())
}

describe('limite do histórico de tarefas em lote (E133)', () => {
  it.each(['concluir', 'prioridade', 'excluir', 'mover', 'ordem', 'arrastar'] as const)(
    '%s recusa o passo inteiro antes de podar o histórico ou invalidar o refazer',
    action => {
      const projectId = createProject({ name: 'Destino' }).id
      const parent = createTask({ content: 'Grupo', labelNames: ['lote'] })
      const ids = [parent.id, ...['Um', 'Dois'].map(content => createTask({ content, parentId: parent.id }).id)]
      createReminder({ taskId: parent.id, remindAt: '2035-06-30T10:00:00.000Z' })
      const db = getSqlite()
      db.prepare('UPDATE tasks SET description = ?').run('x'.repeat(6500))
      const last = createTask({ content: 'Refazer' })
      db.prepare('UPDATE change_log SET seq = 99 WHERE seq = (SELECT MAX(seq) FROM change_log)').run()
      undo()
      expect(getHistoryStatus().canRedo).toBe(true)
      const before = snapshot()
      const run = () => {
        switch (action) {
          case 'concluir': return atomic(() => bulkTasks({ action: 'complete', ids, completed: true }))
          case 'prioridade': return bulkTasks({ action: 'priority', ids, priority: 1 })
          case 'excluir': return bulkTasks({ action: 'delete', ids: [parent.id] })
          case 'mover': return atomic(() => moveTasks({ ids: [parent.id], projectId }))
          case 'ordem': return reorderTasks({ items: ids.map((id, i) => ({ id, dayOrder: 9 + i })) })
          case 'arrastar': return atomic(() => reorderTasks({ items: [{ id: parent.id, projectId, childOrder: 7 }] }))
        }
      }
      expect(run).toThrow(expect.objectContaining({ code: 'task.undoLimit' }))
      expect(snapshot()).toEqual(before)
      expect(getHistoryStatus().canRedo).toBe(true)
      redo()
      expect(getTask(last.id)?.content).toBe(last.content)
    }
  )

  it('mantém o passo de um lote menor e a ação própria da revisão de prioridades', () => {
    const { id } = createTask({ content: 'Revisar', description: 'x'.repeat(6500) })
    const ids = [id]
    atomic(() => bulkTasks({ action: 'priority', ids, priority: 1 }))
    expect(getTask(id)?.priority).toBe(1)
    expect(undo().action).toBe('task.priority')
    expect(getTask(id)?.priority).toBe(4)
    redo()
    atomic(() => resetPriorities(ids))
    expect(getTask(id)?.priority).toBe(4)
    expect(undo().action).toBe('task.priorityReview')
    expect(getTask(id)?.priority).toBe(1)
  })
})
