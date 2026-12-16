import { describe, expect, it } from 'vitest'
import { localIso, TEST_NOW } from './testing/clock'
import { normalizeDuePatch, type DueFields } from './due'
import { quickScheduleDate } from './schedule'

const timed: DueFields = {
  dueDate: '2026-12-04',
  dueDatetime: localIso(2026, 12, 4, 15, 30),
  dueString: 'sexta 15h30'
}
const dateOnly: DueFields = { dueDate: '2026-12-04', dueDatetime: null, dueString: 'sexta' }

describe('mudança de vencimento (normalizeDuePatch)', () => {
  it('só o dia: a tarefa muda de dia e mantém a hora; o texto antigo sai', () => {
    expect(normalizeDuePatch({ dueDate: '2026-12-10' }, timed)).toEqual({
      dueDate: '2026-12-10',
      dueDatetime: localIso(2026, 12, 10, 15, 30),
      dueString: null
    })
    expect(normalizeDuePatch({ dueDate: '2026-12-10' }, dateOnly)).toEqual({
      dueDate: '2026-12-10',
      dueDatetime: null,
      dueString: null
    })
  })

  it('a hora atravessa a mudança de horário de verão sem andar', () => {
    const march = { ...timed, dueDate: '2026-03-06', dueDatetime: localIso(2026, 3, 6, 9, 0) }
    expect(normalizeDuePatch({ dueDate: '2026-03-13' }, march).dueDatetime).toBe(
      localIso(2026, 3, 13, 9, 0)
    )
  })

  it('sem data tira dia, hora e texto', () => {
    expect(normalizeDuePatch({ dueDate: null }, timed)).toEqual({
      dueDate: null,
      dueDatetime: null,
      dueString: null
    })
  })

  it('dueDatetime define o dia; null tira só a hora', () => {
    expect(normalizeDuePatch({ dueDatetime: localIso(2026, 12, 7, 8, 0) }, dateOnly)).toEqual({
      dueDate: '2026-12-07',
      dueDatetime: localIso(2026, 12, 7, 8, 0),
      dueString: null
    })
    expect(normalizeDuePatch({ dueDatetime: null }, timed)).toEqual({
      dueDate: '2026-12-04',
      dueDatetime: null,
      dueString: null
    })
  })

  it('o texto novo vem junto; sem mudar a data o texto fica', () => {
    expect(normalizeDuePatch({ dueDate: '2026-12-07', dueString: 'segunda' }, dateOnly).dueString).toBe(
      'segunda'
    )
    expect(normalizeDuePatch({ dueDate: '2026-12-04' }, dateOnly).dueString).toBe('sexta')
    expect(normalizeDuePatch({}, timed)).toEqual(timed)
  })
})

describe('agendamento rápido', () => {
  // TEST_NOW is Friday, 4 Dec 2026.
  it('hoje, amanhã, fim de semana, próxima semana e sem data', () => {
    expect(quickScheduleDate('today', TEST_NOW)).toBe('2026-12-04')
    expect(quickScheduleDate('tomorrow', TEST_NOW)).toBe('2026-12-05')
    expect(quickScheduleDate('weekend', TEST_NOW)).toBe('2026-12-05')
    expect(quickScheduleDate('nextWeek', TEST_NOW)).toBe('2026-12-07')
    // The chosen day (Monday by default) of the next week, as the original (E50b).
    expect(quickScheduleDate('nextWeek', TEST_NOW, 'sunday')).toBe('2026-12-07')
    expect(quickScheduleDate('none', TEST_NOW)).toBeNull()
  })

  it('num sábado, "fim de semana" é o próximo e "próxima semana" segue a preferência', () => {
    const saturday = new Date(2026, 11, 5, 10, 0)
    expect(quickScheduleDate('weekend', saturday)).toBe('2026-12-12')
    expect(quickScheduleDate('nextWeek', saturday)).toBe('2026-12-07')
    expect(quickScheduleDate('nextWeek', saturday, 'sunday')).toBe('2026-12-07')
  })
})

it('E143: mudar só o dia preserva segundos e milissegundos da hora civil', () => {
  const instant = (day: number) => new Date(2036, 11, day, 23, 7, 45, 123).toISOString()
  const original = { dueDate: '2036-12-14', dueDatetime: instant(14), dueString: null }
  const moved = normalizeDuePatch({ dueDate: '2036-12-15' }, original)
  expect(moved).toEqual({ dueDate: '2036-12-15', dueDatetime: instant(15), dueString: null })
  expect(normalizeDuePatch({ dueDate: '2036-12-14' }, moved)).toEqual(original)
})
