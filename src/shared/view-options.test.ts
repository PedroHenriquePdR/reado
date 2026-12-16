import { describe, expect, it } from 'vitest'
import { makeTask } from './testing/factories'
import {
  DEFAULT_VIEW_OPTIONS,
  compareDayOrder,
  countViewOptions,
  isDefaultViewOptions,
  matchesViewFilter,
  groupingsFor,
  isManualOrder,
  normalizeViewOptions,
  normalizeViewOptionsMap,
  taskComparator,
  viewOptionsKey,
  withViewOptions
} from './view-options'

const ids = (tasks: Array<{ id: string }>): string[] => tasks.map((task) => task.id)

describe('opções de visão (E17a)', () => {
  it('chave por visão; produtividade e arquivados não têm lista', () => {
    expect(viewOptionsKey({ type: 'today' })).toBe('today')
    expect(viewOptionsKey({ type: 'project', id: 'p1' })).toBe('project:p1')
    expect(viewOptionsKey({ type: 'filter', id: 'f1' })).toBe('filter:f1')
    expect(viewOptionsKey({ type: 'archive' })).toBeNull()
  })

  it('valores desconhecidos voltam ao padrão; agrupamento só o que a visão oferece', () => {
    expect(normalizeViewOptions({ sortBy: 'xyz', sortDirection: 'up', groupBy: 'cor' })).toEqual(
      DEFAULT_VIEW_OPTIONS
    )
    expect(normalizeViewOptions({ groupBy: 'project' }, 'project').groupBy).toBe('default')
    expect(normalizeViewOptions({ groupBy: 'priority' }, 'upcoming').groupBy).toBe('default')
    expect(groupingsFor('upcoming')).toEqual(['default'])
  })

  it('o mapa salvo descarta chaves inválidas e entradas iguais ao padrão', () => {
    expect(
      normalizeViewOptionsMap({
        today: { sortBy: 'priority', sortDirection: 'asc', groupBy: 'default' },
        'project:p1': DEFAULT_VIEW_OPTIONS,
        'outra coisa': { sortBy: 'name' },
        archive: { sortBy: 'name' }
      })
    ).toEqual({ today: { sortBy: 'priority', sortDirection: 'asc', groupBy: 'default', showCompleted: false, filterBy: {} } })
    expect(normalizeViewOptionsMap('lixo')).toEqual({})
    expect(withViewOptions({ today: { ...DEFAULT_VIEW_OPTIONS, sortBy: 'name' } }, 'today', DEFAULT_VIEW_OPTIONS)).toEqual({})
  })

  it('arrastar só com ordem manual e o agrupamento da própria visão', () => {
    expect(isManualOrder(DEFAULT_VIEW_OPTIONS)).toBe(true)
    expect(isManualOrder({ ...DEFAULT_VIEW_OPTIONS, sortBy: 'name' })).toBe(false)
    expect(isManualOrder({ ...DEFAULT_VIEW_OPTIONS, groupBy: 'priority' })).toBe(false)
  })
})

