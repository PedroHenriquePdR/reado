import { describe, expect, it } from 'vitest'
import { groupingsFor, SORTS } from '@shared/view-options'
import {
  bulkTaskSchema,
  activityQuerySchema, completionsListSchema,
  commentCreateSchema,
  commentDeleteSchema,
  commentUpdateSchema,
  filterCreateSchema,
  filterDuplicateSchema,
  filterUpdateSchema,
  labelUpdateSchema,
  projectCreateSchema,
  reminderCreateSchema,
  settingsUpdateSchema,
  copyTextSchema,
  taskCreateSchema,
  taskUpdateSchema
} from './validation'

describe('validação do IPC (E30b)', () => {
  it('valida a referência da inserção e não aceita dados da cópia enviados pelo renderer (E131)', () => {
    const data = { name: 'Viagem', query: 'p1' }
    const anchor = { id: 'f', position: 'above', expectedOrder: 2 }
    expect(filterCreateSchema.parse({ ...data, placement: anchor })).toEqual({ ...data, placement: anchor })
    for (const patch of [{ position: 'last' }, { id: '' }, { name: 'A' }, { expectedOrder: null }, { expectedOrder: Infinity }]) {
      expect(filterCreateSchema.safeParse({ ...data, placement: { ...anchor, ...patch } }).success).toBe(false)
    }
    expect(filterDuplicateSchema.parse({ id: 'f' })).toEqual({ id: 'f' })
    for (const payload of [{ id: '' }, { id: 7 }, { id: 'f', name: 'A' }, { id: 'f', query: 'p1' }]) {
      expect(filterDuplicateSchema.safeParse(payload).success).toBe(false)
    }
  })

  it('valida os limites da duplicação em lote sem admitir alterações extras (E129)', () => {
    const action = 'duplicate'
    const ids = Array.from({ length: 10_000 }, (_, i) => String(i))
    expect(bulkTaskSchema.parse({ action, ids })).toEqual({ action, ids })
    for (const input of [{ ids: [] }, { ids: [''] }, { ids: [7] }, { ids: [...ids, 'extra'] }, { ids: ['a'], priority: 1 }]) {
      expect(bulkTaskSchema.safeParse({ action, ...input }).success).toBe(false)
    }
  })

  it('aceita só as sete paletas locais e recusa uma alteração mista inválida (E127)', () => {
    for (const themePalette of ['reado', 'moonstone', 'tangerine', 'kale', 'blueberry', 'lavender', 'raspberry']) {
      const patch = { themePalette, theme: 'dark' }
      expect(settingsUpdateSchema.parse({ patch })).toEqual({ patch })
    }
    for (const themePalette of ['__proto__', 'red', 'dark', 'moonstone ', ['reado'], null, true, 1, {}]) {
      expect(settingsUpdateSchema.safeParse({ patch: { theme: 'light', themePalette } }).success).toBe(false)
    }
  })

  it('o favorito opcional de um filtro novo deve ser booleano (E125)', () => {
    const filter = { name: 'Leitura', query: 'p3' }
    for (const isFavorite of [true, false]) {
      expect(filterCreateSchema.parse({ ...filter, isFavorite })).toEqual({ ...filter, isFavorite })
    }
    expect(filterCreateSchema.safeParse({ ...filter, isFavorite: 'false' }).success).toBe(false)
    expect(filterCreateSchema.safeParse({ ...filter, isFavorite: 1 }).success).toBe(false)
    expect(filterCreateSchema.safeParse({ ...filter, isFavorite: null }).success).toBe(false)
  })

  it('confere a base completa do editor sem reescrever a cor de um backup antigo (E125)', () => {
    const base = { name: 'Teste', color: 'purple', isFavorite: false }
    const patch = { id: 'x', name: 'Novo' }
    expect(labelUpdateSchema.parse({ ...patch, expected: base }).expected).toEqual(base)
    const filter = { ...base, query: 'hoje' }
    expect(filterUpdateSchema.parse({ ...patch, expected: filter }).expected).toEqual(filter)
    expect(labelUpdateSchema.safeParse({ ...patch, expected: filter }).success).toBe(false)
    expect(filterUpdateSchema.safeParse({ ...patch, expected: base }).success).toBe(false)
    expect(filterUpdateSchema.safeParse({ ...patch, expected: { ...filter, id: 'x' } }).success).toBe(false)
  })

  it('aceita data/hora ISO de toISOString e recusa texto livre', () => {
    const iso = new Date(2026, 11, 4, 14, 30).toISOString()
    expect(taskCreateSchema.safeParse({ content: 'x', dueDatetime: iso }).success).toBe(true)
    expect(taskCreateSchema.safeParse({ content: 'x', dueDatetime: 'amanhã 14h' }).success).toBe(false)
    expect(reminderCreateSchema.safeParse({ taskId: 't', remindAt: iso }).success).toBe(true)
    expect(reminderCreateSchema.safeParse({ taskId: 't', remindAt: '2026-12-04' }).success).toBe(false)
  })

  it('aceita as regras que o parser gera e recusa recorrências que o app não sabe avançar', () => {
    for (const rule of [
      'FREQ=DAILY',
      'FREQ=WEEKLY;BYDAY=MO',
      'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
      'FREQ=WEEKLY;INTERVAL=2',
      'FREQ=MONTHLY;BYMONTHDAY=15',
      'FREQ=YEARLY',
      // E48b: hours, quarters, the last day and the nth workday of a month.
      'FREQ=HOURLY;INTERVAL=3',
      'FREQ=MONTHLY;INTERVAL=3',
      'FREQ=MONTHLY;BYMONTHDAY=-1',
      'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=3'
    ]) {
      expect(taskUpdateSchema.safeParse({ id: 't', recurrence: rule }).success, rule).toBe(true)
    }
    for (const rule of ['FREQ=MINUTELY', 'lixo', 'FREQ=DAILY;BYHOUR=9', 'FREQ=DAILY;INTERVAL=0']) {
      expect(taskUpdateSchema.safeParse({ id: 't', recurrence: rule }).success, rule).toBe(false)
    }
    expect(taskUpdateSchema.safeParse({ id: 't', recurrence: null }).success).toBe(true)
  })

  it('cores só da paleta (inclui a pink antiga das etiquetas automáticas)', () => {
    expect(projectCreateSchema.safeParse({ name: 'P', color: 'salmon' }).success).toBe(true)
    expect(labelUpdateSchema.safeParse({ id: 'l', color: 'pink' }).success).toBe(true)
    // Old names are kept for older backups, but saved under the official name (E39).
    expect(labelUpdateSchema.parse({ id: 'l', color: 'pink' }).color).toBe('salmon')
    expect(projectCreateSchema.parse({ name: 'P', color: 'lime_green' }).color).toBe('lime_green')
    expect(projectCreateSchema.safeParse({ name: 'P', color: 'fúcsia' }).success).toBe(false)
    expect(projectCreateSchema.safeParse({ name: 'P', color: 'neon' }).success).toBe(false)
  })

  it('limita tamanhos', () => {
    expect(taskCreateSchema.safeParse({ content: 'a'.repeat(2_000) }).success).toBe(true)
    expect(taskCreateSchema.safeParse({ content: 'a'.repeat(2_001) }).success).toBe(false)
    expect(projectCreateSchema.safeParse({ name: 'n'.repeat(201) }).success).toBe(false)
    expect(taskUpdateSchema.safeParse({ id: 't', childOrder: Number.NaN }).success).toBe(false)
  })

  it('anexos só por token, nunca por caminho (E30d)', () => {
    const file = { name: 'a.txt', size: 1, mimeType: 'text/plain' }
    expect(
      commentCreateSchema.safeParse({ taskId: 't', content: 'c', attachments: [{ ...file, token: 'abc' }] })
        .success
    ).toBe(true)
    expect(
      commentCreateSchema.safeParse({
        taskId: 't',
        content: 'c',
        attachments: [{ ...file, path: '/etc/passwd' }]
      }).success
    ).toBe(false)
  })
})

