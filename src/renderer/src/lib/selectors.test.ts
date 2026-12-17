import { describe, expect, it } from 'vitest'
import type { Task } from '@shared/types'
import { localIso, TEST_NOW as NOW } from '@shared/testing/clock'
import { DEFAULT_VIEW_OPTIONS } from '@shared/view-options'
import {
  makeLabel,
  makeProject,
  makeSection,
  makeTask as task
} from '@shared/testing/factories'
import {
  buildTaskTree,
  buildViewData,
  computeCounts,
  countInbox,
  countLabel,
  countProject,
  countToday,
  countUpcoming,
  flattenTree,
  recurringCompletedOn
} from './selectors'

const projects = [makeProject({ id: 'p1', name: 'Pessoal', color: 'blue' })]

const sections = [makeSection({ id: 's1', projectId: 'p1', name: 'Semana' })]

const labels = [makeLabel({ id: 'l1', name: 'casa', color: 'green' })]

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
    completedAt: localIso(2026, 12, 4),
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
    expect(view.title).toBe('Entrada')
    expect(view.totalOpen).toBe(3)
    expect(view.groups[0].tasks.map((item) => item.content)).toEqual([
      'Inbox aberta',
      'Amanhã',
      'Com etiqueta'
    ])
  })

  it('separa atrasadas de hoje', () => {
    const view = buildViewData(source, { type: 'today' }, NOW)
    expect(view.groups.map((group) => group.title)).toEqual(['Atrasada', 'dez 4 · Hoje · Sexta-feira'])
    // Completed tasks show only with "Tarefas concluídas" on (plan E44b), in their group.
    expect(view.completed).toHaveLength(0)
    const shown = buildViewData({ ...source, viewOptions: { ...DEFAULT_VIEW_OPTIONS, showCompleted: true } }, { type: 'today' }, NOW)
    expect(shown.groups.find((group) => group.id === 'today')?.tasks.some((node) => node.isCompleted)).toBe(true)
  })

  it('em breve: Atrasadas e Hoje no topo (E23f), depois 14 dias seguidos, vazios inclusive (E23b)', () => {
    const view = buildViewData(source, { type: 'upcoming' }, NOW)
    // 2 groups on top + the 14 days.
    expect(view.groups).toHaveLength(16)
    expect(view.groups[0]).toMatchObject({ id: 'overdue', kind: 'overdue', title: 'Atrasada' })
    expect(view.groups[1]).toMatchObject({ id: 'today', dueDate: '2026-12-04', title: 'dez 4 · Hoje · Sexta-feira' })
    expect(view.groups[2]).toMatchObject({ dueDate: '2026-12-05', title: 'dez 5 · Amanhã · Sábado' })
    expect(view.groups[2].tasks[0].content).toBe('Amanhã')
    expect(view.groups[3]).toMatchObject({ dueDate: '2026-12-06', tasks: [] })
    expect(view.groups[15].dueDate).toBe('2026-12-18')
    expect(view.totalOpen).toBe(
      view.groups.reduce((total, group) => total + group.tasks.length, 0)
    )

    const later = buildViewData(
      { ...source, tasks: [...source.tasks, task({ id: 'longe', content: 'Longe', dueDate: '2027-01-20' })] },
      { type: 'upcoming' },
      NOW
    )
    expect(later.groups.at(-1)).toMatchObject({ dueDate: '2027-01-20' })
    expect(later.groups).toHaveLength(17)
  })

  it('em breve sem atrasadas: Hoje aparece mesmo vazio, para dar para adicionar (E23f)', () => {
    const view = buildViewData({ ...source, tasks: [task({ id: 'f', content: 'Futura', dueDate: '2026-12-10' })] }, { type: 'upcoming' }, NOW)
    expect(view.groups[0]).toMatchObject({ id: 'today', dueDate: '2026-12-04', tasks: [] })
    expect(view.groups.some((group) => group.kind === 'overdue')).toBe(false)
  })

  it('hoje: o grupo de atrasadas é marcado e o de hoje tem a data', () => {
    const view = buildViewData(source, { type: 'today' }, NOW)
    expect(view.groups.map((group) => group.kind ?? group.dueDate)).toEqual(['overdue', '2026-12-04'])
  })

  it('agrupa projeto por seção e mantém tarefas sem seção', () => {
    const view = buildViewData(source, { type: 'project', id: 'p1' }, NOW)
    expect(view.groups.map((group) => group.title)).toEqual(['Semana'])
    const projectTasks = view.groups.flatMap((group) => group.tasks)
    expect(projectTasks.map((item) => item.content)).toEqual(['Atrasada', 'Hoje'])
  })

  it('filtra por etiqueta', () => {
    const view = buildViewData(source, { type: 'label', id: 'l1' }, NOW)
    expect(view.title).toBe('casa')
    expect(view.groups[0].tasks[0].content).toBe('Com etiqueta')
  })
})

