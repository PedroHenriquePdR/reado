import { describe, expect, it } from 'vitest'
import { createTranslator } from '@shared/i18n'
import { localIso, TEST_NOW as NOW } from '@shared/testing/clock'
import { makeLabel, makeProject, makeSection, makeTask as task } from '@shared/testing/factories'
import type { Label, Task } from '@shared/types'
import { compileFilter, filterDefaults, formatFilterIssue, runFilter, validateFilter } from './filter'

const projects = [
  makeProject({ id: 'p1', name: 'Trabalho', color: 'blue' }),
  makeProject({ id: 'p2', name: 'Meu Projeto', color: 'green' })
]

const labels = [
  makeLabel({ id: 'l1', name: 'urgente', color: 'red' }),
  makeLabel({ id: 'l2', name: 'trabalho', color: 'blue' }),
  makeLabel({ id: 'l3', name: 'café da manhã', color: 'orange' })
]

const tasks: Task[] = [
  task({
    id: 't1',
    content: 'Preparar proposta comercial',
    projectId: 'p1',
    labelIds: ['l1', 'l2'],
    priority: 1,
    dueDate: '2026-12-04'
  }),
  task({ id: 't2', content: 'Comprar café', dueDate: '2026-12-03', labelIds: ['l3'] }),
  task({ id: 't3', content: 'Ler livro', priority: 3, projectId: 'p2' }),
  task({ id: 't4', content: 'Arquivar contrato', isCompleted: true }),
  task({ id: 't5', content: 'Revisar tarefas sem data', isRecurring: true, recurrence: 'FREQ=DAILY' }),
  task({ id: 't6', content: 'Ver foo:bar', parentId: 't3' })
]

const context = { tasks, projects, labels, now: NOW }
const ids = (query: string, extra: Partial<typeof context> = {}): string[] =>
  runFilter(query, { ...context, ...extra }).tasks.map((item) => item.id)
const pt = createTranslator('pt-BR')

describe('filtros: consultas já usadas continuam iguais', () => {
  it('valida sintaxe', () => {
    expect(validateFilter('today & @urgente').valid).toBe(true)
    expect(validateFilter('(today | overdue) & !completed').valid).toBe(true)
    expect(validateFilter('today & (p1')).toEqual({ valid: false, error: { code: 'unclosedParen' } })
    expect(validateFilter('').error).toEqual({ code: 'empty' })
    expect(validateFilter('today &').error).toEqual({ code: 'incomplete' })
    expect(validateFilter('today )').error).toEqual({
      code: 'unexpectedToken',
      params: { token: ')', position: 7 }
    })
  })

  it('combina com E implícito, &, |, ! e parênteses', () => {
    expect(ids('today @urgente')).toEqual(['t1'])
    expect(ids('(today | overdue) & !completed').sort()).toEqual(['t1', 't2'])
    expect(ids('today & p1')).toEqual(['t1'])
    expect(ids('#Trabalho & !completed')).toEqual(['t1'])
    expect(ids('today & @trabalho & !completed')).toEqual(['t1'])
  })

  it('projeto, prioridade, sem data, conclusão e texto', () => {
    expect(ids('#Trabalho')).toEqual(['t1'])
    expect(ids('#inbox').sort()).toEqual(['t2', 't4', 't5', 't6'])
    expect(ids('p3')).toEqual(['t3'])
    expect(ids('no date').sort()).toEqual(['t3', 't4', 't5', 't6'])
    expect(ids('completed')).toEqual(['t4'])
    expect(ids('café')).toEqual(['t2'])
    expect(ids('recurring')).toEqual(['t5'])
    expect(ids('subtask')).toEqual(['t6'])
  })

  it('erro de sintaxe não quebra a interface', () => {
    const result = runFilter('today & (p1', context)
    expect(result).toMatchObject({ valid: false, error: { code: 'unclosedParen' }, tasks: [] })
    expect(formatFilterIssue(result.error!, pt)).toBe('Parêntese não fechado')
  })
})