describe('consulta de filtro até 1.024 caracteres, como no original (E22, decisão 23)', () => {
  it('aceita 1.024 e recusa 1.025, ao criar e ao editar', () => {
    const query = (length: number): string => 'a'.repeat(length)
    expect(filterCreateSchema.safeParse({ name: 'F', query: query(1_024) }).success).toBe(true)
    expect(filterCreateSchema.safeParse({ name: 'F', query: query(1_025) }).success).toBe(false)
    expect(filterUpdateSchema.safeParse({ id: 'f1', query: query(1_024) }).success).toBe(true)
    expect(filterUpdateSchema.safeParse({ id: 'f1', query: query(1_025) }).success).toBe(false)
  })
})

describe('comentário até 15.000 caracteres, como no original (E19e)', () => {
  it('aceita 15.000 e recusa 15.001, ao criar e ao editar', () => {
    const text = (length: number): string => 'a'.repeat(length)
    expect(commentCreateSchema.safeParse({ taskId: 't1', content: text(15_000) }).success).toBe(true)
    expect(commentCreateSchema.safeParse({ taskId: 't1', content: text(15_001) }).success).toBe(false)
    expect(commentUpdateSchema.safeParse({ id: 'c1', content: text(15_000) }).success).toBe(true)
    expect(commentUpdateSchema.safeParse({ id: 'c1', content: text(15_001) }).success).toBe(false)
  })
})

