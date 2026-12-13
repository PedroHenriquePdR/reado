import { describe, expect, it } from 'vitest'
import { formatDateKey } from './date'
import { isAppError } from './errors'
import {
  isTodoistInboxFile,
  mapTodoistPriority,
  mergeTodoistCsvFiles,
  todoistBackupProjectName,
  parseTodoistCsv,
  parseTodoistDueValue,
  parseTodoistJson,
  TODOIST_INBOX
} from './todoist-import'

describe('importação Todoist CSV', () => {
  const csv = `TYPE,CONTENT,DESCRIPTION,PRIORITY,INDENT,DATE
section,"Trabalho","",1,1,
task,"Tarefa, principal","desc",4,1,2026-12-10
task,"Subtarefa","",2,2,
note,"Nota importante","",1,3,
task,"Outra tarefa","",1,1,
`

  it('mapeia seções, tarefas, subtarefas e notas', () => {
    const data = parseTodoistCsv(csv, 'Projeto CSV')
    expect(data.projects[0].name).toBe('Projeto CSV')
    expect(data.sections).toHaveLength(1)
    expect(data.sections[0].name).toBe('Trabalho')
    expect(data.tasks).toHaveLength(3)
    expect(data.tasks[0].content).toBe('Tarefa, principal')
    // In the CSV, 1 is p1 and 4 is p4 (Todoist help; plan E49): this row says 4.
    expect(data.tasks[0].priority).toBe(4)
    expect(data.tasks[2].priority).toBe(1)
    expect(data.tasks[0].dueDate).toBe('2026-12-10')
    expect(data.tasks[1].parentKey).toBe(data.tasks[0].key)
    expect(data.tasks[1].sectionKey).toBe(data.sections[0].key)
    expect(data.tasks[2].parentKey).toBeNull()
  })

  it('a nota é um comentário da tarefa imediatamente anterior (E49, decisão 11)', () => {
    const data = parseTodoistCsv(csv, 'Projeto CSV')
    expect(data.tasks[1].description).toBe('')
    expect(data.tasks[1].comments).toEqual(['Nota importante'])
  })

  it('mapeia prioridades da API do Todoist (4 = p1) para o padrão do ReaDo', () => {
    expect(mapTodoistPriority(4)).toBe(1)
    expect(mapTodoistPriority(3)).toBe(2)
    expect(mapTodoistPriority(2)).toBe(3)
    expect(mapTodoistPriority(1)).toBe(4)
    expect(mapTodoistPriority('P2')).toBe(2)
  })
})

describe('importação Todoist JSON', () => {
  const json = JSON.stringify({
    projects: [{ id: 'p1', name: 'Projeto JSON', color: 'red', child_order: 1 }],
    sections: [{ id: 's1', project_id: 'p1', name: 'Seção JSON', section_order: 1 }],
    labels: [{ id: 'l1', name: 'urgente', color: 'red' }],
    items: [
      {
        id: 't1',
        content: 'Tarefa pai',
        description: 'desc',
        project_id: 'p1',
        section_id: 's1',
        priority: 4,
        child_order: 1,
        labels: ['l1'],
        due: { date: '2026-12-15' },
        deadline: { date: '2026-12-31', lang: 'pt' },
        duration: { amount: 45, unit: 'minute' }
      },
      {
        id: 't2',
        content: 'Tarefa filha',
        project_id: 'p1',
        section_id: 's1',
        parent_id: 't1',
        priority: 1,
        child_order: 2
      },
      {
        id: 't3',
        content: 'Tarefa concluída',
        project_id: 'p1',
        checked: true
      }
    ],
    notes: [{ item_id: 't1', content: 'Nota do JSON' }]
  })

  it('mapeia projetos, seções, labels, due e subtarefas', () => {
    const data = parseTodoistJson(json)
    expect(data.projects[0].name).toBe('Projeto JSON')
    expect(data.sections[0].name).toBe('Seção JSON')
    expect(data.tasks).toHaveLength(2)
    expect(data.tasks[0].labels).toEqual(['urgente'])
    expect(data.tasks[0].priority).toBe(1)
    expect(data.tasks[0].dueDate).toBe('2026-12-15')
    // The deadline comes along (plan E42a); a task without one has none.
    expect(data.tasks[0].deadline).toBe('2026-12-31')
    expect(data.tasks[1].deadline).toBeNull()
    // The duration too (plan E43e).
    expect(data.tasks[0]).toMatchObject({ durationAmount: 45, durationUnit: 'minute' })
    expect(data.tasks[1].durationAmount).toBeNull()
    // Notes are comments since E35b (decision 11), not part of the description.
    expect(data.tasks[0].description).not.toContain('Nota do JSON')
    expect(data.tasks[0].comments).toEqual(['Nota do JSON'])
    expect(data.tasks[1].parentKey).toBe(data.tasks[0].key)
    expect(data.skipped).toEqual({ completed: 1, deleted: 0, archived: 0 })
  })

  it('cria projeto padrão quando só há tarefas', () => {
    const data = parseTodoistJson(
      JSON.stringify({ tasks: [{ id: 1, content: 'Tarefa solta' }] })
    )
    expect(data.projects).toHaveLength(1)
    expect(data.tasks[0].projectKey).toBe(data.projects[0].key)
  })
})

