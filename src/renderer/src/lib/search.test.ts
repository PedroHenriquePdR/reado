import { describe, expect, it } from 'vitest'
import {
  makeLabel,
  makeProject,
  makeSection,
  makeTask as task
} from '@shared/testing/factories'
import { looksLikeFilterQuery, recentSearches, rememberSearch, searchAll } from './search'

const projects = [makeProject({ id: 'p1', name: 'Trabalho', color: 'blue' })]

const labels = [makeLabel({ id: 'l1', name: 'urgente', color: 'red' })]

const sections = [makeSection({ id: 's1', projectId: 'p1', name: 'Reuniões' })]

const tasks = [
  task({ id: 't1', content: 'Preparar apresentação', projectId: 'p1', labelIds: ['l1'] }),
  task({ id: 't2', content: 'Comprar café', description: 'Também comprar filtro' }),
  task({ id: 't3', content: 'Arquivar contrato', isCompleted: true })
]

describe('searchAll', () => {
  it('distingue texto livre de uma consulta com prefixo já aceito pelo filtro (E131)', () => {
    for (const query of ['buscar: conta', 'Search: plan', 'q: livro', 'projeto: Sala', 'prazo   antes de: hoje', 'created after: yesterday']) {
      expect(looksLikeFilterQuery(query), query).toBe(true)
    }
    for (const query of ['q:', 'buscar:   ', 'search:', 'buscar café', 'Ir para Hoje', 'e-mail: conta', '09:15', 'https://example.invalid/', '№42']) {
      expect(looksLikeFilterQuery(query), query).toBe(false)
    }
  })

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

describe('Quick Find do original (E46)', () => {
  it('acha filtros salvos pelo nome', () => {
    const results = searchAll('foco', {
      tasks: [],
      projects: [],
      sections: [],
      labels: [],
      filters: [{ id: 'f1', name: 'Foco do dia', query: 'hoje', description: '', color: 'red', filterOrder: 1, isFavorite: false, createdAt: '', updatedAt: '' }]
    })
    expect(results).toEqual([{ type: 'filter', filter: expect.objectContaining({ id: 'f1' }) }])
  })

  it('reconhece a sintaxe de filtros', () => {
    expect(looksLikeFilterQuery('#Trabalho & p1')).toBe(true)
    expect(looksLikeFilterQuery('@casa')).toBe(true)
    expect(looksLikeFilterQuery('hoje | amanhã')).toBe(true)
    expect(looksLikeFilterQuery('!sem data')).toBe(true)
    expect(looksLikeFilterQuery('relatório mensal')).toBe(false)
  })

  it('guarda as 5 buscas mais recentes, sem repetir', () => {
    let saved = ''
    const store = { getItem: () => saved, setItem: (_key: string, value: string) => (saved = value) }
    for (const query of ['a', 'b', 'c', 'd', 'e', 'f', 'b']) rememberSearch(query, store)
    expect(recentSearches(store)).toEqual(['b', 'f', 'e', 'd', 'c'])
    rememberSearch('   ', store)
    expect(recentSearches(store)).toHaveLength(5)
  })
})

describe('busca em 10 mil tarefas (E46, perf)', () => {
  it('uma busca com os comentários em menos de 50 ms (o melhor de 5)', () => {
    const tasks = Array.from({ length: 10_000 }, (_, index) =>
      task({ id: `t${index}`, content: `Tarefa de busca ${index} ${index % 7 === 0 ? 'relatório' : 'rotina'}`, description: index % 11 === 0 ? 'detalhe do relatório' : '' })
    )
    // 2,000 comment matches, as the main process would send them.
    const commentMatches = new Map(Array.from({ length: 2_000 }, (_, index) => [`t${index * 5}`, '…relatório…']))
    const source = { tasks, projects: [], sections: [], labels: [], filters: [], commentMatches }
    let best = Infinity
    for (let round = 0; round < 5; round += 1) {
      const started = performance.now()
      searchAll('relatório', source, 30)
      best = Math.min(best, performance.now() - started)
    }
    expect(best).toBeLessThan(50)
  })
})

it('pesquisa pelo nome de projeto com № (E108)', () => {
  expect(looksLikeFilterQuery('№Meu Projeto p1')).toBe(true)
  expect(looksLikeFilterQuery('№42')).toBe(false)
})

describe('E133: busca em metadados compartilhados', () => {
  it('lê projetos e etiquetas uma vez por busca e enxerga as edições na consulta seguinte', () => {
    let reads = 0
    let name = 'Estúdio'
    const source = {
      projects: [{ ...makeProject({ id: 'p', name }), get name() { reads++; return name } }],
      labels: [{ ...makeLabel({ id: 'l', name }), get name() { reads++; return name } }],
      tasks: Array.from({ length: 500 }, (_, i) => task({
        id: String(i), content: 'Tarefa ' + i, projectId: 'p', labelIds: ['l']
      })),
      sections: []
    }
    expect(searchAll('cafe', source)).toEqual([])
    expect(reads).toBeLessThan(10)
    name = 'Café'
    const found = searchAll('cafe', source, 3)
    expect(found.map((entry) => entry.type)).toEqual(['task', 'task', 'task', 'project', 'label'])
    expect(found[0]).toMatchObject({ subtitle: 'Café' })
    name = 'Estúdio'
    expect(searchAll('cafe', source)).toEqual([])
  })

  it('mantém pontuação, desempate, limite e o trecho só quando veio do comentário', () => {
    const source = {
      projects: [makeProject({ id: 'p', name: 'Café' })],
      labels: [makeLabel({ id: 'l', name: 'café' })],
      tasks: [
        task({ id: 'nota', content: 'Nota', labelIds: ['ausente'] }),
        task({ id: 'texto', content: 'Texto', description: 'Café' }),
        task({ id: 'proj', content: 'B', projectId: 'p', description: 'Café' }),
        task({ id: 'tag', content: 'A', labelIds: ['l'] }),
        task({ id: 'concluida', content: 'A', labelIds: ['l'], isCompleted: true }),
        task({ id: 'titulo', content: 'Café em casa', projectId: 'p' }),
        task({ id: 'exata', content: 'CAFÉ' })
      ],
      sections: [],
      commentMatches: new Map(['tag', 'texto', 'nota'].map((id) => [id, 'Café em nota']))
    }
    const matches = searchAll(' cafe ', source).filter((entry) => entry.type === 'task')
    expect(matches.map((entry) => entry.task.id)).toEqual([
      'exata', 'titulo', 'tag', 'proj', 'concluida', 'texto', 'nota'
    ])
    expect(matches.filter((entry) => entry.commentSnippet).map((entry) => entry.task.id)).toEqual(['nota'])
    expect(searchAll('cafe', source, 3).filter((entry) => entry.type === 'task')).toEqual(matches.slice(0, 3))
  })
})
