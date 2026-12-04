import { describe, expect, it } from 'vitest'
import type { Label, Project, Task } from '@shared/types'
import { runFilter, validateFilter } from './filter'

const NOW = new Date(2026, 11, 4, 10, 0, 0) // sexta, 4 dez 2026

const projects: Project[] = [
  {
    id: 'p1',
    name: 'Trabalho',
    color: 'blue',
    parentId: null,
    childOrder: 1,
    isFavorite: false,
    viewStyle: 'list',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z'
  }
]

const labels: Label[] = [
  {
    id: 'l1',
    name: 'urgente',
    color: 'red',
    isFavorite: false,
    labelOrder: 1,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z'
  }
]

function task(partial: Partial<Task> & Pick<Task, 'id' | 'content'>): Task {
  return {
    description: '',
    projectId: null,
    sectionId: null,
    parentId: null,
    priority: 1,
    dueDate: null,
    dueDatetime: null,
    dueTimezone: null,
    dueString: null,
    isRecurring: false,
    recurrence: null,
    childOrder: 1,
    isCompleted: false,
    completedAt: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    labelIds: [],
    ...partial
  }
}

const tasks: Task[] = [
  task({
    id: 't1',
    content: 'Preparar proposta',
    projectId: 'p1',
    labelIds: ['l1'],
    priority: 1,
    dueDate: '2026-12-04'
  }),
  task({ id: 't2', content: 'Comprar café', dueDate: '2026-12-03' }),
  task({ id: 't3', content: 'Ler livro', priority: 3 }),
  task({ id: 't4', content: 'Arquivar contrato', isCompleted: true })
]

const context = { tasks, projects, labels, now: NOW }

describe('filtros', () => {
  it('valida sintaxe', () => {
    expect(validateFilter('today & @urgente').valid).toBe(true)
    expect(validateFilter('(today | overdue) & !completed').valid).toBe(true)
    expect(validateFilter('today & (p1').valid).toBe(false)
  })

  it('combina predicados com E implícito e &', () => {
    const result = runFilter('today @urgente', context)
    expect(result.valid).toBe(true)
    expect(result.tasks.map((item) => item.id)).toEqual(['t1'])
  })

  it('aceita OU e parênteses', () => {
    const result = runFilter('(today | overdue) & !completed', context)
    expect(result.tasks.map((item) => item.id).sort()).toEqual(['t1', 't2'])
  })

  it('filtra por projeto, prioridade e ausência de data', () => {
    expect(runFilter('#Trabalho', context).tasks.map((item) => item.id)).toEqual(['t1'])
    expect(runFilter('p3', context).tasks.map((item) => item.id)).toEqual(['t3'])
    expect(runFilter('no date', context).tasks.map((item) => item.id)).toEqual(['t3', 't4'])
  })

  it('filtra por conclusão e busca textual', () => {
    expect(runFilter('completed', context).tasks.map((item) => item.id)).toEqual(['t4'])
    expect(runFilter('café', context).tasks.map((item) => item.id)).toEqual(['t2'])
  })

  it('retorna erro sem quebrar a UI', () => {
    const result = runFilter('today & (p1', context)
    expect(result.valid).toBe(false)
    expect(result.error).toBeTruthy()
    expect(result.tasks).toEqual([])
  })
})