describe('filtros: datas (E6a, E6c)', () => {
  const days = [
    '2026-11-29',
    '2026-11-30',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
    '2026-12-06',
    '2026-12-07',
    '2026-12-10',
    '2026-12-11',
    '2026-12-13',
    '2026-12-14'
  ]
  const dated = days.map((dueDate) => task({ id: dueDate, content: `Vence ${dueDate}`, dueDate }))
  const due = (query: string, startOfWeek?: 'monday' | 'sunday'): string[] =>
    runFilter(query, { tasks: dated, projects, labels, now: NOW, startOfWeek }).tasks.map(
      (item) => item.id
    )

  it('próximos 7 dias vai de hoje até hoje+6, e due:week é o mesmo', () => {
    const expected = ['2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-10']
    expect(due('próximos 7 dias')).toEqual(expected)
    expect(due('Next 7 Days')).toEqual(expected)
    expect(due('due:week')).toEqual(expected)
  })

  it('esta semana segue o início da semana das preferências', () => {
    expect(due('esta semana')).toEqual([
      '2026-11-30',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06'
    ])
    expect(due('this week', 'sunday')).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05'
    ])
  })

  it('próxima semana é a semana seguinte do calendário', () => {
    expect(due('próxima semana')).toEqual(['2026-12-07', '2026-12-10', '2026-12-11', '2026-12-13'])
    expect(due('semana que vem')).toEqual(due('next week'))
    expect(due('next week', 'sunday')).toEqual([
      '2026-12-06',
      '2026-12-07',
      '2026-12-10',
      '2026-12-11'
    ])
  })

  it('hoje, amanhã e ontem em português e inglês', () => {
    expect(due('hoje')).toEqual(['2026-12-04'])
    expect(due('Amanhã')).toEqual(due('tomorrow'))
    expect(due('amanha')).toEqual(['2026-12-05'])
    expect(due('ontem')).toEqual(['2026-12-03'])
    expect(due('due:hoje')).toEqual(['2026-12-04'])
    expect(due('due:2026-12-10')).toEqual(['2026-12-10'])
  })
})

describe('filtros: atrasadas consideram a hora (E6d)', () => {
  const timed = [
    task({ id: 'manha', content: 'Às 9h', dueDate: '2026-12-04', dueDatetime: localIso(2026, 12, 4, 9, 0) }),
    task({ id: 'tarde', content: 'Às 11h', dueDate: '2026-12-04', dueDatetime: localIso(2026, 12, 4, 11, 0) }),
    task({ id: 'hoje', content: 'Hoje sem hora', dueDate: '2026-12-04' }),
    task({ id: 'ontem', content: 'Ontem sem hora', dueDate: '2026-12-03' }),
    task({ id: 'feita', content: 'Feita', dueDate: '2026-12-03', isCompleted: true })
  ]
  const run = (query: string): string[] =>
    runFilter(query, { tasks: timed, projects, labels, now: NOW }).tasks.map((item) => item.id)

  it('vence às 9h está atrasada às 10h; hoje sem hora e concluídas não', () => {
    for (const query of ['overdue', 'atrasadas', 'vencidas', 'due:overdue']) {
      expect(run(query)).toEqual(['manha', 'ontem'])
    }
  })

  it('o dia continua o mesmo: "hoje" inclui a das 9h', () => {
    expect(run('today')).toEqual(['manha', 'tarde', 'hoje'])
  })
})

describe('filtros: apelidos em português (E6b)', () => {
  it('cada palavra-chave tem a forma em português', () => {
    expect(ids('sem data')).toEqual(ids('no date'))
    expect(ids('sem-data')).toEqual(ids('no-date'))
    expect(ids('concluídas')).toEqual(['t4'])
    expect(ids('Concluída')).toEqual(['t4'])
    expect(ids('recorrentes')).toEqual(['t5'])
    expect(ids('subtarefas')).toEqual(['t6'])
    expect(ids('!sem data & p1')).toEqual(['t1'])
  })

  it('"concluida." deixou de ser palavra-chave', () => {
    expect(ids('concluida.')).toEqual([])
  })
})

