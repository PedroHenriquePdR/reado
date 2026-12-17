import { describe, expect, it } from 'vitest'
import { localIso } from '@shared/testing/clock'
import { redo, undo } from '../history'
import { createReminder, listReminders } from './reminders'
import { useTestDatabase } from '../testing/database'
import { getSqlite } from './database'
import { bulkTasks, createTask, deleteTask, getTask, reorderTasks, updateTask } from './tasks'

useTestDatabase()

describe('mudar a data da tarefa (E11a, E32.13)', () => {
  it('só o dia leva a hora junto e tira o texto antigo; o desfazer volta tudo', () => {
    const task = createTask({
      content: 'Dentista',
      dueDate: '2026-12-04',
      dueDatetime: localIso(2026, 12, 4, 15, 30),
      dueString: 'sexta 15h30'
    })
    expect(updateTask({ id: task.id, dueDate: '2026-12-10' })).toMatchObject({
      dueDate: '2026-12-10',
      dueDatetime: localIso(2026, 12, 10, 15, 30),
      dueString: null
    })

    undo()
    expect(getTask(task.id)).toMatchObject({
      dueDate: '2026-12-04',
      dueDatetime: localIso(2026, 12, 4, 15, 30),
      dueString: 'sexta 15h30'
    })
  })

  it('sem data limpa hora, texto e recorrência', () => {
    const task = createTask({
      content: 'Regar plantas',
      dueDate: '2026-12-04',
      dueString: 'todo dia',
      recurrence: 'FREQ=DAILY'
    })
    expect(updateTask({ id: task.id, dueDate: null })).toMatchObject({
      dueDate: null,
      dueDatetime: null,
      dueString: null,
      isRecurring: false,
      recurrence: null
    })
  })

  it('tirar só a hora mantém o dia', () => {
    const task = createTask({
      content: 'Reunião',
      dueDate: '2026-12-04',
      dueDatetime: localIso(2026, 12, 4, 9, 0)
    })
    expect(updateTask({ id: task.id, dueDatetime: null })).toMatchObject({
      dueDate: '2026-12-04',
      dueDatetime: null
    })
  })
})

describe('reagendar em lote (E12)', () => {
  it('cada tarefa vai para o dia novo com a sua hora, num passo só', () => {
    const timed = createTask({
      content: 'Com hora',
      dueDate: '2026-12-01',
      dueDatetime: localIso(2026, 12, 1, 9, 30)
    })
    const plain = createTask({ content: 'Sem hora', dueDate: '2026-11-28' })
    const steps = (getSqlite().prepare('SELECT COUNT(*) AS n FROM change_log').get() as { n: number }).n

    expect(bulkTasks({ action: 'schedule', ids: [timed.id, plain.id], dueDate: '2026-12-04' })).toMatchObject({
      count: 2
    })
    expect(getTask(timed.id)).toMatchObject({
      dueDate: '2026-12-04',
      dueDatetime: localIso(2026, 12, 4, 9, 30)
    })
    expect(getTask(plain.id)?.dueDate).toBe('2026-12-04')
    expect((getSqlite().prepare('SELECT COUNT(*) AS n FROM change_log').get() as { n: number }).n).toBe(
      steps + 1
    )

    expect(undo().action).toBe('task.schedule')
    expect([getTask(timed.id)?.dueDate, getTask(plain.id)?.dueDate]).toEqual(['2026-12-01', '2026-11-28'])
  })
})