describe('ordenação de tarefas (E17a)', () => {
  const tasks = [
    makeTask({ id: 'sem-data', content: 'Zebra', priority: 4, childOrder: 1 }),
    makeTask({ id: 'amanha', content: 'água', priority: 2, dueDate: '2026-12-06', childOrder: 2 }),
    makeTask({ id: 'hoje-10h', content: 'Banana', priority: 1, dueDate: '2026-12-05', dueDatetime: '2026-12-05T13:00:00.000Z', childOrder: 3 }),
    makeTask({ id: 'hoje', content: 'Ábaco', priority: 2, dueDate: '2026-12-05', childOrder: 4 })
  ]

  it('por data: mais cedo primeiro, sem data sempre por último', () => {
    expect(ids([...tasks].sort(taskComparator({ sortBy: 'dueDate', sortDirection: 'asc' })))).toEqual([
      'hoje',
      'hoje-10h',
      'amanha',
      'sem-data'
    ])
    expect(ids([...tasks].sort(taskComparator({ sortBy: 'dueDate', sortDirection: 'desc' })))).toEqual([
      'amanha',
      'hoje-10h',
      'hoje',
      'sem-data'
    ])
  })

  it('E140: a data local prevalece nas duas viradas de dia em UTC', () => {
    for (const instant of ['2026-12-06T02:00:00.000Z', '2026-12-04T10:15:00.000Z']) {
      const all = [
        makeTask({ content: 'amanha', id: 'amanha', dueDate: '2026-12-06' }),
        makeTask({ content: 'sem-data', id: 'sem-data' }),
        makeTask({ content: 'com-hora', id: 'com-hora', dueDate: '2026-12-05', dueDatetime: instant }),
        makeTask({ content: 'dia-inteiro', id: 'dia-inteiro', dueDate: '2026-12-05' })
      ]
      expect(ids(all.sort(taskComparator({ sortBy: 'dueDate', sortDirection: 'asc' })))).toEqual([
        'dia-inteiro', 'com-hora', 'amanha', 'sem-data'
      ])
      expect(ids(all.sort(taskComparator({ sortBy: 'dueDate', sortDirection: 'desc' })))).toEqual([
        'amanha', 'com-hora', 'dia-inteiro', 'sem-data'
      ])
    }
  })

  it('por prioridade: P1 primeiro; empate fica na ordem manual', () => {
    expect(ids([...tasks].sort(taskComparator({ sortBy: 'priority', sortDirection: 'asc' })))).toEqual([
      'hoje-10h',
      'amanha',
      'hoje',
      'sem-data'
    ])
  })

  it('por nome: sem diferenciar acento e maiúscula', () => {
    expect(ids([...tasks].sort(taskComparator({ sortBy: 'name', sortDirection: 'asc' })))).toEqual([
      'hoje',
      'amanha',
      'hoje-10h',
      'sem-data'
    ])
  })

  it('ordem do dia: quem foi posicionado no dia vem antes, depois a ordem do projeto (E17b)', () => {
    const day = [
      makeTask({ id: 'a', content: 'a', childOrder: 1 }),
      makeTask({ id: 'b', content: 'b', childOrder: 2, dayOrder: 2 }),
      makeTask({ id: 'c', content: 'c', childOrder: 3, dayOrder: 1 }),
      makeTask({ id: 'd', content: 'd', childOrder: 0 })
    ]
    expect(ids(day.sort(compareDayOrder))).toEqual(['c', 'b', 'd', 'a'])
  })
})

describe('ordenar e agrupar por prazo (E42e)', () => {
  it('ordena pelo prazo, sem prazo no fim; as visões oferecem o agrupamento', () => {
    const tasks = [
      makeTask({ id: 'none', content: 'Sem prazo' }),
      makeTask({ id: 'late', content: 'Tarde', deadline: '2026-12-20' }),
      makeTask({ id: 'soon', content: 'Cedo', deadline: '2026-12-08' })
    ]
    const sorted = [...tasks].sort(taskComparator({ sortBy: 'deadline', sortDirection: 'asc' }))
    expect(sorted.map((task) => task.id)).toEqual(['soon', 'late', 'none'])
    expect(normalizeViewOptions({ sortBy: 'deadline', sortDirection: 'asc', groupBy: 'deadline' }, 'project')).toEqual({
      sortBy: 'deadline',
      sortDirection: 'asc',
      groupBy: 'deadline',
      showCompleted: false,
      filterBy: {}
    })
    expect(groupingsFor('today')).toContain('deadline')
  })
})

