import { describe, expect, it } from 'vitest'
import { makeTask } from '@shared/testing/factories'
import { futureOccurrences, monthGrid, shiftDay, shiftMonth, timedSlots, weekDays, weekdayNames } from './calendarGrid'

describe('grade do mês (E13b)', () => {
  it('dezembro de 2026 começando na segunda e no domingo', () => {
    const monday = monthGrid(2026, 11, 1)
    expect(monday).toHaveLength(6)
    expect(monday[0]).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06'
    ])
    expect(monday[5][6]).toBe('2027-01-10')
    expect(monthGrid(2026, 11, 0)[0][0]).toBe('2026-11-29')
  })

  it('setas andam por dia e semana; mês mantém o dia ou vai ao último', () => {
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDay('2026-03-02', -7)).toBe('2026-02-23')
    expect(shiftMonth('2026-01-31', 1)).toBe('2026-02-28')
    expect(shiftMonth('2026-12-15', -1)).toBe('2026-11-15')
  })

  it('nomes dos dias na ordem da grade', () => {
    expect(weekdayNames(1, 'pt-BR')[0]).toMatch(/^seg/)
    expect(weekdayNames(0, 'en')[0]).toBe('Sun')
  })
})

describe('semana do calendário (E23a)', () => {
  it('os 7 dias da semana de um dia, conforme o início da semana', () => {
    // 2026-12-04 is a Friday.
    expect(weekDays('2026-12-04', 1)).toEqual([
      '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'
    ])
    expect(weekDays('2026-12-04', 0)).toEqual([
      '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'
    ])
    // Across a year.
    expect(weekDays('2027-01-01', 1)[0]).toBe('2026-12-28')
  })
})

describe('ocorrências futuras de uma recorrente (E23h)', () => {
  it('as seguintes à data atual, dentro do intervalo', () => {
    const daily = makeTask({ id: 'r', content: 'R', dueDate: '2026-12-04', isRecurring: true, recurrence: 'FREQ=DAILY' })
    expect(futureOccurrences(daily, '2026-12-01', '2026-12-07')).toEqual(['2026-12-05', '2026-12-06', '2026-12-07'])
    const weekly = makeTask({ id: 'w', content: 'W', dueDate: '2026-12-07', isRecurring: true, recurrence: 'FREQ=WEEKLY;BYDAY=MO' })
    expect(futureOccurrences(weekly, '2026-12-01', '2026-12-31')).toEqual(['2026-12-14', '2026-12-21', '2026-12-28'])
  })

  it('respeita COUNT e não inventa nada para tarefa comum', () => {
    const counted = makeTask({ id: 'c', content: 'C', dueDate: '2026-12-04', isRecurring: true, recurrence: 'FREQ=DAILY;COUNT=3' })
    expect(futureOccurrences(counted, '2026-12-01', '2026-12-31')).toEqual(['2026-12-05', '2026-12-06'])
    expect(futureOccurrences(makeTask({ id: 'n', content: 'N', dueDate: '2026-12-04' }), '2026-12-01', '2026-12-31')).toEqual([])
  })
})