describe('reagendar até o fim da série (E143)', () => {
  const day = (d: number) => '2036-12-' + d
  const instant = (d: number, hour = 9, ms = 123) => new Date(2036, 11, d, hour, 7, 45, ms).toISOString()
  const rule = 'FREQ=DAILY;UNTIL=20361215'
  const createSeries = (recurrence = rule) => createTask({
    content: 'Leitura', dueDate: day(14), dueDatetime: instant(14), recurrence,
    durationAmount: 45, durationUnit: 'minute'
  })
  const entries = () => getSqlite().prepare('SELECT * FROM change_log ORDER BY rowid').all()

  it('recusa o dia posterior sem alterar tarefa, lembrete, histórico ou Refazer', () => {
    const task = createSeries()
    const alarm = createReminder({ taskId: task.id, relativeMinutes: 30 })
    updateTask({ id: task.id, dueDate: day(15) })
    undo()
    // Undo has its own updatedAt. Compare against the exact state before the refusal.
    const restored = getTask(task.id)
    expect(restored).toMatchObject({ dueDate: day(14), dueDatetime: instant(14), recurrence: rule })
    const before = entries()
    expect(before.length).toBeGreaterThan(0)
    expect(() => updateTask({ id: task.id, dueDate: day(16) })).toThrow(/fim da repetição/)
    expect(getTask(task.id)).toEqual(restored)
    expect(listReminders(task.id)).toEqual([alarm])
    expect(entries()).toEqual(before)
    redo()
    expect(getTask(task.id)).toMatchObject({ dueDate: day(15), dueDatetime: instant(15), recurrence: rule })
    expect(listReminders(task.id)[0].remindAt).toBe(new Date(Date.parse(instant(15)) - 30 * 60000).toISOString())
  })

  it('respeita a fração de segundo no limite civil e permite retirar ou substituir a regra', () => {
    const task = createSeries('FREQ=DAILY;UNTIL=20361215T090745Z')
    expect(() => updateTask({ id: task.id, dueDate: day(15) })).toThrow(/fim da repetição/)
    const last = instant(15, 9, 0)
    expect(updateTask({ id: task.id, dueDate: day(15), dueDatetime: last }).dueDatetime).toBe(last)
    expect(() => updateTask({ id: task.id, dueDatetime: instant(15, 10) })).toThrow(/fim da repetição/)
    expect(updateTask({ id: task.id, dueDate: day(16), recurrence: 'FREQ=WEEKLY;COUNT=3' }))
      .toMatchObject({ dueDate: day(16), dueDatetime: instant(16, 9, 0), isRecurring: true })
    expect(updateTask({ id: task.id, dueDate: day(17), recurrence: null }).isRecurring).toBe(false)
  })

  it('uma série vencida reverte o lote inteiro, inclusive o primeiro lembrete', () => {
    const first = createTask({ content: 'Revisão', dueDate: day(12), dueDatetime: instant(12) })
    const alarm = createReminder({ taskId: first.id, relativeMinutes: 10 })
    const last = createSeries()
    const before = entries()
    expect(() => bulkTasks({ action: 'schedule', ids: [first.id, last.id], dueDate: day(16) }))
      .toThrow(/fim da repetição/)
    expect(getTask(first.id)).toEqual(first)
    expect(listReminders(first.id)).toEqual([alarm])
    expect(getTask(last.id)).toEqual(last)
    expect(entries()).toEqual(before)
  })

  it('sem hora também tem fim inclusivo e a edição de texto continua disponível', () => {
    const task = createTask({ content: 'Resumo', dueDate: day(13), recurrence: rule })
    expect(updateTask({ id: task.id, dueDate: day(15) })).toMatchObject({ dueDate: day(15), recurrence: rule })
    expect(() => updateTask({ id: task.id, dueDate: day(16) })).toThrow(/fim da repetição/)
    expect(updateTask({ id: task.id, description: 'Conferir' }).description).toBe('Conferir')
    expect(updateTask({ id: task.id, dueDate: null })).toMatchObject({ recurrence: null, isRecurring: false, dueDate: null })
  })
})

