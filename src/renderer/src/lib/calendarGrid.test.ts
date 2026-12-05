import { describe, expect, it } from 'vitest'
import { makeTask } from '@shared/testing/factories'
import { futureOccurrences, monthGrid, shiftDay, shiftMonth, weekDays, weekdayNames } from './calendarGrid'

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