describe('opções de visão do original (E44)', () => {
  it('normaliza filtrar por e mostrar concluídas; o que for inválido cai fora', () => {
    expect(normalizeViewOptions({ sortBy: 'manual', groupBy: 'default' })).toMatchObject({ showCompleted: false, filterBy: {} })
    const options = normalizeViewOptions({
      sortBy: 'project',
      sortDirection: 'asc',
      groupBy: 'createdAt',
      showCompleted: true,
      filterBy: { due: 'next7', deadline: 'none', created: 'last30', priorities: [1, 9, 2], labelIds: ['a', 3] }
    })
    expect(options).toEqual({
      sortBy: 'project',
      sortDirection: 'asc',
      groupBy: 'createdAt',
      showCompleted: true,
      filterBy: { due: 'next7', deadline: 'none', created: 'last30', priorities: [1, 2], labelIds: ['a'] }
    })
    expect(normalizeViewOptions({ filterBy: { due: 'amanhã' } }).filterBy).toEqual({})
  })

  it('conta o que difere do padrão (o "Mostrar: N" do original)', () => {
    expect(countViewOptions(DEFAULT_VIEW_OPTIONS)).toBe(0)
    expect(
      countViewOptions({ ...DEFAULT_VIEW_OPTIONS, sortBy: 'priority', showCompleted: true, filterBy: { due: 'today', priorities: [1] } })
    ).toBe(4)
  })

  it('cada preset do filtro vira um critério', () => {
    const now = new Date(2026, 11, 4, 10, 0) // sexta
    const env = { now, startOfWeek: 'monday' as const }
    const due = (dueDate: string | null) => makeTask({ id: 'd', content: 'D', dueDate })
    expect(matchesViewFilter(due('2026-12-01'), { due: 'today' }, env)).toBe(true) // atrasada
    expect(matchesViewFilter(due('2026-12-05'), { due: 'today' }, env)).toBe(false)
    expect(matchesViewFilter(due('2026-12-06'), { due: 'thisWeek' }, env)).toBe(true) // domingo
    expect(matchesViewFilter(due('2026-12-07'), { due: 'thisWeek' }, env)).toBe(false)
    expect(matchesViewFilter(due('2026-12-10'), { due: 'next7' }, env)).toBe(true)
    expect(matchesViewFilter(due('2026-12-11'), { due: 'next7' }, env)).toBe(false)
    expect(matchesViewFilter(due('2026-12-31'), { due: 'thisMonth' }, env)).toBe(true)
    expect(matchesViewFilter(due(null), { due: 'none' }, env)).toBe(true)
    expect(matchesViewFilter(makeTask({ id: 't', content: 'T', deadline: '2026-12-04' }), { deadline: 'today' }, env)).toBe(true)
    expect(matchesViewFilter(makeTask({ id: 't', content: 'T', createdAt: new Date(2026, 10, 20).toISOString() }), { created: 'last7' }, env)).toBe(false)
    expect(matchesViewFilter(makeTask({ id: 't', content: 'T', priority: 2 }), { priorities: [1, 2] }, env)).toBe(true)
    expect(matchesViewFilter(makeTask({ id: 't', content: 'T', labelIds: ['x'] }), { labelIds: ['y'] }, env)).toBe(false)
    // Every criterion at once.
    expect(matchesViewFilter(makeTask({ id: 't', content: 'T', dueDate: '2026-12-04', priority: 3 }), { due: 'today', priorities: [1] }, env)).toBe(false)
  })

  it('ordenar por projeto segue a ordem dada, a Caixa de entrada primeiro', () => {
    const tasks = [
      makeTask({ id: 'b', content: 'B', projectId: 'p2' }),
      makeTask({ id: 'inbox', content: 'I', projectId: null }),
      makeTask({ id: 'a', content: 'A', projectId: 'p1' })
    ]
    const rank = new Map([['p1', 0], ['p2', 1]])
    const sorted = [...tasks].sort(taskComparator({ sortBy: 'project', sortDirection: 'asc' }, undefined, rank))
    expect(sorted.map((task) => task.id)).toEqual(['inbox', 'a', 'b'])
  })
})

describe('layout por visão (E45a)', () => {
  it('guarda lista, quadro ou calendário; não conta no "Mostrar: N"', () => {
    expect(normalizeViewOptions({ layout: 'calendar' }).layout).toBe('calendar')
    expect(normalizeViewOptions({ layout: 'tabela' }).layout).toBeUndefined()
    expect(countViewOptions({ ...DEFAULT_VIEW_OPTIONS, layout: 'board' })).toBe(0)
    expect(isDefaultViewOptions({ ...DEFAULT_VIEW_OPTIONS, layout: 'board' })).toBe(false)
  })
})
