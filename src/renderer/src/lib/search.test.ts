import { describe, expect, it } from 'vitest'
import type { Label, Project, Section, Task } from '@shared/types'
import { searchAll } from './search'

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

const sections: Section[] = [
  {
    id: 's1',
    projectId: 'p1',
    name: 'Reuniões',
    sectionOrder: 1,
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

const tasks = [
  task({ id: 't1', content: 'Preparar apresentação', projectId: 'p1', labelIds: ['l1'] }),
  task({ id: 't2', content: 'Comprar café', description: 'Também comprar filtro' }),
  task({ id: 't3', content: 'Arquivar contrato', isCompleted: true })
]

describe('searchAll', () => {
  it('encontra tarefas pelo conteúdo', () => {
    const results = searchAll('apresentação', { tasks, projects, sections, labels })
    expect(results[0]?.type).toBe('task')
    if (results[0]?.type === 'task') {
      expect(results[0].task.id).toBe('t1')
      expect(results[0].subtitle).toBe('Trabalho')
    }
  })

  it('encontra pela descrição', () => {
    const results = searchAll('filtro', { tasks, projects, sections, labels })
    expect(results.some((result) => result.type === 'task' && result.task.id === 't2')).toBe(true)
  })

  it('encontra projetos, etiquetas e seções', () => {
    const project = searchAll('trabalho', { tasks, projects, sections, labels })
    expect(project.some((result) => result.type === 'project')).toBe(true)
    const label = searchAll('urgente', { tasks, projects, sections, labels })
    expect(label.some((result) => result.type === 'label')).toBe(true)
    const section = searchAll('reuniões', { tasks, projects, sections, labels })
    expect(section.some((result) => result.type === 'section')).toBe(true)
  })

  it('ignora acentos e caixa', () => {
    const results = searchAll('APRESENTACAO', { tasks, projects, sections, labels })
    expect(results.some((result) => result.type === 'task' && result.task.id === 't1')).toBe(true)
  })
})