describe('opções de visão nas configurações (E42e)', () => {
  it('aceita toda ordenação e agrupamento que alguma visão oferece', () => {
    const views = ['inbox', 'today', 'upcoming', 'project', 'label', 'filter'] as const
    for (const sortBy of SORTS) {
      for (const groupBy of views.flatMap((view) => groupingsFor(view))) {
        const parsed = settingsUpdateSchema.safeParse({ patch: { viewOptions: { inbox: { sortBy, sortDirection: 'asc', groupBy } } } })
        expect(parsed.success, `${sortBy}/${groupBy}`).toBe(true)
      }
    }
  })
})

describe('limites da decisão 23 (E47b)', () => {
  it('até 100 etiquetas por tarefa, como no original', () => {
    const ids = (count: number) => Array.from({ length: count }, (_, index) => `l${index}`)
    expect(taskCreateSchema.safeParse({ content: 'x', labelIds: ids(100) }).success).toBe(true)
    expect(taskCreateSchema.safeParse({ content: 'x', labelIds: ids(101) }).success).toBe(false)
  })

  it('copiar como texto aceita o nome e a descrição inteiros', () => {
    expect(copyTextSchema.safeParse({ text: 'x'.repeat(2_000 + 1 + 20_000) }).success).toBe(true)
  })
})

describe('prazo em lote (E115)', () => {
  it('exige uma data civil ou a retirada explícita do prazo', () => {
    const input = { action: 'deadline', ids: ['t1', 't2'] }
    for (const deadline of ['2028-02-29', null]) {
      expect(bulkTaskSchema.safeParse({ ...input, deadline }).success).toBe(true)
    }
    for (const deadline of ['2026-02-29', '2027-04-31', '2026-12-18T08:30:00Z', '', undefined]) {
      expect(bulkTaskSchema.safeParse({ ...input, deadline }).success).toBe(false)
    }
    expect(bulkTaskSchema.safeParse({ ...input, deadline: null, dueDate: null }).success).toBe(false)
    expect(bulkTaskSchema.safeParse({ ...input, deadline: null, ids: [] }).success).toBe(false)
  })
})

it('recusa contagem e fim inválidos antes de gravar uma recorrência (E132)', () => {
  const base = { content: 'Agendar', dueDate: '2026-01-01' }
  for (const end of ['COUNT=+2', 'COUNT=2;COUNT=3', 'UNTIL=20260230T235959Z']) {
    const recurrence = 'FREQ=HOURLY;' + end
    expect(taskCreateSchema.safeParse({ ...base, recurrence }).success).toBe(false)
    expect(taskUpdateSchema.safeParse({ id: 't', recurrence }).success).toBe(false)
  }
})

it('E132: nenhuma linha extra ou parte inválida passa na gravação da regra', () => {
  for (const recurrence of ['FREQ=HOURLY\nCOUNT=+2', 'FREQ=DAILY\r\nUNTIL=20260230', 'EXRULE:FREQ=DAILY',
    'FREQ=HOURLY;BYSETPOS=0', 'FREQ=HOURLY;BYDAY=XX']) {
    expect(taskCreateSchema.safeParse({ content: 'Teste', recurrence }).success, recurrence).toBe(false)
    expect(taskUpdateSchema.safeParse({ id: 't', recurrence }).success, recurrence).toBe(false)
  }
})

it('E147: a criação admite somente avisos fixos ou relativos válidos e sem id externo', () => {
  const fixed = { remindAt: '2032-02-11T11:45:00.000Z' }
  const lead = { relativeMinutes: 10_080 }
  const data = { content: 'Sair', reminders: [fixed, lead] }
  expect(taskCreateSchema.parse(data)).toEqual(data)
  for (const item of [{}, { ...fixed, ...lead }, { ...lead, taskId: 'x' }, { relativeMinutes: 1.4 },
    { relativeMinutes: -1 }, { relativeMinutes: 10_081 }, { remindAt: '2032-02-31T12:00:00Z' }]) {
    expect(taskCreateSchema.safeParse({ content: 'Sair', reminders: [item] }).success).toBe(false)
  }
})