describe('recorrentes concluídas hoje (E7e)', () => {
  const record = (id: string, taskId: string, completedDay = '2026-12-04') => ({
    id,
    taskId,
    projectId: null,
    content: `Conclusão ${id}`,
    priority: 4 as const,
    isRecurring: true,
    completedAt: localIso(2026, 12, 4, 9, 0),
    completedDay
  })

  it('mostra só as do dia cuja tarefa avançou e continua na lista', () => {
    const source = {
      tasks: [
        task({ id: 'ativa', content: 'Ativa', isRecurring: true, recurrence: 'FREQ=DAILY' }),
        task({
          id: 'terminou',
          content: 'Terminou',
          isRecurring: true,
          isCompleted: true,
          completedAt: localIso(2026, 12, 4, 9, 0)
        })
      ],
      projects,
      sections,
      labels,
      filters: [],
      recurringCompletedToday: [
        record('r1', 'ativa'),
        record('r2', 'ativa'),
        record('r3', 'terminou'),
        record('r4', 'excluida'),
        record('r5', 'ativa', '2026-12-03')
      ]
    }
    expect(recurringCompletedOn(source, '2026-12-04').map((item) => item.id)).toEqual(['r1', 'r2'])
  })

  it('a visão Hoje leva essas conclusões para a seção Concluídas', () => {
    const view = buildViewData(
      {
        tasks: [task({ id: 'ativa', content: 'Ativa', isRecurring: true, dueDate: '2026-12-05' })],
        projects,
        sections,
        labels,
        filters: [],
        recurringCompletedToday: [record('r1', 'ativa')],
        viewOptions: { ...DEFAULT_VIEW_OPTIONS, showCompleted: true }
      },
      { type: 'today' },
      NOW
    )
    expect(view.completedRecurring?.map((item) => item.id)).toEqual(['r1'])
  })
})

describe('concluídas em páginas (E32.8)', () => {
  it('mostra as mais recentes até o limite e informa o total', () => {
    const many = Array.from({ length: 60 }, (_, index) =>
      task({
        id: `feita-${index}`,
        content: `Feita ${index}`,
        isCompleted: true,
        completedAt: localIso(2026, 12, 4, 0, index % 60)
      })
    )
    // Shown in the list with "Tarefas concluídas" (plan E44b), still paged.
    const base = { tasks: many, projects, sections, labels, filters: [], viewOptions: { ...DEFAULT_VIEW_OPTIONS, showCompleted: true } }
    const count = (limit?: number): number =>
      buildViewData({ ...base, completedLimit: limit }, { type: 'inbox' }, NOW).groups.reduce((total, group) => total + group.tasks.length, 0)
    expect(count()).toBe(50)
    expect(count(100)).toBe(60)
  })
})

