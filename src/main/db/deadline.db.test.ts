import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { applyMigrations } from './database'
import { createTask, duplicateTask, getTask, updateTask } from './tasks'

useTestDatabase()

/** Plan E42a: a deadline is a day (AAAA-MM-DD), independent of the due date. */
describe('prazo da tarefa (E42)', () => {
  it('cria e muda o prazo, independente do vencimento, com desfazer', () => {
    const task = createTask({ content: 'Relatório', deadline: '2026-12-20', dueDate: '2026-12-10' })
    expect(task.deadline).toBe('2026-12-20')
    expect(task.dueDate).toBe('2026-12-10')

    const moved = updateTask({ id: task.id, deadline: '2026-12-22' })
    expect(moved.deadline).toBe('2026-12-22')
    expect(moved.dueDate).toBe('2026-12-10')
    undo()
    expect(getTask(task.id)?.deadline).toBe('2026-12-20')

    // Removing the date keeps the deadline, and the other way round.
    expect(updateTask({ id: task.id, dueDate: null }).deadline).toBe('2026-12-20')
    expect(updateTask({ id: task.id, deadline: null }).deadline).toBeNull()
  })

  it('prazo com hora é recusado, como no original', () => {
    expect(() => createTask({ content: 'X', deadline: '2026-12-20T10:00:00' })).toThrow()
    const task = createTask({ content: 'Y' })
    expect(() => updateTask({ id: task.id, deadline: '20/12/2026' })).toThrow()
  })

  it('duplicar copia o prazo', () => {
    const task = createTask({ content: 'Original', deadline: '2026-12-20' })
    expect(duplicateTask(task.id).deadline).toBe('2026-12-20')
  })

  it('a migração v15 acrescenta o prazo vazio às tarefas antigas', () => {
    const legacy = new Database(':memory:')
    applyMigrations(legacy, ':memory:', 14)
    legacy.prepare("INSERT INTO tasks (id, content, created_at, updated_at) VALUES ('t', 'T', 'x', 'x')").run()
    applyMigrations(legacy, ':memory:')
    expect(legacy.prepare("SELECT deadline FROM tasks WHERE id = 't'").get()).toEqual({ deadline: null })
    legacy.close()
  })
})
