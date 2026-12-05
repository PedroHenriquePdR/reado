import { describe, expect, it } from 'vitest'
import { monthGrid, shiftDay, shiftMonth, weekdayNames } from './calendarGrid'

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