describe('contagens da barra lateral numa passada (E36b)', () => {
  const many = Array.from({ length: 10_000 }, (_, index) =>
    task({
      id: `c-${index}`,
      content: `Tarefa ${index}`,
      projectId: index % 3 === 0 ? null : `p-${index % 20}`,
      labelIds: index % 4 === 0 ? [`l-${index % 30}`] : [],
      dueDate: index % 5 === 0 ? '2026-12-04' : index % 5 === 1 ? '2026-12-09' : null,
      isCompleted: index % 11 === 0
    })
  )

  it('dá o mesmo que as contagens separadas', () => {
    const counts = computeCounts(many, NOW)
    expect(counts.inbox).toBe(countInbox(many))
    expect(counts.today).toBe(countToday(many, NOW))
    expect(counts.upcoming).toBe(countUpcoming(many, NOW))
    for (let project = 0; project < 20; project += 1) {
      expect(counts.byProject.get(`p-${project}`) ?? 0).toBe(countProject(many, `p-${project}`))
    }
    for (let label = 0; label < 30; label += 1) {
      expect(counts.byLabel.get(`l-${label}`) ?? 0).toBe(countLabel(many, `l-${label}`))
    }
  })

  it('10 mil tarefas em menos de 50 ms (orçamento do plano, o melhor de 5)', () => {
    computeCounts(many, NOW)
    const runs = Array.from({ length: 5 }, () => {
      const start = performance.now()
      computeCounts(many, NOW)
      return performance.now() - start
    })
    expect(Math.min(...runs)).toBeLessThan(50)
  })
})

describe('nós estáveis da árvore (E36c)', () => {
  it('tarefa e filhas iguais devolvem o mesmo nó; mudar uma filha troca só o caminho até ela', () => {
    const parent = task({ id: 'pai', content: 'Pai' })
    const child = task({ id: 'filha', content: 'Filha', parentId: 'pai' })
    const other = task({ id: 'outra', content: 'Outra' })
    const first = buildTaskTree([parent, child, other])
    const again = buildTaskTree([parent, child, other])
    expect(again[0]).toBe(first[0])
    expect(again[1]).toBe(first[1])
    const changed = buildTaskTree([parent, { ...child, content: 'Filha editada' }, other])
    expect(changed[0]).not.toBe(first[0])
    expect(changed[1]).toBe(first[1])
  })
})

