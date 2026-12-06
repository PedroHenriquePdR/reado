import { describe, expect, it } from 'vitest'
import { localDate, localIso } from '@shared/testing/clock'
import { makeLabel, makeProject, makeSection, makeTask as task } from '@shared/testing/factories'
import type { Task } from '@shared/types'
import { filterUsesChangedSyntax, runFilter, takeFilterSyntaxNotice, validateFilter } from './filter'

/**
 * Filter syntax of the original app (plan E22). "Now" is Friday 2026-12-04,
 * 10:00 local; with weeks starting on Monday the week is 30/11–06/12.
 */
const NOW = localDate(2026, 12, 4, 10, 0)

const projects = [
  makeProject({ id: 'work', name: 'Trabalho' }),
  makeProject({ id: 'work-sub', name: 'Clientes', parentId: 'work' }),
  makeProject({ id: 'home', name: 'Casa&Jardim' }),
  makeProject({ id: 'travel', name: 'Viagens' })
]
const sections = [
  makeSection({ id: 's-work', projectId: 'work', name: 'Reuniões' }),
  makeSection({ id: 's-home', projectId: 'home', name: 'Reuniões' }),
  makeSection({ id: 's-other', projectId: 'travel', name: 'Roteiro' })
]
const labels = [
  makeLabel({ id: 'urgent', name: 'urgente' }),
  makeLabel({ id: 'comma', name: 'a,b' }),
  makeLabel({ id: 'errand', name: 'rua' })
]

const tasks: Task[] = [
  task({ id: 'past3', content: 'Três dias atrás', dueDate: '2026-12-01', createdAt: localIso(2025, 11, 1) }),
  task({ id: 'yest', content: 'Ontem', dueDate: '2026-12-03', labelIds: ['urgent'], priority: 1 }),
  task({ id: 'today13', content: 'Hoje 13h', dueDate: '2026-12-04', dueDatetime: localIso(2026, 12, 4, 13, 0), priority: 2 }),
  task({ id: 'today15', content: 'Hoje 15h', dueDate: '2026-12-04', dueDatetime: localIso(2026, 12, 4, 15, 0) }),
  task({ id: 'mon', content: 'Segunda', dueDate: '2026-12-07', projectId: 'work', sectionId: 's-work' }),
  task({ id: 'sub', content: 'Do subprojeto', dueDate: '2026-12-20', projectId: 'work-sub' }),
  task({ id: 'jan', content: 'Janeiro', dueDate: '2027-01-15', projectId: 'home', sectionId: 's-home', labelIds: ['comma'] }),
  task({ id: 'nov', content: 'Novembro', dueDate: '2026-11-10', projectId: 'travel', sectionId: 's-other', priority: 3 }),
  task({ id: 'oct', content: 'Outubro', dueDate: '2026-10-05', labelIds: ['errand'] }),
  task({ id: 'nodate', content: 'Sem data alguma', createdAt: localIso(2026, 12, 4, 8, 0) })
]

const context = { tasks, projects, labels, sections, now: NOW }
const ids = (query: string, extra: Partial<Parameters<typeof runFilter>[1]> = {}): string[] =>
  runFilter(query, { ...context, ...extra }).tasks.map((item) => item.id).sort()
const sorted = (...values: string[]): string[] => [...values].sort()