const NOW = new Date(2026, 11, 4, 10, 0)

describe('vencimento do Todoist (E35a)', () => {
  it('separa dia e hora: só data, hora flutuante e instante fixo', () => {
    expect(parseTodoistDueValue('2026-12-10')).toEqual({ dueDate: '2026-12-10', dueDatetime: null })
    expect(parseTodoistDueValue('2026-12-10T15:00:00')).toEqual({
      dueDate: '2026-12-10',
      dueDatetime: new Date(2026, 11, 10, 15, 0).toISOString()
    })
    const instant = new Date('2026-12-08T12:00:00Z')
    expect(parseTodoistDueValue('2026-12-08T12:00:00Z')).toEqual({
      dueDate: formatDateKey(instant),
      dueDatetime: instant.toISOString()
    })
  })

  it('recusa datas impossíveis e texto livre', () => {
    expect(parseTodoistDueValue('2026-02-31')).toBeNull()
    expect(parseTodoistDueValue('2026-12-10T25:00:00')).toBeNull()
    expect(parseTodoistDueValue('Dec 10')).toBeNull()
    expect(parseTodoistDueValue(42)).toBeNull()
  })
})

describe('CSV: DATE pelo parser do Adicionar tarefa (E35a)', () => {
  const csv = (date: string): string => `TYPE,CONTENT,PRIORITY,INDENT,DATE\ntask,"Tarefa",1,1,"${date}"\n`
  const first = (date: string) => parseTodoistCsv(csv(date), 'P', NOW)

  it('"Dec 10" é o próximo 10 de dezembro, não 2001', () => {
    expect(first('Dec 10').tasks[0]).toMatchObject({ dueDate: '2026-12-10', dueDatetime: null })
  })

  it('texto com hora e recorrência', () => {
    expect(first('amanhã 15h').tasks[0]).toMatchObject({
      dueDate: '2026-12-05',
      dueDatetime: new Date(2026, 11, 5, 15, 0).toISOString()
    })
    expect(first('every monday').tasks[0]).toMatchObject({
      recurrence: 'FREQ=WEEKLY;BYDAY=MO',
      dueString: 'every monday',
      dueDate: '2026-12-07'
    })
  })

  it('repetição ou data que o parser não lê viram aviso', () => {
    expect(first('every 3rd friday').tasks[0]).toMatchObject({ dueDate: '2026-12-18', recurrence: 'FREQ=MONTHLY;BYDAY=3FR' })
    const repeat = first('every blue moon')
    expect(repeat.tasks[0].recurrence).toBeNull()
    expect(repeat.warnings).toEqual([
      { code: 'recurrenceNotRecognized', task: 'Tarefa', text: 'every blue moon' }
    ])
    const date = first('quando der')
    expect(date.tasks[0]).toMatchObject({ dueDate: null, recurrence: null })
    expect(date.warnings).toEqual([{ code: 'dateNotRecognized', task: 'Tarefa', text: 'quando der' }])
  })

  it('arquivo vazio e sem CONTENT têm código de erro', () => {
    const codeOf = (text: string): string | null => {
      try {
        parseTodoistCsv(text)
        return null
      } catch (error) {
        return isAppError(error) ? error.code : 'other'
      }
    }
    expect(codeOf('')).toBe('todoist.empty')
    expect(codeOf('TYPE,NAME\ntask,x\n')).toBe('todoist.noContentColumn')
  })
})

