import { describe, expect, it } from 'vitest'
import type { Label, Project, Section, Task } from '@shared/types'
import {
  buildTaskTree,
  buildViewData,
  countInbox,
  countToday,
  countUpcoming,
  flattenTree
} from './selectors'

const NOW = new Date(2026, 11, 4, 10, 0, 0) // sexta, 4 dez 2026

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

const projects: Project[] = [
  {
    id: 'p1',
    name: 'Pessoal',
    color: 'blue',
    parentId: null,
    childOrder: 1,
    isFavorite: false,
    viewStyle: 'list',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z'
  }
]

const sections: Section[] = [
  {
    id: 's1',
    projectId: 'p1',
    name: 'Semana',
    sectionOrder: 1,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z'
  }
]

const labels: Label[] = [
  {
    id: 'l1',
    name: 'casa',
    color: 'green',
    isFavorite: false,
    labelOrder: 1,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z'
  }
]

const tasks: Task[] = [
  task({ id: 't1', content: 'Inbox aberta', childOrder: 1 }),
  task({
    id: 't2',
    content: 'Atrasada',
    dueDate: '2026-12-03',
    projectId: 'p1',
    sectionId: 's1',
    childOrder: 2
  }),
  task({
    id: 't3',
    content: 'Hoje',
    dueDate: '2026-12-04',
    projectId: 'p1',
    sectionId: 's1',
    childOrder: 3
  }),
  task({
    id: 't4',
    content: 'Amanhã',
    dueDate: '2026-12-05',
    childOrder: 4
  }),
  task({
    id: 't5',
    content: 'Concluída hoje',
    dueDate: '2026-12-04',
    isCompleted: true,
    completedAt: '2026-12-04T12:00:00.000Z',
    childOrder: 5
  }),
  task({
    id: 't6',
    content: 'Com etiqueta',
    labelIds: ['l1'],
    childOrder: 6
  })
]

const source = { tasks, projects, sections, labels, filters: [] }

describe('selectors', () => {
  it('mostra tarefas presas em ciclo de parentId sem recursão infinita', () => {
    const cyclic = [
      task({ id: 'a', content: 'A', parentId: 'b', childOrder: 1 }),
      task({ id: 'b', content: 'B', parentId: 'a', childOrder: 2 }),
      task({ id: 'c', content: 'C', parentId: 'a', childOrder: 3 }),
      task({ id: 'd', content: 'D', childOrder: 4 })
    ]
    const tree = buildTaskTree(cyclic)
    const ids = flattenTree(tree).map((node) => node.id)
    expect(ids.sort()).toEqual(['a', 'b', 'c', 'd'])
    expect(new Set(ids).size).toBe(4)
    expect(tree.map((node) => node.id)).toEqual(['d', 'a'])
  })

  it('conta inbox, hoje e em breve', () => {
    expect(countInbox(tasks)).toBe(3) // inbox aberta + amanhã + com etiqueta
    expect(countToday(tasks, NOW)).toBe(2) // atrasada + hoje
    expect(countUpcoming(tasks, NOW)).toBe(1) // amanhã
  })

  it('monta a caixa de entrada', () => {
    const view = buildViewData(source, { type: 'inbox' }, NOW)
    expect(view.title).toBe('Caixa de entrada')
    expect(view.totalOpen).toBe(3)
    expect(view.groups[0].tasks.map((item) => item.content)).toEqual([
      'Inbox aberta',
      'Amanhã',
      'Com etiqueta'
    ])
  })

  it('separa atrasadas de hoje', () => {
    const view = buildViewData(source, { type: 'today' }, NOW)
    expect(view.groups.map((group) => group.title)).toEqual(['Atrasadas', 'Hoje'])
    expect(view.completed).toHaveLength(1)
  })

  it('agrupa em breve por data', () => {
    const view = buildViewData(source, { type: 'upcoming' }, NOW)
    expect(view.groups).toHaveLength(1)
    expect(view.groups[0].title).toContain('Amanhã')
    expect(view.groups[0].tasks[0].content).toBe('Amanhã')
  })

  it('agrupa projeto por seção e mantém tarefas sem seção', () => {
    const view = buildViewData(source, { type: 'project', id: 'p1' }, NOW)
    expect(view.groups.map((group) => group.title)).toEqual(['Semana'])
    const projectTasks = view.groups.flatMap((group) => group.tasks)
    expect(projectTasks.map((item) => item.content)).toEqual(['Atrasada', 'Hoje'])
  })

  it('filtra por etiqueta', () => {
    const view = buildViewData(source, { type: 'label', id: 'l1' }, NOW)
    expect(view.title).toBe('@casa')
    expect(view.groups[0].tasks[0].content).toBe('Com etiqueta')
  })
})