describe('opções de visão nas listas (E17)', () => {
  const todayKey = '2026-12-05'
  const now = new Date(2026, 11, 5, 12, 0, 0)
  const baseSource = {
    projects: [
      makeProject({ id: 'casa', name: 'Casa', childOrder: 1 }),
      makeProject({ id: 'trabalho', name: 'Trabalho', childOrder: 2 })
    ],
    sections: [],
    labels: [makeLabel({ id: 'l1', name: 'urgente' }), makeLabel({ id: 'l2', name: 'leve' })],
    filters: []
  }

  it('Hoje segue a ordem do dia, não a do projeto (E17b)', () => {
    const tasks = [
      task({ id: 'a', content: 'A', projectId: 'casa', childOrder: 1, dueDate: todayKey }),
      task({ id: 'b', content: 'B', projectId: 'casa', childOrder: 2, dueDate: todayKey, dayOrder: 1 }),
      task({ id: 'c', content: 'C', projectId: 'trabalho', childOrder: 0, dueDate: todayKey, dayOrder: 2 })
    ]
    const view = buildViewData({ ...baseSource, tasks }, { type: 'today' }, now)
    expect(view.groups.map((group) => group.id)).toEqual(['today'])
    expect(view.groups[0].tasks.map((node) => node.id)).toEqual(['b', 'c', 'a'])
    // O projeto continua na ordem dele.
    const project = buildViewData({ ...baseSource, tasks }, { type: 'project', id: 'casa' }, now)
    expect(project.groups[0].tasks.map((node) => node.id)).toEqual(['a', 'b'])
  })

  it('agrupar por prioridade num projeto, com as subtarefas sob a tarefa-mãe', () => {
    const tasks = [
      task({ id: 'p4', content: 'Sem prioridade', projectId: 'casa', childOrder: 1 }),
      task({ id: 'p1', content: 'Urgente', projectId: 'casa', priority: 1, childOrder: 2 }),
      task({ id: 'filha', content: 'Filha', projectId: 'casa', parentId: 'p1', priority: 4 })
    ]
    const view = buildViewData(
      { ...baseSource, tasks, viewOptions: { ...DEFAULT_VIEW_OPTIONS, sortBy: 'manual', sortDirection: 'asc', groupBy: 'priority' } },
      { type: 'project', id: 'casa' },
      now
    )
    expect(view.groups.map((group) => [group.id, group.title])).toEqual([
      ['priority:1', 'Prioridade 1'],
      ['priority:4', 'Prioridade 4']
    ])
    expect(view.groups[0].tasks[0].children.map((node) => node.id)).toEqual(['filha'])
    expect(view.groups[0]).toMatchObject({ projectId: 'casa', sectionId: null })
  })

  it('filtrar por, concluídas sob a mãe e agrupar por criação (E44)', () => {
    const tasks = [
      task({ id: 'mae', content: 'Mãe', projectId: 'casa', priority: 1, createdAt: localIso(2026, 12, 4, 8, 0) }),
      task({ id: 'filha', content: 'Filha', projectId: 'casa', parentId: 'mae', isCompleted: true, completedAt: localIso(2026, 12, 4, 9, 0) }),
      task({ id: 'p4', content: 'Baixa', projectId: 'casa', priority: 4, createdAt: localIso(2026, 12, 1, 8, 0) })
    ]
    const build = (viewOptions: Partial<typeof DEFAULT_VIEW_OPTIONS>) =>
      buildViewData({ ...baseSource, tasks, viewOptions: { ...DEFAULT_VIEW_OPTIONS, ...viewOptions } }, { type: 'project', id: 'casa' }, now)

    // Filter by priority 1: only the mother stays.
    expect(build({ filterBy: { priorities: [1] } }).groups.flatMap((group) => group.tasks.map((node) => node.id))).toEqual(['mae'])
    // Completed shown: the daughter under her open mother.
    const shown = build({ showCompleted: true })
    const mother = shown.groups.flatMap((group) => group.tasks).find((node) => node.id === 'mae')
    expect(mother?.children.map((node) => node.id)).toEqual(['filha'])
    // Grouped by the day added, newest first.
    expect(build({ groupBy: 'createdAt' }).groups.map((group) => group.id)).toEqual(['created:2026-12-04', 'created:2026-12-01'])
  })

  it('agrupar por prazo: vencidos, cada dia, sem prazo (E42e)', () => {
    const tasks = [
      task({ id: 'sem', content: 'Sem prazo', projectId: 'casa' }),
      task({ id: 'dia', content: 'No dia', projectId: 'casa', deadline: '2026-12-20' }),
      task({ id: 'velho', content: 'Vencido', projectId: 'casa', deadline: '2026-11-01' })
    ]
    const view = buildViewData(
      { ...baseSource, tasks, viewOptions: { ...DEFAULT_VIEW_OPTIONS, sortBy: 'manual', sortDirection: 'asc', groupBy: 'deadline' } },
      { type: 'project', id: 'casa' },
      now
    )
    expect(view.groups.map((group) => group.id)).toEqual(['deadline:overdue', 'deadline:2026-12-20', 'deadline:none'])
    expect(view.groups[2].title).toBe('Sem prazo')
  })

  it('Hoje sem agrupamento junta atrasadas e de hoje; ordenar por nome', () => {
    const tasks = [
      task({ id: 'ontem', content: 'Zinco', dueDate: '2026-12-04' }),
      task({ id: 'hoje', content: 'Alface', dueDate: todayKey })
    ]
    const view = buildViewData(
      { ...baseSource, tasks, viewOptions: { ...DEFAULT_VIEW_OPTIONS, sortBy: 'name', sortDirection: 'asc', groupBy: 'none' } },
      { type: 'today' },
      now
    )
    expect(view.groups.map((group) => group.id)).toEqual(['all'])
    expect(view.groups[0].tasks.map((node) => node.id)).toEqual(['hoje', 'ontem'])
  })

  it('agrupar por etiqueta usa a primeira etiqueta (cada tarefa aparece uma vez)', () => {
    const tasks = [
      task({ id: 'duas', content: 'Duas', labelIds: ['l2', 'l1'] }),
      task({ id: 'nenhuma', content: 'Nenhuma' })
    ]
    const view = buildViewData(
      { ...baseSource, tasks, viewOptions: { ...DEFAULT_VIEW_OPTIONS, sortBy: 'manual', sortDirection: 'asc', groupBy: 'label' } },
      { type: 'inbox' },
      now
    )
    expect(view.groups.map((group) => [group.id, group.tasks.map((node) => node.id)])).toEqual([
      ['label:l1', ['duas']],
      ['label:none', ['nenhuma']]
    ])
  })

  it('agrupar por projeto num filtro segue a ordem da árvore de projetos', () => {
    const tasks = [
      task({ id: 't', content: 'T', projectId: 'trabalho' }),
      task({ id: 'c', content: 'C', projectId: 'casa' }),
      task({ id: 'i', content: 'I' })
    ]
    const view = buildViewData(
      {
        ...baseSource,
        tasks,
        filters: [{ id: 'f', name: 'Tudo', query: 'p4', description: '', color: 'blue', filterOrder: 1, isFavorite: false, createdAt: '', updatedAt: '' }],
        viewOptions: { ...DEFAULT_VIEW_OPTIONS, sortBy: 'manual', sortDirection: 'asc', groupBy: 'project' }
      },
      { type: 'filter', id: 'f' },
      now
    )
    expect(view.groups.map((group) => group.id)).toEqual(['project:inbox', 'project:casa', 'project:trabalho'])
  })

  it('vírgula: uma lista por parte, com o texto da parte, e cada tarefa só na primeira (E22j)', () => {
    const tasks = [
      task({ id: 'p1-hoje', content: 'P1 de hoje', priority: 1, dueDate: '2026-12-05' }),
      task({ id: 'hoje', content: 'Só hoje', dueDate: '2026-12-05' }),
      task({ id: 'p1', content: 'Só P1', priority: 1 })
    ]
    const view = buildViewData(
      {
        ...baseSource,
        tasks,
        filters: [{ id: 'f', name: 'Duas', query: 'hoje, p1', description: '', color: 'blue', filterOrder: 1, isFavorite: false, createdAt: '', updatedAt: '' }],
        // A grouping option does not apply: the parts are the lists.
        viewOptions: { ...DEFAULT_VIEW_OPTIONS, sortBy: 'name', sortDirection: 'asc', groupBy: 'priority' }
      },
      { type: 'filter', id: 'f' },
      now
    )
    expect(view.groups.map((group) => [group.id, group.title, group.tasks.map((node) => node.id)])).toEqual([
      ['f:part:0', 'hoje', ['p1-hoje', 'hoje']],
      ['f:part:1', 'p1', ['p1']]
    ])
    expect(view.totalOpen).toBe(3)
  })
})