describe('filtros: aspas e nomes com espaço (E6e)', () => {
  it('frase entre aspas é texto, não palavra-chave', () => {
    expect(ids('"sem data"')).toEqual(['t5'])
    expect(ids("'today'")).toEqual([])
  })

  it('aceita #"projeto", @"etiqueta" e search:"texto"', () => {
    expect(ids('#"Meu Projeto"')).toEqual(['t3'])
    expect(ids('@"Café da manhã"')).toEqual(['t2'])
    expect(ids('search:"proposta comercial"')).toEqual(['t1'])
    expect(ids('search:livro')).toEqual(['t3'])
  })

  it('aspas sem fechar são erro', () => {
    expect(runFilter('#"Meu Projeto', context).error).toEqual({ code: 'unclosedQuote' })
  })
})

describe('filtros: avisos (E6f)', () => {
  it('etiqueta ou projeto que não existe: vale a consulta, sem tarefas, com aviso', () => {
    const label = runFilter('@inexistente', context)
    expect(label).toMatchObject({ valid: true, tasks: [] })
    expect(label.warnings).toEqual([{ code: 'unknownLabel', params: { name: 'inexistente' } }])
    expect(formatFilterIssue(label.warnings[0], pt)).toBe('A etiqueta @inexistente não existe')

    expect(runFilter('#Nada | #Nada', context).warnings).toEqual([
      { code: 'unknownProject', params: { name: 'Nada' } }
    ])
  })

  it('prefixo desconhecido vira busca de texto, com aviso', () => {
    const result = runFilter('foo:bar', context)
    expect(result.tasks.map((item) => item.id)).toEqual(['t6'])
    expect(result.warnings).toEqual([{ code: 'unknownPrefix', params: { prefix: 'foo:' } }])
  })

  it('due: e created: inválidos avisam', () => {
    expect(runFilter('due:depois', context).warnings).toEqual([
      { code: 'invalidDue', params: { value: 'depois' } }
    ])
    // Since E22a created: takes natural language ("ontem" is valid); nonsense still warns.
    expect(runFilter('created:talvez', context).warnings[0].code).toBe('invalidCreated')
    expect(runFilter('due:amanhã | due:none', context).warnings).toEqual([])
  })
})

describe('filtros: compilação única (E6g)', () => {
  it('reaproveita a consulta compilada enquanto etiquetas e projetos não mudam', () => {
    const first = compileFilter('@nova & today', context)
    expect(compileFilter('@nova & today', context)).toBe(first)
    expect('warnings' in first && first.warnings[0]?.code).toBe('unknownLabel')

    const newLabels: Label[] = [...labels, makeLabel({ id: 'l9', name: 'nova', color: 'grey' })]
    const second = compileFilter('@nova & today', { ...context, labels: newLabels })
    expect(second).not.toBe(first)
    expect('warnings' in second && second.warnings).toEqual([])
  })

  it('20 filtros em 10 mil tarefas cabem no orçamento', () => {
    const many = Array.from({ length: 10_000 }, (_, index) =>
      task({
        id: `perf-${index}`,
        content: `Tarefa ${index} ${index % 7 === 0 ? 'café' : 'chá'}`,
        dueDate: index % 3 === 0 ? null : `2026-12-${String((index % 28) + 1).padStart(2, '0')}`,
        priority: ((index % 4) + 1) as Task['priority'],
        labelIds: index % 5 === 0 ? ['l1'] : [],
        projectId: index % 2 === 0 ? 'p1' : null
      })
    )
    const queries = [
      'today',
      'overdue',
      'próximos 7 dias',
      'esta semana',
      'p1 & @urgente',
      '#Trabalho & !completed',
      'sem data',
      'café',
      '(today | overdue) & p2',
      'search:"tarefa 9"',
      '#inbox & p4',
      'next week',
      'due:week & @urgente',
      '!@urgente & p3',
      'amanhã | ontem',
      'chá & #Trabalho',
      'recurring | subtask',
      'due:2026-12-10',
      'created:today',
      'all'
    ]
    const start = performance.now()
    for (const query of queries) {
      runFilter(query, { tasks: many, projects, labels, now: NOW })
    }
    expect(performance.now() - start).toBeLessThan(1_500)
  })
})

