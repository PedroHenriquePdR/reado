import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { applyMigrations } from './database'
import { createTask, duplicateTask, getTask, updateTask } from './tasks'

useTestDatabase()

/** Plan E43a: a duration in minutes (1–1,439), with or without a date. */
describe('duração da tarefa (E43)', () => {
  it('cria, muda e remove, com desfazer; vale sem data', () => {
    const task = createTask({ content: 'Escrever', durationAmount: 90, durationUnit: 'minute' })
    expect(task).toMatchObject({ durationAmount: 90, durationUnit: 'minute', dueDate: null })
    expect(updateTask({ id: task.id, durationAmount: 30, durationUnit: 'minute' }).durationAmount).toBe(30)
    undo()
    expect(getTask(task.id)?.durationAmount).toBe(90)
    // Removing the date keeps the duration (doc of the original).
    updateTask({ id: task.id, dueDate: '2026-12-10' })
    expect(updateTask({ id: task.id, dueDate: null }).durationAmount).toBe(90)
    expect(updateTask({ id: task.id, durationAmount: null }).durationAmount).toBeNull()
  })

  it('limites do original: de 1 a 1.439 minutos', () => {
    expect(() => createTask({ content: 'X', durationAmount: 0, durationUnit: 'minute' })).toThrow()
    expect(() => createTask({ content: 'X', durationAmount: 1_440, durationUnit: 'minute' })).toThrow()
    expect(createTask({ content: 'Y', durationAmount: 1_439, durationUnit: 'minute' }).durationAmount).toBe(1_439)
  })

  it('duplicar copia a duração', () => {
    const task = createTask({ content: 'Reunião', durationAmount: 45, durationUnit: 'minute' })
    expect(duplicateTask(task.id)).toMatchObject({ durationAmount: 45, durationUnit: 'minute' })
  })

  it('a migração v16 acrescenta a duração vazia', () => {
    const legacy = new Database(':memory:')
    applyMigrations(legacy, ':memory:', 15)
    legacy.prepare("INSERT INTO tasks (id, content, created_at, updated_at) VALUES ('t', 'T', 'x', 'x')").run()
    applyMigrations(legacy, ':memory:')
    expect(legacy.prepare("SELECT duration_amount, duration_unit FROM tasks WHERE id = 't'").get()).toEqual({
      duration_amount: null,
      duration_unit: null
    })
    legacy.close()
  })
})