describe('projeção no intervalo visível (E132)', () => {
  const task = { dueDate: '2026-12-30', dueDatetime: new Date(2026, 11, 30, 18, 30).toISOString(), isRecurring: true }
  it('mostra uma vez por dia mesmo com várias ocorrências e respeita o fim', () => {
    const recurrence = 'FREQ=HOURLY;INTERVAL=3'
    const dates = (end: string) => futureOccurrences({ ...task, recurrence: recurrence + end }, '2026-12-28', '2027-01-05')
    expect(dates(';COUNT=2')).toEqual([])
    expect(dates(';COUNT=3')).toEqual(['2026-12-31'])
    expect(dates(';COUNT=11')).toEqual(['2026-12-31', '2027-01-01'])
    expect(dates(';UNTIL=20270101T002959Z')).toEqual(['2026-12-31'])
  })

  it('o salto para o mês visível não gasta o limite de dias', () => {
    const from = '2027-04-01'
    const to = '2027-04-30'
    const start = ['2027-04-01', '2027-04-02', '2027-04-03']
    for (const recurrence of ['FREQ=DAILY', 'FREQ=HOURLY;INTERVAL=10']) {
      expect(futureOccurrences({ ...task, recurrence }, from, to, 3)).toEqual(start)
      expect(futureOccurrences({ ...task, recurrence: recurrence + ';COUNT=60' }, from, to)).toEqual([])
    }
  })

  it('mantém o ritmo e o limite de uma série diária no mês distante', () => {
    const entry = { ...task, dueDate: '2026-01-01', dueDatetime: null, recurrence: 'FREQ=DAILY;INTERVAL=2;COUNT=100' }
    expect(futureOccurrences(entry, '2026-07-12', '2026-07-24')).toEqual(['2026-07-12', '2026-07-14', '2026-07-16', '2026-07-18'])
  })
})

it('E132: não inventa uma hora de origem no mês consultado ao projetar uma série sem horário', () => {
  const task = {
    dueDate: '2026-12-01', dueDatetime: null, recurrence: 'FREQ=HOURLY;COUNT=2', isRecurring: true
  }
  for (const start of ['2027-06-01', '2027-07-01']) {
    expect(futureOccurrences(task, start, shiftDay(start, 29))).toEqual([])
  }
  expect(futureOccurrences({ ...task, dueDatetime: new Date(2026, 11, 1, 23, 30).toISOString() },
    '2026-12-01', '2026-12-04')).toEqual(['2026-12-02'])
})

it('E132: uma série diária usa a hora civil após atravessar a lacuna de março', () => {
  const start = {
    dueDate: '2026-03-07', dueDatetime: new Date(2026, 2, 7, 2, 30).toISOString(), isRecurring: true,
    recurrence: 'FREQ=DAILY;UNTIL=20260309T030000Z'
  }
  const all = ['2026-03-08', '2026-03-09']
  expect(futureOccurrences(start, '2026-03-01', '2026-03-31')).toEqual(all)
  const gap = {
    ...start, dueDate: all[0], dueDatetime: new Date(2026, 2, 8, 2, 30).toISOString(), dueLocalTime: '02:30:00.000'
  }
  expect(futureOccurrences(gap, '2026-03-01', '2026-03-31')).toEqual([all[1]])
})

describe('distribuição dos horários na semana (E142)', () => {
  const timed = (id: string, minute: number, duration: number | null) => makeTask({
    id, content: id, dueDate: '2026-12-02', dueDatetime: new Date(2026, 11, 2, 0, minute).toISOString(),
    durationAmount: duration, durationUnit: duration === null ? null : 'minute'
  })
  const positions = (tasks: ReturnType<typeof makeTask>[]) => timedSlots(tasks)
    .map(({ task, minute, lane, lanes }) => [task.id, minute, lane, lanes])

  it('reaproveita o espaço após uma tarefa curta sem encobrir a mais longa', () => {
    const long = timed('longa', 540, 90)
    const a = timed('primeira', 540, 30)
    const b = timed('segunda', 570, 60)
    const solo = timed('outra', 630, 30)
    expect(positions([long, a, b, solo])).toEqual([
      ['longa', 540, 0, 2], ['primeira', 540, 1, 2], ['segunda', 570, 1, 2], ['outra', 630, 0, 1]
    ])
  })

  it('mantém a ordem dos empates, cobre colisões em cadeia e ignora dias inteiros', () => {
    const input = [
      timed('D', 625, 120), timed('A', 565, 45), timed('C', 606, 30),
      makeTask({ id: 'sem-hora', content: 'Tarefa de dia inteiro', dueDate: '2026-12-02' }),
      timed('B', 605, 120), timed('E', 625, 60)
    ]
    expect(positions(input).map(([id, minute, , lanes]) => [id, minute, lanes])).toEqual([
      ['A', 565, 4], ['B', 605, 4], ['C', 606, 4], ['D', 625, 4], ['E', 625, 4]
    ])
    expect(input[0].id).toBe('D')
  })

  it('conta a altura mínima desenhada, inclusive na abertura e no último minuto', () => {
    expect(positions([
      timed('0', 0, 1), timed('1', 29, 30), timed('2', 59, null),
      timed('3', 1410, 45), timed('4', 1439, null)
    ])).toEqual([
      ['0', 0, 0, 2], ['1', 29, 1, 2], ['2', 59, 0, 1], ['3', 1410, 0, 2], ['4', 1439, 1, 2]
    ])
  })

  it('dois mil compromissos simultâneos têm posições distintas e o próximo usa a largura toda', () => {
    const items = Array.from({ length: 2000 }, (_, i) => timed('t' + i, 480, 45))
    const slots = timedSlots([...items, timed('fim', 525, 45)])
    expect(slots).toHaveLength(items.length + 1)
    expect(new Set(slots.slice(0, -1).map(s => s.lane)).size).toBe(items.length)
    expect(slots.slice(0, -1).every(s => s.lanes === items.length)).toBe(true)
    expect(slots.at(-1)).toMatchObject({ lane: 0, lanes: 1 })
  })
})