describe('E22a: critérios de data', () => {
  it('date/vencimento: igual, antes e depois de uma data em linguagem natural', () => {
    expect(ids('date: amanhã')).toEqual([])
    expect(ids('vencimento: segunda')).toEqual(['mon'])
    expect(ids('date before: dec 7')).toEqual(sorted('past3', 'yest', 'today13', 'today15', 'nov', 'oct'))
    expect(ids('vencimento antes de: 2026-12-03')).toEqual(sorted('past3', 'nov', 'oct'))
    expect(ids('date after: 7 dez')).toEqual(sorted('sub', 'jan'))
    expect(ids('vencimento depois de: 7 dez')).toEqual(sorted('sub', 'jan'))
  })

  it('due/com vencimento/para fazer: antes e depois, mantendo os valores antigos de due:', () => {
    expect(ids('due before: today')).toEqual(sorted('past3', 'yest', 'nov', 'oct'))
    expect(ids('com vencimento antes de: hoje')).toEqual(sorted('past3', 'yest', 'nov', 'oct'))
    expect(ids('para fazer antes de: hoje')).toEqual(sorted('past3', 'yest', 'nov', 'oct'))
    expect(ids('due after: 31 dez')).toEqual(['jan'])
    expect(ids('com vencimento depois de: 31 dez')).toEqual(['jan'])
    expect(ids('com vencimento em: segunda')).toEqual(['mon'])
    expect(ids('due: none')).toEqual(['nodate'])
  })

  it('com hora no valor, a comparação usa a hora', () => {
    expect(ids('date before: hoje às 14h & hoje')).toEqual(['today13'])
    expect(ids('due after: today at 2pm & today')).toEqual(['today15'])
  })

  it('created/added/criada: igual, antes e depois', () => {
    expect(ids('created: today')).toEqual(['nodate'])
    expect(ids('added: hoje')).toEqual(['nodate'])
    expect(ids('criada em: hoje')).toEqual(['nodate'])
    expect(ids('created before: -365 days')).toEqual(['past3'])
    expect(ids('criada antes de: -365 dias')).toEqual(['past3'])
    expect(ids('criada depois de: ontem')).toEqual(['nodate'])
  })

  it('um termo inteiro que é uma data vira critério de data', () => {
    expect(ids('segunda')).toEqual(['mon'])
    expect(ids('20 dez')).toEqual(['sub'])
    expect(ids('segunda | 20 dez')).toEqual(sorted('mon', 'sub'))
    // Not a whole date: text search, as before.
    expect(ids('Sem data alguma')).toEqual(['nodate'])
  })
})

describe('E22b: ## inclui os subprojetos', () => {
  it('##Projeto e p: incluem; #Projeto, project: e projeto: não', () => {
    expect(ids('##Trabalho')).toEqual(sorted('mon', 'sub'))
    expect(ids('p: Trabalho')).toEqual(sorted('mon', 'sub'))
    expect(ids('#Trabalho')).toEqual(['mon'])
    expect(ids('project: Trabalho')).toEqual(['mon'])
    expect(ids('projeto: Trabalho')).toEqual(['mon'])
  })
})

describe('E22c: seções', () => {
  it('/Seção em qualquer projeto; /* com seção; !/* sem seção', () => {
    expect(ids('/Reuniões')).toEqual(sorted('mon', 'jan'))
    expect(ids('/reunioes')).toEqual(sorted('mon', 'jan'))
    expect(ids('/*')).toEqual(sorted('mon', 'jan', 'nov'))
    expect(ids('!/* & #Trabalho')).toEqual([])
    expect(ids('!/*').length).toBe(tasks.length - 3)
  })

  it('sem as seções no contexto, /Seção avisa em vez de falhar', () => {
    const result = runFilter('/Reuniões', { ...context, sections: [] })
    expect(result.tasks).toEqual([])
    expect(result.warnings).toEqual([{ code: 'unknownSection', params: { name: 'Reuniões' } }])
  })
})

describe('E22d: sem etiqueta, sem hora, sem prioridade, sem data de vencimento', () => {
  it.each([
    ['no labels', sorted('past3', 'today13', 'today15', 'mon', 'sub', 'nov', 'nodate')],
    ['sem etiqueta', sorted('past3', 'today13', 'today15', 'mon', 'sub', 'nov', 'nodate')],
    ['sem etiquetas', sorted('past3', 'today13', 'today15', 'mon', 'sub', 'nov', 'nodate')],
    ['no time', sorted('past3', 'yest', 'mon', 'sub', 'jan', 'nov', 'oct')],
    ['sem hora', sorted('past3', 'yest', 'mon', 'sub', 'jan', 'nov', 'oct')],
    ['sem horário', sorted('past3', 'yest', 'mon', 'sub', 'jan', 'nov', 'oct')],
    ['no priority', sorted('past3', 'today15', 'mon', 'sub', 'jan', 'oct', 'nodate')],
    ['sem prioridade', sorted('past3', 'today15', 'mon', 'sub', 'jan', 'oct', 'nodate')],
    ['no due date', ['nodate']],
    ['sem data de vencimento', ['nodate']]
  ])('%s', (query, expected) => {
    expect(ids(query)).toEqual(expected)
  })
})

