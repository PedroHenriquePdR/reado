import { describe, expect, it } from 'vitest'
import { localIso, TEST_NOW as NOW } from '@shared/testing/clock'
import { makeTask as task } from '@shared/testing/factories'
import { buildKarmaStats, groupCompletedByDay } from './productivity'

describe('produtividade', () => {
  const tasks = [
    task({
      id: 't1',
      content: 'Hoje',
      isCompleted: true,
      priority: 1,
      completedAt: localIso(2026, 12, 4)
    }),
    task({
      id: 't2',
      content: 'Ontem',
      isCompleted: true,
      priority: 3,
      completedAt: localIso(2026, 12, 3)
    }),
    task({
      id: 't3',
      content: 'Anteontem',
      isCompleted: true,
      priority: 4,
      completedAt: localIso(2026, 12, 2)
    }),
    task({
      id: 't4',
      content: 'Aberta',
      priority: 2
    })
  ]

  it('calcula pontos, totais e sequência', () => {
    const stats = buildKarmaStats(tasks, NOW)
    expect(stats.totalCompleted).toBe(3)
    expect(stats.completedToday).toBe(1)
    expect(stats.completedWeek).toBe(3)
    expect(stats.points).toBe(4 + 2 + 1)
    expect(stats.streak).toBe(3)
    expect(stats.daily).toHaveLength(7)
    expect(stats.daily.at(-1)?.count).toBe(1)
  })

  it('agrupa histórico por dia', () => {
    const groups = groupCompletedByDay(tasks, 30, NOW)
    expect(groups.map((group) => group.dateKey)).toEqual([
      '2026-12-04',
      '2026-12-03',
      '2026-12-02'
    ])
    expect(groups[0].tasks[0].content).toBe('Hoje')
  })
})