/** Plan E35b, part 1: projects, sections and labels of the Sync API export. */
describe('importação completa: projetos, seções e etiquetas (E35b)', () => {
  const sync = (patch: Record<string, unknown> = {}) =>
    JSON.stringify({
      projects: [
        { id: 'inbox', name: 'Inbox', inbox_project: true },
        { id: 'a', name: 'Casa', color: 'blue', is_favorite: true, view_style: 'board' },
        { id: 'b', name: 'Cozinha', parent_id: 'a', view_style: 'calendar' },
        { id: 'c', name: 'Armários', parent_id: 'b', icon: 'kitchen' },
        { id: 'd', name: 'Gavetas', parent_id: 'c' },
        { id: 'e', name: 'Talheres', parent_id: 'd' }
      ],
      sections: [
        { id: 's1', project_id: 'a', name: 'Feito', is_archived: true },
        { id: 's2', project_id: 'inbox', name: 'Triagem' }
      ],
      labels: [
        { id: 'l1', name: 'urgente', color: 'red', item_order: 2, is_favorite: true },
        { id: 'l2', name: 'casa', color: 'green', item_order: 1 }
      ],
      items: [
        { id: 't1', content: 'Na entrada', project_id: 'inbox', section_id: 's2' },
        { id: 't2', content: 'Na gaveta', project_id: 'e', labels: ['urgente'] }
      ],
      ...patch
    })

  it('a Caixa de entrada do Todoist vira a do ReaDo, sem projeto novo nem seção', () => {
    const data = parseTodoistJson(sync())
    expect(data.projects.map((project) => project.name)).not.toContain('Inbox')
    const inboxTask = data.tasks.find((task) => task.content === 'Na entrada')
    expect(inboxTask).toMatchObject({ projectKey: TODOIST_INBOX, sectionKey: null })
    expect(data.sections.map((section) => section.name)).not.toContain('Triagem')
    expect(data.warnings).toContainEqual({ code: 'inboxSections', count: 1 })
  })

  it('subprojetos com o pai, favorito, layout Calendário e o aviso de ícone', () => {
    const data = parseTodoistJson(sync())
    const byName = new Map(data.projects.map((project) => [project.name, project]))
    expect(byName.get('Casa')).toMatchObject({ parentKey: null, isFavorite: true, viewStyle: 'board' })
    expect(byName.get('Cozinha')).toMatchObject({ parentKey: byName.get('Casa')!.key, viewStyle: 'calendar' })
    expect(data.warnings).not.toContainEqual(expect.objectContaining({ code: 'viewStyleChanged' }))
    expect(data.warnings).toContainEqual({ code: 'projectIcon', project: 'Armários' })
  })

  it('seção arquivada entra arquivada, e as etiquetas vêm com cor, ordem e favorito', () => {
    const data = parseTodoistJson(sync())
    expect(data.sections.find((section) => section.name === 'Feito')).toMatchObject({ archived: true })
    expect(data.skipped.archived).toBe(0)
    expect(data.labels).toEqual([
      { name: 'casa', color: 'green', order: 1, isFavorite: false },
      { name: 'urgente', color: 'red', order: 2, isFavorite: true }
    ])
  })
})

/** Plan E35b, part 2: completed tasks, notes and reminders. */
describe('importação completa: concluídas, comentários e lembretes (E35b)', () => {
  const data = parseTodoistJson(
    JSON.stringify({
      projects: [{ id: 'a', name: 'Casa' }],
      items: [
        { id: 't1', content: 'Ativa', project_id: 'a', due: { date: '2026-12-10T15:00:00' } },
        { id: 't2', content: 'Feita', project_id: 'a', checked: true, completed_at: '2026-11-30T12:00:00Z', priority: 4 }
      ],
      notes: [
        { id: 'n1', item_id: 't1', content: 'Primeira nota' },
        { id: 'n2', item_id: 't1', content: 'Segunda nota' }
      ],
      project_notes: [{ id: 'pn1', project_id: 'a', content: 'Nota do projeto' }],
      reminders: [
        { id: 'r1', item_id: 't1', type: 'relative', minute_offset: 30 },
        { id: 'r2', item_id: 't1', type: 'absolute', due: { date: '2026-12-09T09:00:00Z' } },
        { id: 'r3', item_id: 't1', type: 'location', name: 'Casa' }
      ]
    })
  )

  it('as notas viram comentários, e não vão mais para a descrição', () => {
    const task = data.tasks.find((item) => item.content === 'Ativa')!
    expect(task.description).toBe('')
    expect(task.comments).toEqual(['Primeira nota', 'Segunda nota'])
    expect(data).toMatchObject({ projectComments: [{ content: 'Nota do projeto', projectKey: data.projects[0].key }] })
    expect(data.warnings).not.toContainEqual(expect.objectContaining({ code: 'projectNotes' }))
  })

  it('a concluída entra no histórico de conclusões, com a data e a prioridade', () => {
    expect(data.tasks.map((item) => item.content)).toEqual(['Ativa'])
    expect(data.completions).toEqual([
      { key: 'json-done-t2', content: 'Feita', projectKey: data.projects[0].key, completedAt: '2026-11-30T12:00:00.000Z', priority: 1 }
    ])
    expect(data.skipped.completed).toBe(0)
  })

  it('lembretes relativo e absoluto; o de local é pulado com aviso', () => {
    expect(data.tasks[0].reminders).toEqual([{ relativeMinutes: 30 }, { remindAt: '2026-12-09T09:00:00.000Z' }])
    expect(data.warnings).toContainEqual({ code: 'locationReminders', count: 1 })
  })
})

