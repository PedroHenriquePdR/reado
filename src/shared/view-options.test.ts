import { describe, expect, it } from 'vitest'
import { makeTask } from './testing/factories'
import {
  DEFAULT_VIEW_OPTIONS,
  compareDayOrder,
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
    ).toEqual({ today: { sortBy: 'priority', sortDirection: 'asc', groupBy: 'default' } })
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
      groupBy: 'deadline'
    })
    expect(groupingsFor('today')).toContain('deadline')
  })
})
