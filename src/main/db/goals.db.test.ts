import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '@shared/types'
import { useTestDatabase } from '../testing/database'
import { productivityStats, recordCompletion } from './completions'
import { getSettings, updateSettings } from './settings'
import { createTask, toggleTask } from './tasks'

useTestDatabase()

/** Plan E26: goal settings, vacation periods and the counts per day. */
describe('metas: preferências e contagens (E26)', () => {
  it('padrões do original: 5 por dia, 25 por semana, folga sábado e domingo, karma e comemorações ligados', () => {
    expect(getSettings()).toMatchObject({
      dailyGoal: 5,
      weeklyGoal: 25,
      daysOff: [6, 7],
      vacationMode: false,
      vacationPeriods: [],
      karmaEnabled: true,
      celebrations: true
    })
    expect(DEFAULT_SETTINGS.dailyGoal).toBe(5)
  })

  it('ligar e desligar o modo férias grava o período', () => {
    updateSettings({ vacationMode: true })
    const on = getSettings()
    expect(on.vacationMode).toBe(true)
    expect(on.vacationPeriods).toHaveLength(1)
    expect(on.vacationPeriods[0].end).toBeNull()
    updateSettings({ vacationMode: false })
    expect(getSettings().vacationPeriods[0].end).not.toBeNull()
  })

  it('valores inválidos voltam ao padrão', () => {
    updateSettings({ dailyGoal: -3, daysOff: [9, 1, 1] } as never)
    expect(getSettings()).toMatchObject({ dailyGoal: 5, daysOff: [1] })
  })

  it('a produtividade traz a contagem e os pontos de cada dia e o primeiro dia', () => {
    const a = createTask({ content: 'A', priority: 1 })
    const b = createTask({ content: 'B' })
    toggleTask({ id: a.id, completed: true })
    toggleTask({ id: b.id, completed: true })
    const stats = productivityStats()
    expect(stats.dayCounts).toHaveLength(1)
    expect(stats.dayCounts[0]).toMatchObject({ count: 2, points: 5 })
    expect(stats.firstDay).toBe(stats.dayCounts[0].day)
  })
})

describe('produtividade até o dia local (E132)', () => {
  it('conta até hoje, inclui 30 dias de detalhes e conserva todo o histórico', () => {
    const task = createTask({ content: 'Limites', priority: 2 })
    for (const date of [new Date(2026, 11, 1, 23, 58), new Date(2026, 11, 2, 0, 1),
      new Date(2026, 11, 31, 23, 59), new Date(2027, 0, 1, 0, 1)]) {
      recordCompletion(task, date.toISOString())
    }
    const before = productivityStats(new Date(2026, 10, 30))
    expect(before).toMatchObject({ firstDay: null, totalCompleted: 0, points: 0, days: [], recent: [], dayCounts: [] })
    const current = productivityStats(new Date(2026, 11, 31, 23, 59))
    expect(current).toMatchObject({ firstDay: '2026-12-01', totalCompleted: 3, points: 9 })
    expect(current.days).toEqual(['2026-12-31', '2026-12-02', '2026-12-01'])
    expect(current.dayCounts.map(row => row.day)).toEqual([...current.days].reverse())
    expect(current.recent.map(row => row.completedDay)).toEqual(['2026-12-31', '2026-12-02'])
    const after = productivityStats(new Date(2027, 0, 1, 0, 2))
    expect(after).toMatchObject({ totalCompleted: 4, points: 12, firstDay: '2026-12-01' })
    expect(after.recent.map(row => row.completedDay)).toEqual(['2027-01-01', '2026-12-31'])
  })
})
