import { describe, expect, it } from 'vitest'
import { parseQuickAdd } from './parser'
import { nextWeekDate, quickScheduleDate, weekendDate } from './schedule'

// Monday 2026-12-07, 10:00 local.
const now = new Date(2026, 11, 7, 10, 0)

/** Plan E50a/b: the original's "Próxima semana", "Fim de semana" and date format. */
describe('preferências de data (E50)', () => {
  it('próxima semana: o dia escolhido da semana seguinte', () => {
    expect(nextWeekDate(now, 1, 'monday')).toBe('2026-12-14')
    expect(nextWeekDate(now, 5, 'monday')).toBe('2026-12-18')
    // Week from Sunday: from Mon 7th, next week starts Sun 13th.
    expect(nextWeekDate(now, 1, 'sunday')).toBe('2026-12-14')
  })

  it('fim de semana: o próximo dia escolhido', () => {
    expect(weekendDate(now, 6)).toBe('2026-12-12')
    expect(weekendDate(now, 5)).toBe('2026-12-11')
    expect(weekendDate(new Date(2026, 11, 12, 10), 6)).toBe('2026-12-19')
  })

  it('o menu de agendar usa as preferências', () => {
    const prefs = { nextWeekDay: 3 as const, weekendStartDay: 5 as const }
    expect(quickScheduleDate('nextWeek', now, 'monday', prefs)).toBe('2026-12-16')
    expect(quickScheduleDate('weekend', now, 'monday', prefs)).toBe('2026-12-11')
  })

  it('o Adicionar tarefa também, e a data numérica segue o formato escolhido', () => {
    const context = { now, nextWeekDay: 3 as const, weekendStartDay: 5 as const }
    expect(parseQuickAdd('A próxima semana', context).dueDate).toBe('2026-12-16')
    expect(parseQuickAdd('A next week', context).dueDate).toBe('2026-12-16')
    expect(parseQuickAdd('A fim de semana', context).dueDate).toBe('2026-12-11')
    expect(parseQuickAdd('A 3/2', { now, dateFormat: 'dmy' }).dueDate).toBe('2027-02-03')
    expect(parseQuickAdd('A 3/2', { now, dateFormat: 'mdy' }).dueDate).toBe('2027-03-02')
    // Impossible in the chosen order: the other one.
    expect(parseQuickAdd('A 27/1', { now, dateFormat: 'mdy' }).dueDate).toBe('2027-01-27')
    expect(parseQuickAdd('A 3/2/2028', { now, dateFormat: 'mdy' }).dueDate).toBe('2028-03-02')
    // Defaults keep today's behaviour: d/m, Monday, Saturday.
    expect(parseQuickAdd('A 3/2', { now }).dueDate).toBe('2027-02-03')
    expect(parseQuickAdd('A próxima semana', { now }).dueDate).toBe('2026-12-14')
  })
})