describe('E150: semanas consecutivas do mês', () => {
  it('um deslocamento corresponde a sete dias e volta ao início no ano bissexto', () => {
    const first = monthGrid(2028, 1, 1, 0)
    expect(first).toEqual(monthGrid(2028, 1, 1))
    expect(monthGrid(2028, 1, 1, 1)[0]).toEqual(first[1])
    expect(monthGrid(2028, 1, 1, -1)[1]).toEqual(first[0])
    expect(monthGrid(2028, 1, 1, 2).flat()).toContain('2028-02-29')
    expect(monthGrid(2026, 11, 1, 6).flat().at(-1)).toBe('2027-02-21')
  })

  it('preserva o domingo inicial sem repetir dias em viradas de fuso', () => {
    const days = monthGrid(2026, 2, 0, 1).flat()
    expect(days[0]).toBe('2026-03-08')
    expect(days[41]).toBe('2026-04-18')
    expect(new Set(days).size).toBe(42)
    expect(monthGrid(2027, 0, 0, -2).flat()[0]).toBe('2026-12-13')
  })

  it.each([0, 1] as const)('conserva 7 colunas no limite, com início %d', start => {
    // While a row is only partly visible, include the seventh row, with
    // placeholders on both sides of the supported date range.
    const first = monthGrid(1000, 0, start, 0, 7)
    const last = monthGrid(9999, 11, start, 0, 7)
    expect(first).toHaveLength(7)
    expect(last).toHaveLength(7)
    for (const row of [...first, ...last]) expect(row).toHaveLength(7)
    expect(first[0]).toContain('999-12-31')
    expect(first[0]).toContain('1000-01-01')
    expect(last.flat()).toContain('9999-12-31')
    expect(last.flat()).toContain('10000-01-01')
  })

  it('projeta até o último dia aceito no mês, sem gerar o ano 10000', () => {
    const task = makeTask({ id: 'a', content: 'Fim', dueDate: '9999-12-29', isRecurring: true, recurrence: 'FREQ=DAILY' })
    expect(futureOccurrences(task, '9999-12-01', '10000-01-09')).toEqual(['9999-12-30', '9999-12-31'])
  })
})

describe('E150: datas legadas', () => {
  it('exclui dias impossíveis e não cria prévias por normalização automática', () => {
    const task = makeTask({ id: 'd', content: 'Legado', dueDate: '2026-02-31', isRecurring: true, recurrence: 'FREQ=DAILY' })
    expect(futureOccurrences(task, '2026-02-01', '2026-03-18')).toEqual([])
  })
})