describe('E22e: curingas', () => {
  it('* dentro de #, ##, @, %, /, project: e label:', () => {
    expect(ids('#Tra*')).toEqual(['mon'])
    expect(ids('##*balho')).toEqual(sorted('mon', 'sub'))
    expect(ids('@urg*')).toEqual(['yest'])
    expect(ids('%*ua')).toEqual(['oct'])
    expect(ids('/Reu*')).toEqual(sorted('mon', 'jan'))
    expect(ids('project: *agens')).toEqual(['nov'])
    expect(ids('label: u*')).toEqual(['yest'])
  })

  it('* sozinho continua sendo todas', () => {
    expect(ids('*').length).toBe(tasks.length)
  })
})

describe('E22f: barra invertida escapa', () => {
  it('& e , num nome', () => {
    expect(ids('#Casa\\&Jardim')).toEqual(['jan'])
    expect(ids('@a\\,b')).toEqual(['jan'])
    expect(runFilter('@a\\,b', context).parts).toHaveLength(1)
  })
})

describe('E22g: períodos', () => {
  it('semana, mês, trimestre e ano: este, próximo e anterior', () => {
    expect(ids('this week')).toEqual(sorted('past3', 'yest', 'today13', 'today15'))
    expect(ids('semana passada')).toEqual([])
    expect(ids('next week')).toEqual(['mon'])
    expect(ids('este mês')).toEqual(sorted('past3', 'yest', 'today13', 'today15', 'mon', 'sub'))
    expect(ids('mês passado')).toEqual(['nov'])
    expect(ids('last month')).toEqual(['nov'])
    expect(ids('mês que vem')).toEqual(['jan'])
    expect(ids('este trimestre')).toEqual(sorted('past3', 'yest', 'today13', 'today15', 'mon', 'sub', 'nov', 'oct'))
    expect(ids('próximo trimestre')).toEqual(['jan'])
    expect(ids('trimestre passado')).toEqual([])
    expect(ids('este ano').length).toBe(8)
    expect(ids('ano que vem')).toEqual(['jan'])
    expect(ids('ano passado')).toEqual([])
  })

  it('a semana segue o início da semana (domingo: 29/11 a 05/12)', () => {
    expect(ids('esta semana', { startOfWeek: 'sunday' })).toEqual(sorted('past3', 'yest', 'today13', 'today15'))
    expect(ids('próxima semana', { startOfWeek: 'sunday' })).toEqual(['mon'])
  })
})

describe('E22h: próximos N dias', () => {
  it.each(['next 4 days', 'within 4 days', 'próximos 4 dias', 'dentro de 4 dias', 'em 4 dias', '4 dias', '4 days'])(
    '%s = hoje e os 3 dias seguintes',
    (query) => {
      expect(ids(query)).toEqual(sorted('today13', 'today15', 'mon'))
    }
  )

  it('N negativo conta para trás, sem hoje', () => {
    expect(ids('-3 dias')).toEqual(sorted('past3', 'yest'))
    expect(ids('next -3 days')).toEqual(sorted('past3', 'yest'))
  })

  it('"N dias" no meio de um texto não vira período', () => {
    expect(ids('Três dias atrás')).toEqual(['past3'])
  })
})

describe('E22i: apelidos do original', () => {
  it.each([
    ['od', sorted('past3', 'yest', 'nov', 'oct')],
    ['over due', sorted('past3', 'yest', 'nov', 'oct')],
    ['q: janeiro', ['jan']],
    ['pesquisar: janeiro', ['jan']],
    ['buscar: janeiro', ['jan']],
    ['%urgente', ['yest']],
    ['label: urgente', ['yest']],
    ['etiqueta: urgente', ['yest']],
    ['priority: 1', ['yest']],
    ['prioridade: 2', ['today13']],
    ['priority 3', ['nov']]
  ])('%s', (query, expected) => {
    expect(ids(query)).toEqual(expected)
  })

  it.each(['view all', 'ver todas', 'ver tudo'])('%s = todas', (query) => {
    expect(ids(query).length).toBe(tasks.length)
  })
})

describe('E22j: vírgula separa em listas', () => {
  it('uma lista por parte, com o texto de cada parte', () => {
    const result = runFilter('hoje, mês passado', context)
    expect(result.valid).toBe(true)
    expect(result.parts.map((part) => part.query)).toEqual(['hoje', 'mês passado'])
    expect(result.parts.map((part) => part.tasks.map((item) => item.id).sort())).toEqual([
      sorted('today13', 'today15'),
      ['nov']
    ])
    expect(result.tasks.map((item) => item.id).sort()).toEqual(sorted('today13', 'today15', 'nov'))
  })

  it('vírgula escapada ou entre aspas não separa', () => {
    expect(runFilter('@a\\,b', context).parts).toHaveLength(1)
    expect(runFilter('"atrás, sem"', context).parts).toHaveLength(1)
  })

  it('parte vazia é erro; uma parte inválida invalida a consulta', () => {
    expect(runFilter('hoje,', context).error).toEqual({ code: 'empty' })
    expect(validateFilter('hoje, (amanhã').error).toEqual({ code: 'unclosedParen' })
  })
})