describe('primeira data dentro do período de repetição (E143)', () => {
  const expired = 'FREQ=DAILY;UNTIL=20000101'
  it('recusa criar com início explícito depois do limite, antes de gerar etiquetas', () => {
    expect(() => createTask({
      content: 'Revisão', dueDate: '2000-01-02', recurrence: expired, labelNames: ['Apoio']
    })).toThrow(/fim da repetição/)
    expect(getSqlite().prepare('SELECT * FROM tasks').all()).toHaveLength(0)
    expect(getSqlite().prepare('SELECT * FROM labels').all()).toHaveLength(0)
    expect(createTask({ content: 'Histórico', dueDate: '2000-01-01', recurrence: expired }))
      .toMatchObject({ dueDate: '2000-01-01', recurrence: expired })
  })

  it('uma regra já encerrada sem primeira data não cria tarefa', () => {
    expect(() => createTask({ content: 'Revisão', recurrence: expired })).toThrow(/fim da repetição/)
    expect(getSqlite().prepare('SELECT * FROM tasks').all()).toHaveLength(0)
  })

  it('uma regra já encerrada não transforma a tarefa sem data em série sem ocorrência', () => {
    const task = createTask({ content: 'Revisão' })
    expect(() => updateTask({ id: task.id, recurrence: expired })).toThrow(/fim da repetição/)
    expect(getTask(task.id)).toEqual(task)
  })
})

it('E143: a regra compara a data explícita com a mesma hora local usada na leitura', () => {
  const recurrence = 'FREQ=DAILY;UNTIL=20361215'
  const due = (day: number) => new Date(2036, 11, day, 9, 0, 0, 123).toISOString()
  expect(() => createTask({
    content: 'Fora do período', recurrence, dueDate: '2036-12-16', dueDatetime: due(15)
  })).toThrow(/fim da repetição/)
  const last = createTask({ content: 'Limite', recurrence, dueDate: '2036-12-15', dueDatetime: due(16) })
  expect(getTask(last.id)).toMatchObject({ dueDate: '2036-12-15', dueDatetime: due(15), dueLocalTime: '09:00:00.123' })
})

describe('E151: a lista de atrasadas pertence ao instante em que o menu foi aberto', () => {
  const entries = () => getSqlite().prepare('SELECT * FROM change_log ORDER BY rowid').all()
  const plan = () => {
    const first = createTask({ content: 'Uma', dueDate: '2036-03-14', dueDatetime: localIso(2036, 3, 14, 16, 10) })
    const alarm = createReminder({ taskId: first.id, relativeMinutes: 30 })
    const last = createTask({ content: 'Outra', dueDate: '2036-03-15' })
    const expected = [last, first].map(({ id, dueDate, dueDatetime }) => ({ id, dueDate, dueDatetime, isCompleted: false }))
    const input = { action: 'schedule' as const, ids: [first.id, last.id], dueDate: '2036-03-19', expected }
    return { first, alarm, last, input }
  }

  it.each(['mudou', 'foi excluída', 'sem verificação', 'duplicada', 'estranha'])('recusa o lote inteiro se a última tarefa %s', cause => {
    const { first, alarm, last, input } = plan()
    if (cause === 'mudou') updateTask({ id: last.id, dueDate: '2036-03-21' })
    if (cause === 'foi excluída') deleteTask(last.id)
    if (cause === 'sem verificação') input.expected.shift()
    if (cause === 'duplicada') input.expected[0] = input.expected[1]
    if (cause === 'estranha') input.expected[0].id = 'outra'
    const saved = getTask(last.id)
    const before = entries()
    expect(() => bulkTasks(input)).toThrow(/mudou durante a edição/)
    expect(entries()).toEqual(before)
    expect(getTask(first.id)).toEqual(first)
    expect(listReminders(first.id)).toEqual([alarm])
    expect(getTask(last.id)).toEqual(saved)
  })

  it('a ordem do conjunto não importa e uma edição de texto permanece', () => {
    const { first, last, input, alarm } = plan()
    updateTask({ id: last.id, content: 'Editada' })
    expect(bulkTasks(input)).toMatchObject({ count: 2 })
    expect(getTask(last.id)).toMatchObject({ content: 'Editada', dueDate: input.dueDate })
    expect(getTask(first.id)?.dueDatetime).toBe(localIso(2036, 3, 19, 16, 10))
    expect(undo().action).toBe('task.schedule')
    expect(getTask(first.id)?.dueDate).toBe(first.dueDate)
    expect(listReminders(first.id)).toEqual([alarm])
    expect(getTask(last.id)).toMatchObject({ content: 'Editada', dueDate: last.dueDate })
    redo()
    expect(getTask(first.id)?.dueDate).toBe(input.dueDate)
  })

  it('adiar uma data no limite reverte a primeira tarefa e preserva o Refazer', () => {
    const { first, alarm, last } = plan()
    updateTask({ id: last.id, dueDate: '9999-12-31' })
    updateTask({ id: last.id, content: 'Para refazer' })
    undo()
    const before = entries()
    expect(() => bulkTasks({ action: 'postpone', ids: [first.id, last.id] })).toThrow(/limite/)
    expect(getTask(first.id)).toEqual(first)
    expect(listReminders(first.id)).toEqual([alarm])
    expect(getTask(last.id)?.dueDate).toBe('9999-12-31')
    expect(entries()).toEqual(before)
    redo()
    expect(getTask(last.id)).toMatchObject({ content: 'Para refazer', dueDate: '9999-12-31' })
  })
})

