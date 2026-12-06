import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '@shared/types'
import { useTestDatabase } from '../testing/database'
import { productivityStats } from './completions'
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