/** Plan E35b, part 3: filters, with warnings for tokens out of scope. */
describe('importação completa: filtros (E35b)', () => {
  it('nome, consulta, cor, ordem e favorito; aviso para o que é de equipe', () => {
    const data = parseTodoistJson(
      JSON.stringify({
        items: [{ id: 't', content: 'T' }],
        filters: [
          { id: 'f2', name: 'Equipe', query: 'assigned to: me & today', color: 'blue', item_order: 2 },
          { id: 'f1', name: 'Hoje p1', query: 'today & p1', color: 'red', item_order: 1, is_favorite: true },
          { id: 'f3', name: 'Apagado', query: 'p2', is_deleted: true }
        ]
      })
    )
    expect(data.filters).toEqual([
      { key: 'json-filter-f1', name: 'Hoje p1', query: 'today & p1', color: 'red', order: 1, isFavorite: true },
      { key: 'json-filter-f2', name: 'Equipe', query: 'assigned to: me & today', color: 'blue', order: 2, isFavorite: false }
    ])
    expect(data.warnings).toContainEqual({ code: 'filterUnsupported', filter: 'Equipe', token: 'assigned to' })
  })
})

describe('nomes do backup .zip do Todoist (E57)', () => {
  it('tira a extensão, a pasta e o [id] do nome do arquivo', () => {
    expect(todoistBackupProjectName('Trabalho [6Xm2ABcdEfGi].csv')).toBe('Trabalho')
    expect(todoistBackupProjectName('pasta/Casa e jardim [123].csv')).toBe('Casa e jardim')
    expect(todoistBackupProjectName('Projeto [com espaço].csv')).toBe('Projeto [com espaço]')
    expect(todoistBackupProjectName('Simples.csv')).toBe('Simples')
  })

  it('reconhece o arquivo da Entrada em inglês e português', () => {
    expect(isTodoistInboxFile('Inbox [abc].csv')).toBe(true)
    expect(isTodoistInboxFile('Entrada [abc].csv')).toBe(true)
    expect(isTodoistInboxFile('Caixa de Entrada.csv')).toBe(true)
    expect(isTodoistInboxFile('Inbox zero [abc].csv')).toBe(false)
  })

  it('junta os CSVs sem misturar as chaves e avisa das seções da Entrada', () => {
    const csv = 'TYPE,CONTENT,PRIORITY,INDENT\nsection,S,,\ntask,A,4,1\ntask,B,4,2\n'
    const merged = mergeTodoistCsvFiles([
      { name: 'Inbox [1].csv', data: parseTodoistCsv(csv, 'Inbox') },
      { name: 'P [2].csv', data: parseTodoistCsv(csv, 'P') }
    ])
    expect(merged.projects.map((project) => project.name)).toEqual(['P'])
    expect(merged.sections).toHaveLength(1)
    expect(new Set(merged.tasks.map((task) => task.key)).size).toBe(4)
    expect(merged.tasks.filter((task) => task.projectKey === TODOIST_INBOX)).toHaveLength(2)
    expect(merged.tasks.filter((task) => task.projectKey === TODOIST_INBOX).every((task) => task.sectionKey === null)).toBe(true)
    expect(merged.tasks[3].parentKey).toBe(merged.tasks[2].key)
    expect(merged.warnings).toContainEqual({ code: 'inboxSections', count: 1 })
  })
})

describe('descrição do projeto no JSON do Todoist (E55)', () => {
  it('traz a descrição do projeto, e vazia quando falta', () => {
    const data = parseTodoistJson(
      JSON.stringify({
        projects: [
          { id: '1', name: 'Com', color: 'blue', description: 'Metas do trimestre' },
          { id: '2', name: 'Sem', color: 'red' }
        ],
        items: [{ id: 'a', content: 'Tarefa', project_id: '1' }]
      })
    )
    expect(data.projects.map((project) => project.description)).toEqual(['Metas do trimestre', ''])
  })
})