describe('E151: a ordem do dia verifica as linhas originais antes de gravar', () => {
  const rows = () => ['Um', 'Dois', 'Três'].map(content =>
    createTask({ content, dueDate: '2036-03-18' }))
  const history = () => getSqlite().prepare('SELECT * FROM change_log ORDER BY rowid').all()
  const original = ({ id, dueDate, dueDatetime, dayOrder, childOrder, isCompleted, parentId, projectId, sectionId }: ReturnType<typeof createTask>) =>
    ({ id, dueDate, dueDatetime, dayOrder, childOrder, isCompleted, parentId, projectId, sectionId })

  it.each(['data', 'ordem', 'exclusão', 'duplicata', 'fora da lista'])('recusa alteração de %s sem gravar parte da ordem', cause => {
    const [a, b, c] = rows()
    const items = [{ id: b.id, dayOrder: 1 }, { id: a.id, dayOrder: 2 }]
    const expectedDay = [a, b, c].map(original)
    if (cause === 'data') updateTask({ id: c.id, dueDate: '2036-03-19' })
    if (cause === 'ordem') reorderTasks({ items: [{ id: c.id, dayOrder: 7 }] })
    if (cause === 'exclusão') deleteTask(b.id)
    if (cause === 'duplicata') expectedDay.push(original(b))
    if (cause === 'fora da lista') expectedDay.splice(1, 1)
    const before = history()
    const tasks = [a, b, c].map(row => getTask(row.id))
    expect(() => reorderTasks({ items, expectedDay })).toThrow(/tarefa mudou/i)
    expect([a, b, c].map(row => getTask(row.id))).toEqual(tasks)
    expect(history()).toEqual(before)
  })

  it('conserva o título de outra janela e permite desfazer somente a ordem', () => {
    const [a, b, c] = rows()
    updateTask({ id: c.id, content: 'Outra janela' })
    reorderTasks({ items: [{ id: b.id, dayOrder: 1 }, { id: a.id, dayOrder: 2 }], expectedDay: [a, b, c].map(original) })
    expect(getTask(b.id)?.dayOrder).toBe(1)
    expect(getTask(a.id)?.dayOrder).toBe(2)
    undo()
    expect(getTask(a.id)?.dayOrder).toBeNull()
    expect(getTask(b.id)?.dayOrder).toBeNull()
    expect(getTask(c.id)?.content).toBe('Outra janela')
  })

  it('Adiar rejeita a tarefa removida e desfaz todas as gravações do lote', () => {
    const [a, b] = rows()
    const expected = [a, b].map(({ id, dueDate }) => ({ id, dueDate }))
    deleteTask(b.id)
    const before = history()
    expect(() => bulkTasks({ action: 'postpone', ids: [a.id, b.id], expected })).toThrow(/tarefa mudou/i)
    expect(getTask(a.id)).toEqual(a)
    expect(history()).toEqual(before)
  })
})