describe('extras do E22', () => {
  it('aviso de upgrade: consultas que usam , / * ## ou \\ fora de aspas', () => {
    for (const query of ['hoje, amanhã', '/Reuniões', '#Tra*', '*', '##Trabalho', '#A\\&B']) {
      expect({ query, changed: filterUsesChangedSyntax(query) }).toEqual({ query, changed: true })
    }
    for (const query of ['hoje & p1', '#Trabalho', '"a, b"', 'search: x']) {
      expect({ query, changed: filterUsesChangedSyntax(query) }).toEqual({ query, changed: false })
    }
  })

  it('atrasadas continua considerando a hora (decisão 3)', () => {
    expect(ids('overdue & hoje', { now: localDate(2026, 12, 4, 14, 0) })).toEqual(['today13'])
  })
})

describe('aviso único de upgrade (decisão 6)', () => {
  it('lista os filtros afetados só na primeira vez, mesmo sem nenhum afetado', () => {
    const store = new Map<string, string>()
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) }
    const filters = [
      { name: 'Duas listas', query: 'hoje, amanhã' },
      { name: 'Simples', query: 'hoje & p1' },
      { name: 'Subprojetos', query: '##Trabalho' }
    ]
    expect(takeFilterSyntaxNotice(filters, storage)).toEqual(['Duas listas', 'Subprojetos'])
    expect(takeFilterSyntaxNotice(filters, storage)).toEqual([])

    const fresh = new Map<string, string>()
    const freshStorage = { getItem: (key: string) => fresh.get(key) ?? null, setItem: (key: string, value: string) => void fresh.set(key, value) }
    expect(takeFilterSyntaxNotice([], freshStorage)).toEqual([])
    expect(takeFilterSyntaxNotice(filters, freshStorage)).toEqual([])
  })
})

describe('E40c: tarefas não concluíveis no filtro', () => {
  it.each(['uncompletable', 'incompletable', 'não completável', 'incompletável'])('%s', (query) => {
    const tasksWithIdea = [...tasks, task({ id: 'idea', content: '* Ideias' })]
    expect(runFilter(query, { ...context, tasks: tasksWithIdea }).tasks.map((item) => item.id)).toEqual(['idea'])
  })
})

describe('filtros de prazo (E42d)', () => {
  const now = localDate(2026, 12, 4, 10, 0)
  const withDeadlines: Task[] = [
    task({ id: 'dl-past', content: 'Prazo passado', deadline: '2026-12-01' }),
    task({ id: 'dl-today', content: 'Prazo hoje', deadline: '2026-12-04', dueDate: '2026-12-10' }),
    task({ id: 'dl-later', content: 'Prazo depois', deadline: '2026-12-20' }),
    task({ id: 'dl-none', content: 'Sem prazo', dueDate: '2026-12-04' })
  ]
  const ids = (query: string): string[] =>
    runFilter(query, { tasks: withDeadlines, projects: [], labels: [], sections: [], now, startOfWeek: 'monday' }).tasks.map(
      (item) => item.id
    )

  it('deadline: X e {X}, em inglês e em português', () => {
    expect(ids('deadline: today')).toEqual(['dl-today'])
    expect(ids('prazo: hoje')).toEqual(['dl-today'])
    expect(ids('{hoje}')).toEqual(['dl-today'])
    expect(ids('{20 dez}')).toEqual(['dl-later'])
  })

  it('antes e depois de uma data, e sem prazo', () => {
    expect(ids('deadline before: today')).toEqual(['dl-past'])
    expect(ids('prazo antes de: hoje')).toEqual(['dl-past'])
    expect(ids('deadline after: today')).toEqual(['dl-later'])
    expect(ids('prazo depois de: hoje')).toEqual(['dl-later'])
    expect(ids('no deadline')).toEqual(['dl-none'])
    expect(ids('sem prazo')).toEqual(['dl-none'])
    // The due date is another thing: "hoje" is by due date.
    expect(ids('hoje')).toEqual(['dl-none'])
  })
})
