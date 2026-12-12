import { describe, expect, it } from 'vitest'
import { addDays, formatDateKey, startOfDay } from '@shared/date'
import { undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { getSqlite } from './database'
import { updateSettings } from './settings'
import { bulkTasks, createTask, createTasks, duplicateTask, getTask, listTasks, toggleTask } from './tasks'

useTestDatabase()

const day = (offset: number): string => formatDateKey(addDays(startOfDay(new Date()), offset))
const completions = (taskId: string): number =>
  (getSqlite().prepare('SELECT COUNT(*) AS n FROM task_completions WHERE task_id = ?').get(taskId) as { n: number }).n

describe('Adiar em lote (E40a)', () => {
  it('cada tarefa vai para a sua data, num passo de desfazer', () => {
    const overdue = createTask({ content: 'Atrasada', dueDate: day(-3) })
    const future = createTask({ content: 'Futura', dueDate: day(5) })
    const noDate = createTask({ content: 'Sem data' })
    const changes = bulkTasks({ action: 'postpone', ids: [overdue.id, future.id, noDate.id] })
    expect(changes.count).toBe(3)
    expect([getTask(overdue.id)?.dueDate, getTask(future.id)?.dueDate, getTask(noDate.id)?.dueDate]).toEqual([
      day(1),
      day(6),
      day(1)
    ])
    undo()
    expect([getTask(overdue.id)?.dueDate, getTask(future.id)?.dueDate, getTask(noDate.id)?.dueDate]).toEqual([
      day(-3),
      day(5),
      null
    ])
  })
})

describe('Concluir para sempre (E40b)', () => {
  it('conclui sem avançar, conta uma vez, e desfazer devolve a recorrente', () => {
    const task = createTask({ content: 'Remédio', dueDate: day(0), recurrence: 'FREQ=DAILY' })
    toggleTask({ id: task.id, completed: true, forever: true })
    expect(getTask(task.id)).toMatchObject({ isCompleted: true, dueDate: day(0) })
    expect(completions(task.id)).toBe(1)
    expect(undo().action).toBe('task.completeForever')
    expect(getTask(task.id)).toMatchObject({ isCompleted: false, isRecurring: true, dueDate: day(0) })
    expect(completions(task.id)).toBe(0)
  })
})

describe('Tarefa não concluível (E40c)', () => {
  it('recusa concluir, inclusive em lote; recorrente não avança', () => {
    const idea = createTask({ content: '* Ideias' })
    const recurring = createTask({ content: '* Revisão', dueDate: day(0), recurrence: 'FREQ=DAILY' })
    const normal = createTask({ content: 'Normal' })
    expect(() => toggleTask({ id: idea.id, completed: true })).toThrow(expect.objectContaining({ code: 'task.uncompletable' }))
    expect(() => toggleTask({ id: recurring.id, completed: true })).toThrow(
      expect.objectContaining({ code: 'task.uncompletable' })
    )
    expect(getTask(recurring.id)?.dueDate).toBe(day(0))
    expect(bulkTasks({ action: 'complete', ids: [idea.id, normal.id], completed: true }).count).toBe(1)
    expect([getTask(idea.id)?.isCompleted, getTask(normal.id)?.isCompleted]).toEqual([false, true])
  })
})

describe('Duplicar leva só as subtarefas ativas (E40d)', () => {
  it('a concluída fica de fora', () => {
    const parent = createTask({ content: 'Mudança' })
    createTask({ content: 'Caixas', parentId: parent.id })
    const done = createTask({ content: 'Orçamento', parentId: parent.id })
    toggleTask({ id: done.id, completed: true })
    const copy = duplicateTask(parent.id)
    const children = listTasks().filter((task) => task.parentId === copy.id)
    expect(children.map((task) => task.content)).toEqual(['Caixas'])
  })
})

describe('Reabrir subtarefas da recorrente é uma preferência (E40g, decisão 21)', () => {
  it('ligada por padrão reabre; desligada deixa como está', () => {
    const run = (): boolean | undefined => {
      const parent = createTask({ content: 'Faxina', dueDate: day(0), recurrence: 'FREQ=WEEKLY' })
      const child = createTask({ content: 'Banheiro', parentId: parent.id })
      toggleTask({ id: child.id, completed: true })
      toggleTask({ id: parent.id, completed: true })
      return getTask(child.id)?.isCompleted
    }
    expect(run()).toBe(false)
    updateSettings({ resetRecurringSubtasks: false })
    expect(run()).toBe(true)
  })
})

describe('Colar várias linhas cria tudo num passo (E40f)', () => {
  it('5 tarefas, 1 desfazer', () => {
    const before = listTasks().length
    const created = createTasks(['Pão', 'Leite', 'Café', 'Ovos', 'Frutas'].map((content) => ({ content, labelNames: ['mercado'] })))
    expect(created.map((task) => task.content)).toEqual(['Pão', 'Leite', 'Café', 'Ovos', 'Frutas'])
    expect(listTasks()).toHaveLength(before + 5)
    undo()
    expect(listTasks()).toHaveLength(before)
  })
})