describe('E151: páginas de Em breve', () => {
  it('um salto de dez anos só prepara os dias próximos e a página de destino', () => {
    const between = task({ id: 'entre', content: 'Lembrar', dueDate: '2032-12-31' })
    const far = task({ id: 'longe', content: 'Longe', dueDate: '9999-12-31' })
    const view = buildViewData({ ...source, tasks: [between, far], upcomingUntil: '2036-12-31' }, { type: 'upcoming' }, NOW)
    const days = view.groups.map(group => group.dueDate)
    expect(days.length).toBeLessThan(120)
    expect(days.slice(0, 3)).toEqual(['2026-12-04', '2026-12-05', '2026-12-06'])
    expect(days).toContain('2036-12-25')
    expect(days).toContain('2036-12-31')
    expect(days).toContain(between.dueDate)
    expect(days.at(-1)).toBe(far.dueDate)
    expect(view.totalOpen).toBe(2)
    expect(days).toEqual([...new Set(days)].sort())
  })

  it('para em dezembro de 9999 inclusive quando há menos de 14 dias', () => {
    const end = new Date(9999, 11, 29, 12)
    const view = buildViewData({ ...source, tasks: [] }, { type: 'upcoming' }, end)
    expect(view.groups.map(group => group.dueDate)).toEqual(['9999-12-29', '9999-12-30', '9999-12-31'])
  })
})
