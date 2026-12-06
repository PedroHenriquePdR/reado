import { describe, expect, it } from 'vitest'
import {
  makeLabel,
  makeProject,
  makeSection,
  makeTask as task
} from '@shared/testing/factories'
import { searchAll } from './search'

const projects = [makeProject({ id: 'p1', name: 'Trabalho', color: 'blue' })]

const labels = [makeLabel({ id: 'l1', name: 'urgente', color: 'red' })]

const sections = [makeSection({ id: 's1', projectId: 'p1', name: 'Reuniões' })]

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

describe('busca sem o nome sintético da Caixa de entrada (E32.9)', () => {
  it('"caixa" não acha toda tarefa da Caixa de entrada', () => {
    const results = searchAll('caixa', { tasks, projects, sections, labels })
    expect(results.filter((result) => result.type === 'task' && result.subtitle === 'Caixa de entrada')).toEqual([])
  })
})

describe('busca em comentários (E19c)', () => {
  it('acha a tarefa pelo comentário, com o trecho, depois das que batem no título', () => {
    const tasks = [
      task({ id: 'by-title', content: 'Planejar café da manhã' }),
      task({ id: 'by-comment', content: 'Reunião de sexta' })
    ]
    const results = searchAll('cafe', {
      tasks,
      projects: [],
      sections: [],
      labels: [],
      commentMatches: new Map([['by-comment', '…levar o café para a equipe…']])
    })
    expect(results.map((result) => (result.type === 'task' ? result.task.id : result.type))).toEqual(['by-title', 'by-comment'])
    expect(results[1]).toMatchObject({ type: 'task', commentSnippet: '…levar o café para a equipe…' })
  })
})
