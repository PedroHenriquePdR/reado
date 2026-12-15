import { describe, expect, it } from 'vitest'
import { dailyStreak, karmaLevel, lastWeeks, toggleVacation, weeklyStreak, type GoalRules } from './goals'

const rules = (patch: Partial<GoalRules> = {}): GoalRules => ({
  dailyGoal: 2,
  weeklyGoal: 5,
  daysOff: [6, 7],
  vacationPeriods: [],
  startOfWeek: 'monday',
  ...patch
})

/** Plan E26 (decision 24): goals, streaks with days off and vacation, levels. */
describe('metas e sequências (E26)', () => {
  it('sequência diária: dia de folga não quebra nem conta; hoje ainda em aberto não quebra', () => {
    // Thu 3, Fri 4 met; Sat 5 and Sun 6 off (empty); Mon 7 met; today Tue 8 open.
    const counts = new Map([
      ['2026-12-03', 2],
      ['2026-12-04', 3],
      ['2026-12-07', 2],
      ['2026-12-08', 1]
    ])
    const streak = dailyStreak(counts, rules(), '2026-12-08')
    expect(streak.current).toBe(3)
    expect(streak.longest).toEqual({ length: 3, start: '2026-12-03', end: '2026-12-07' })
    // A working day missed breaks it.
    counts.delete('2026-12-04')
    expect(dailyStreak(counts, rules(), '2026-12-08').current).toBe(1)
  })

  it('férias não quebram a sequência, e meta 0 desliga', () => {
    const counts = new Map([
      ['2026-12-01', 2],
      ['2026-12-04', 2]
    ])
    const onVacation = rules({ daysOff: [], vacationPeriods: [{ start: '2026-12-02', end: '2026-12-03' }] })
    expect(dailyStreak(counts, onVacation, '2026-12-04').current).toBe(2)
    expect(dailyStreak(counts, rules({ dailyGoal: 0 }), '2026-12-04')).toEqual({ current: 0, longest: null })
  })

  it('sequência semanal pela semana do calendário, e virada de ano', () => {
    // Weeks from Monday: 2026-12-21, 2026-12-28 (crosses the year), 2027-01-04 (current).
    const counts = new Map([
      ['2026-12-21', 5],
      ['2026-12-29', 3],
      ['2027-01-02', 2],
      ['2027-01-04', 1]
    ])
    const streak = weeklyStreak(counts, rules(), '2027-01-05')
    expect(streak.current).toBe(2)
    expect(streak.longest).toEqual({ length: 2, start: '2026-12-21', end: '2027-01-03' })
  })

  it('uma semana com férias não quebra a sequência semanal', () => {
    // Met the weeks of 2026-11-23 and 2026-12-07; the week of 2026-11-30 had vacation.
    const counts = new Map([
      ['2026-11-24', 5],
      ['2026-12-08', 5]
    ])
    const vacation = rules({ vacationPeriods: [{ start: '2026-12-02', end: '2026-12-03' }] })
    expect(weeklyStreak(counts, vacation, '2026-12-09').current).toBe(2)
    expect(weeklyStreak(counts, rules(), '2026-12-09').current).toBe(1)
  })

  it('últimas 4 semanas com o início da semana escolhido', () => {
    const counts = new Map([
      ['2026-12-06', 1],
      ['2026-12-07', 4]
    ])
    expect(lastWeeks(counts, 'monday', '2026-12-08', 4).map((week) => [week.start, week.count])).toEqual([
      ['2026-11-16', 0],
      ['2026-11-23', 0],
      ['2026-11-30', 1],
      ['2026-12-07', 4]
    ])
    expect(lastWeeks(counts, 'sunday', '2026-12-08', 1)[0]).toEqual({ start: '2026-12-06', end: '2026-12-12', count: 5 })
  })

  it('níveis de karma do original, nos cortes', () => {
    expect(karmaLevel(0)).toMatchObject({ level: 'beginner', next: 500, remaining: 500 })
    expect(karmaLevel(499).level).toBe('beginner')
    expect(karmaLevel(500).level).toBe('novice')
    expect(karmaLevel(18_493)).toMatchObject({ level: 'master', next: 20_000, remaining: 1_507 })
    expect(karmaLevel(50_000)).toMatchObject({ level: 'enlightened', next: null, remaining: 0 })
  })

  it('modo férias grava os períodos ao ligar e desligar', () => {
    const on = toggleVacation([], true, '2026-12-01')
    expect(on).toEqual([{ start: '2026-12-01', end: null }])
    expect(toggleVacation(on, false, '2026-12-05')).toEqual([{ start: '2026-12-01', end: '2026-12-05' }])
    // Turning on again while on changes nothing.
    expect(toggleVacation(on, true, '2026-12-03')).toEqual(on)
  })
})

describe('sequências nas viradas de calendário (E132)', () => {
  it('um dia de folga ou de férias com a meta batida não aumenta nem quebra a sequência', () => {
    const counts = new Map([['2026-12-04', 2], ['2026-12-05', 3], ['2026-12-07', 2], ['2026-12-08', 4]])
    const schedule = rules({ vacationPeriods: [{ start: '2026-12-07', end: '2026-12-07' }] })
    expect(dailyStreak(counts, schedule, '2026-12-08')).toEqual({
      current: 2, longest: { length: 2, start: '2026-12-04', end: '2026-12-08' }
    })
    expect(dailyStreak(counts, rules({ daysOff: [] }), '2026-12-05').current).toBe(2)
  })

  it.each(['sunday', 'monday'] as const)('não adianta a meta semanal com início em %s', startOfWeek => {
    const counts = new Map([['2026-12-28', 2], ['2027-01-02', 3]])
    const schedule = rules({ startOfWeek })
    expect(lastWeeks(counts, startOfWeek, '2026-12-31', 1)[0].count).toBe(2)
    expect(weeklyStreak(counts, schedule, '2026-12-31')).toEqual({ current: 0, longest: null })
    expect(lastWeeks(counts, startOfWeek, '2027-01-02', 1)[0].count).toBe(5)
    expect(weeklyStreak(counts, schedule, '2027-01-02').current).toBe(1)
  })
})

it('E132 a semana com férias já iniciadas não estende a sequência mesmo atingindo a meta', () => {
  const counts = new Map([['2026-12-21', 5], ['2026-12-28', 5], ['2027-01-04', 5]])
  const schedule = rules({ startOfWeek: 'monday', vacationPeriods: [{ start: '2027-01-02', end: '2027-01-02' }] })
  expect(weeklyStreak(counts, schedule, '2026-12-31').current).toBe(2)
  expect(weeklyStreak(counts, schedule, '2027-01-02').current).toBe(1)
  expect(weeklyStreak(counts, schedule, '2027-01-04').current).toBe(2)
  expect(lastWeeks(counts, 'monday', '2027-01-04', 3).map(week => week.count)).toEqual([5, 5, 5])
})