describe('filtros: tarefa criada na visão do filtro (E32.5)', () => {
  it('herda projeto, etiquetas, data e prioridade dos termos ligados por E', () => {
    expect(filterDefaults('#Trabalho & @urgente & hoje & p1', context, NOW)).toEqual({
      projectId: 'p1',
      labelIds: ['l1'],
      dueDate: '2026-12-04',
      priority: 1
    })
    expect(filterDefaults('#inbox amanhã', context, NOW)).toEqual({ projectId: null, dueDate: '2026-12-05' })
  })

  it('OU, NÃO e consultas inválidas não dão padrão', () => {
    expect(filterDefaults('#Trabalho | #"Meu Projeto"', context, NOW)).toEqual({})
    expect(filterDefaults('!@urgente', context, NOW)).toEqual({})
    expect(filterDefaults('hoje & (p1', context, NOW)).toEqual({})
  })
})

describe('nomes compostos no filtro (E108)', () => {
  it('usa o nome conhecido mais longo e preserva operadores e critérios seguintes', () => {
    const more = [...projects, makeProject({ id: 'short', name: 'Meu' }), makeProject({ id: 'long', name: 'Meu Projeto Novo' })]
    const data = { projects: more, tasks: [
      ...tasks,
      task({ id: 't7', projectId: 'p2', content: 'Outro', priority: 1 }),
      task({ id: 't8', projectId: 'long', content: 'Outro', priority: 3 })
    ] }
    expect(ids('#Meu Projeto p3', data)).toEqual(['t3'])
    expect(ids('#Meu Projeto Novo p3', data)).toEqual(['t8'])
    expect(ids('##Meu Projeto & !p1')).toEqual(['t3'])
    expect(ids('p:Meu Projeto | @cafe da manha')).toEqual(['t2', 't3'])
    expect(ids('№Meu Projeto')).toEqual(['t3'])
    expect(ids('#Trabalho p1')).toEqual(['t1'])
    expect(ids('#Trabalho p2')).toEqual([])
    expect(ids('#"Meu Projeto" & Ler')).toEqual(['t3'])
    expect(ids('#Meu Projeto extra')).toEqual([])
    expect(filterDefaults('#Meu Projeto @café da manhã', context, NOW)).toEqual({ projectId: 'p2', labelIds: ['l3'] })
  })
  it('reconhece seções com espaços sem absorver o filtro seguinte', () => {
    const sections = [makeSection({ id: 's', name: 'Em curso', projectId: 'p1' })]
    const data = { ...context, sections, tasks: [
      task({ id: 'a', projectId: 'p1', content: 'Etapa', sectionId: 's', priority: 2 }),
      task({ id: 'b', projectId: 'p1', content: 'Etapa', priority: 2 }),
      task({ id: 'c', projectId: 'p1', content: 'Etapa', sectionId: 's', priority: 3 })
    ] }
    expect(runFilter('/Em curso p2', data).tasks.map((t) => t.id)).toEqual(['a'])
    const view = { ...context, sections: [makeSection({ id: 'h', projectId: 'p1', name: 'Para hoje' })] }
    expect(filterDefaults('/Para hoje p2', view, NOW)).toEqual({ priority: 2 })
  })
})
