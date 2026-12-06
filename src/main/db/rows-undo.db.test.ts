import { describe, expect, it } from 'vitest'
import { redo, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { getSqlite } from './database'
import { createFilter, deleteFilter, getFilter, listFilters, reorderFilters, updateFilter } from './filters'
import { createProject } from './projects'
import { createReminder, deleteReminder, listReminders } from './reminders'
import { createTask } from './tasks'
import { createTemplateFromProject, deleteTemplate, listTemplates } from './templates'

useTestDatabase()

const lastAction = (): string =>
  (getSqlite().prepare('SELECT action FROM change_log WHERE undoable = 1 ORDER BY seq DESC LIMIT 1').get() as { action: string }).action

/** Plan E24b and extras: filters, reminders and templates enter the undo history. */
describe('desfazer de filtros, lembretes e templates (E24)', () => {
  it('filtro: criar, editar, favoritar, reordenar e excluir', () => {
    const filter = createFilter({ name: 'Foco', query: 'hoje' })
    expect(lastAction()).toBe('filter.create')
    undo()
    expect(getFilter(filter.id)).toBeNull()
    redo()
    expect(getFilter(filter.id)?.name).toBe('Foco')

    updateFilter({ id: filter.id, query: 'p1', isFavorite: true })
    expect(lastAction()).toBe('filter.update')
    undo()
    expect(getFilter(filter.id)).toMatchObject({ query: 'hoje', isFavorite: false })

    const other = createFilter({ name: 'Outro', query: 'amanhã' })
    reorderFilters({ items: [{ id: other.id, filterOrder: 1 }, { id: filter.id, filterOrder: 2 }] })
    expect(lastAction()).toBe('filter.reorder')
    undo()
    expect(listFilters().map((item) => item.id)).toEqual([filter.id, other.id])

    deleteFilter(filter.id)
    expect(lastAction()).toBe('filter.delete')
    undo()
    expect(getFilter(filter.id)?.name).toBe('Foco')
  })

  it('lembrete: criar e excluir (exclusão lógica) se desfazem', () => {
    const task = createTask({ content: 'Ligar' })
    const reminder = createReminder({ taskId: task.id, remindAt: '2026-12-10T12:00:00.000Z' })
    expect(lastAction()).toBe('reminder.create')
    undo()
    expect(listReminders(task.id)).toEqual([])
    redo()
    expect(listReminders(task.id).map((item) => item.id)).toEqual([reminder.id])

    deleteReminder(reminder.id)
    expect(lastAction()).toBe('reminder.delete')
    expect(listReminders(task.id)).toEqual([])
    // Logical deletion: the row stays, marked.
    expect(getSqlite().prepare('SELECT deleted_at FROM reminders WHERE id = ?').get(reminder.id)).not.toEqual({ deleted_at: null })
    undo()
    expect(listReminders(task.id).map((item) => item.id)).toEqual([reminder.id])
  })

  it('template: salvar e excluir se desfazem', () => {
    const project = createProject({ name: 'Mudança' })
    const template = createTemplateFromProject({ projectId: project.id, name: 'Modelo' })
    expect(lastAction()).toBe('template.create')
    undo()
    expect(listTemplates()).toEqual([])
    redo()
    deleteTemplate(template.id)
    expect(lastAction()).toBe('template.delete')
    undo()
    expect(listTemplates().map((item) => item.name)).toEqual(['Modelo'])
  })
})