it('E148: o IPC limita a alteração de Mostrar à visão e ao modo declarados', () => {
  const before = { sortBy: 'manual', sortDirection: 'asc', groupBy: 'default' }
  const edit = { key: 'inbox', before }
  const patch = { viewOptions: { inbox: before } }
  const accept = (viewEdit: unknown, data: unknown = patch) => settingsUpdateSchema.safeParse({ patch: data, viewEdit }).success
  expect(accept(edit)).toBe(true)
  expect(accept({ ...edit, key: 'today' })).toBe(false)
  expect(accept({ ...edit, project: { from: 'list', to: 'table' } })).toBe(false)
  expect(accept(edit, { ...patch, theme: 'dark' })).toBe(false)
  expect(accept(edit, { viewOptions: { ...patch.viewOptions, today: before } })).toBe(false)
  expect(accept({ ...edit, key: 'other' }, { viewOptions: { other: before } })).toBe(false)
  expect(accept({ ...edit, before: { ...before, filterBy: { priorities: [0] } } })).toBe(false)
})

it('E149: novos destinos só acompanham a criação sem IDs incompatíveis', () => {
  const base = { content: 'Verificar', newProjectName: 'Projeto novo', newSectionName: 'Tabela' }
  expect(taskCreateSchema.parse(base)).toEqual(base)
  for (const invalid of [
    { ...base, projectId: 'existente' }, { ...base, sectionId: 's' }, { ...base, parentId: 'pai' },
    { ...base, newProjectName: ' ' }, { ...base, newSectionName: 1 },
    { content: 'Ler', newSectionName: 'Sem projeto' }
  ]) expect(taskCreateSchema.safeParse(invalid).success).toBe(false)
})

it('E152: valida período, cursor de conclusão e tamanho de página no IPC', () => {
  const token = { completedAt: '2032-02-29T14:30:00.000Z', id: 'task:' + 'a'.repeat(100) + ':2032-02-29' }
  const page = { before: token, projectId: null, since: '2032-02-01', until: '2032-02-29', limit: 51 }
  expect(completionsListSchema.parse(page)).toEqual(page)
  const fingerprint = 'e'.repeat(64)
  expect(completionsListSchema.safeParse({ before: { legacyRow: 7, fingerprint } }).success).toBe(true)
  for (const legacyRow of [-1, 0, 1.5, Number.MAX_SAFE_INTEGER + 1, '7']) {
    expect(completionsListSchema.safeParse({ before: { legacyRow, fingerprint } }).success).toBe(false)
  }
  for (const value of [undefined, true, 'a', 'X'.repeat(64), 'e'.repeat(65)]) {
    expect(completionsListSchema.safeParse({ before: { legacyRow: 7, fingerprint: value } }).success).toBe(false)
  }
  for (const patch of [{ limit: 0 }, { limit: 2001 }, { limit: 1.5 }, { before: {} }, { before: { ...token, id: '' } },
    { before: { ...token, completedAt: 'x' } }, { until: '2031-02-29' }, { until: '2032-01-31' }]) {
    expect(completionsListSchema.safeParse({ ...page, ...patch }).success).toBe(false)
  }
  expect(activityQuerySchema.safeParse({ from: '2032-02-31' }).success).toBe(false)
  expect(activityQuerySchema.safeParse({ from: '2032-03-01', to: '2032-02-29' }).success).toBe(false)
})

it('valida a versão lida na edição e na exclusão de comentário (E153)', () => {
  const expected = '1b'.repeat(32)
  const body = { id: 'c', expected }
  expect(commentUpdateSchema.safeParse({ ...body, content: 'B' }).success).toBe(true)
  expect(commentDeleteSchema.safeParse(body).success).toBe(true)
  expect(commentUpdateSchema.safeParse({ ...body, content: 't'.repeat(15_001) }).success).toBe(false)
  for (const bad of ['', 'x'.repeat(64), expected + 'a', { content: 't'.repeat(15_001) }, true, 5, null]) {
    const input = { id: 'c', expected: bad }
    expect(commentDeleteSchema.safeParse(input).success).toBe(false)
    expect(commentUpdateSchema.safeParse({ ...input, content: 'B' }).success).toBe(false)
  }
})
