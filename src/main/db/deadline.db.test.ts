import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { localIso } from '@shared/testing/clock'
import { getHistoryStatus, redo, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { applyMigrations } from './database'
import { bulkTasks, createTask, duplicateTask, getTask, updateTask } from './tasks'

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

describe('prazos em lote (E115)', () => {
  it('altera apenas as selecionadas, conserva a hora, a série e o dia e desfaz tudo junto', () => {
    const original = {
      dueDate: '2026-12-02', dueDatetime: localIso(2026, 12, 2, 15, 30),
      recurrence: 'FREQ=WEEKLY', deadline: '2026-12-05'
    }
    const parent = createTask({ content: 'Plano', ...original })
    const child = createTask({ content: 'Parte', parentId: parent.id })
    const other = createTask({ content: 'Outra' })
    const ids = [parent.id, other.id]
    const deadline = '2026-12-25'
    expect(bulkTasks({ action: 'deadline', ids, deadline }).count).toBe(2)
    expect(getTask(parent.id)).toMatchObject({ ...original, deadline })
    expect(getTask(child.id)?.deadline).toBeNull()
    expect(getTask(other.id)).toMatchObject({ deadline, dueDate: null })
    undo()
    expect(getTask(parent.id)).toMatchObject(original)
    expect(getTask(other.id)?.deadline).toBeNull()
    redo()
    expect(getTask(parent.id)).toMatchObject({ ...original, deadline })
    expect(getTask(other.id)?.deadline).toBe(deadline)
    expect(bulkTasks({ action: 'deadline', ids, deadline: null }).count).toBe(2)
    expect(getTask(parent.id)).toMatchObject({ ...original, deadline: null })
    expect(getTask(other.id)?.deadline).toBeNull()
    undo()
    expect(getTask(parent.id)?.deadline).toBe(deadline)
    expect(getTask(other.id)?.deadline).toBe(deadline)
  })

  it('recusa hora e dia inexistente no prazo sem mudar nenhuma das selecionadas', () => {
    const tasks = [createTask({ content: 'Uma' }), createTask({ content: 'Duas' })]
    const ids = tasks.map((task) => task.id)
    expect(() => bulkTasks({ action: 'deadline', ids, deadline: '2026-12-20T12:00' })).toThrow()
    expect(() => bulkTasks({ action: 'deadline', ids, deadline: '2027-02-29' })).toThrow()
    for (const id of ids) expect(getTask(id)?.deadline).toBeNull()
  })
})

it('E115: ignorar prazos repetidos preserva o histórico e o refazer', () => {
  const a = createTask({ content: 'Um', deadline: '2026-12-20' })
  const b = createTask({ content: 'Dois' })
  updateTask({ id: b.id, priority: 1 })
  undo()
  const status = getHistoryStatus()
  expect(status.canRedo).toBe(true)
  expect(bulkTasks({ action: 'deadline', ids: [a.id], deadline: a.deadline }).count).toBe(0)
  expect(bulkTasks({ action: 'deadline', ids: [b.id], deadline: null }).count).toBe(0)
  expect(getHistoryStatus()).toEqual(status)
  redo()
  expect(getTask(b.id)?.priority).toBe(1)
  expect(bulkTasks({ action: 'deadline', ids: [a.id, b.id], deadline: a.deadline }).count).toBe(1)
  undo()
  expect(getTask(b.id)?.deadline).toBeNull()
  expect(getTask(a.id)?.deadline).toBe(a.deadline)
})
