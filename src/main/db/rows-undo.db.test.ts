import { describe, expect, it } from 'vitest'
import { redo, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { getSqlite } from './database'
import { createFilter, deleteFilter, getFilter, listFilters, reorderFilters, updateFilter } from './filters'
import { createProject } from './projects'
import { archiveProject } from './archive'
import { createReminder, deleteReminder, listDueReminders, listReminders, markReminderFired } from './reminders'
import { createTask, createTasks, getTask } from './tasks'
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

  it('E153: não cria um modelo de um projeto já arquivado em outra janela', () => {
    const project = createProject({ name: 'Roteiro' })
    createTask({ projectId: project.id, content: 'Preparar' })
    archiveProject(project.id)
    expect(() => createTemplateFromProject({ projectId: project.id, name: 'Modelo' })).toThrow('Projeto não encontrado')
    expect(listTemplates()).toEqual([])
    undo()
    expect(createTemplateFromProject({ projectId: project.id, name: 'Modelo' }).taskCount).toBe(1)
  })

  it('E153: excluir um modelo já removido mantém o passo anterior', () => {
    const project = createProject({ name: 'Roteiro' })
    const template = createTemplateFromProject({ projectId: project.id, name: 'Modelo' })
    deleteTemplate(template.id)
    expect(() => deleteTemplate(template.id)).toThrow('Template não encontrado')
    undo()
    expect(listTemplates().map(row => row.id)).toEqual([template.id])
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

describe('E147: a criação inclui os lembretes', () => {
  const dueDatetime = '2032-02-11T13:00:00.000Z'
  const fixed = { remindAt: '2032-02-11T11:45:00.000Z' }
  const lead = { relativeMinutes: 60 }
  const input = { content: 'Reunião', dueDatetime, reminders: [fixed, lead] }

  it('desfaz lembretes fixos e relativos em um passo e mantém os ids ao refazer', () => {
    const { id } = createTask(input)
    const saved = listReminders(id)
    expect(saved).toMatchObject([fixed, { ...lead, remindAt: '2032-02-11T12:00:00.000Z' }])
    undo()
    expect(getTask(id)).toBeNull()
    expect(listReminders(id)).toEqual([])
    redo()
    expect(getTask(id)?.dueDatetime).toBe(dueDatetime)
    expect(listReminders(id)).toEqual(saved)
  })

  it('uma tarefa sem hora no meio do lote não grava nem a primeira linha', () => {
    const rows = () => ['tasks', 'reminders', 'change_log'].map(table =>
      getSqlite().prepare('SELECT count(*) AS n FROM ' + table).get()
    )
    const before = rows()
    expect(() => createTasks([input, { content: 'Sem hora', reminders: [fixed, lead] }, input])).toThrow(/com hora/)
    expect(rows()).toEqual(before)
  })
})

it('E147: refazer a criação não dispara de novo um aviso já mostrado', () => {
  const [task] = createTasks([{
    content: 'Conferir',
    dueDatetime: '2032-02-11T13:00:00.000Z',
    reminders: [{ remindAt: '2032-02-11T11:45:00.000Z' }, { relativeMinutes: 60 }]
  }])
  const [first, second] = listReminders(task.id)
  const at = new Date('2032-02-11T12:30:00.000Z')
  markReminderFired(first.id, at.toISOString())
  expect(listDueReminders(at).map(row => row.id)).toEqual([second.id])
  undo()
  expect(listDueReminders(at)).toEqual([])
  redo()
  expect(listDueReminders(at).map(row => row.id)).toEqual([second.id])
  expect(listReminders(task.id)[0].firedAt).toBe(at.toISOString())
})

it('E147: o lembrete avulso também preserva o disparo ao refazer', () => {
  const { id } = createTask({ content: 'Conferência' })
  const at = '2032-04-11T12:00:00.000Z'
  const item = createReminder({ taskId: id, remindAt: at })
  markReminderFired(item.id, at)
  undo()
  expect(listReminders(id)).toEqual([])
  redo()
  expect(listDueReminders(new Date(at))).toEqual([])
  expect(listReminders(id)[0].firedAt).toBe(at)
})
