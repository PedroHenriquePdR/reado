import { describe, expect, it } from 'vitest'
import { localIso, TEST_NOW as NOW } from '@shared/testing/clock'
import { DEFAULT_SETTINGS, type CompletionRecord, type ProductivityData } from '@shared/types'
import { buildGoalStats, goalReached } from './productivity'

function record(
  id: string,
  day: number,
  partial: Partial<CompletionRecord> = {}
): CompletionRecord {
  return {
    id,
    taskId: `task-${id}`,
    projectId: null,
    content: `Tarefa ${id}`,
    priority: 4,
    isRecurring: false,
    completedAt: localIso(2026, 12, day, 12, 0),
    completedDay: `2026-12-${String(day).padStart(2, '0')}`,
    ...partial
  }
}

describe('tela de produtividade do original (E26)', () => {
  // TEST_NOW is a Friday (2026-12-04): Mon 30/11 to Fri 04/12 in the week.
  const recent = [
    record('a', 4, { projectId: 'p' }),
    record('b', 4, { projectId: 'p' }),
    record('c', 4),
    record('d', 3),
    record('e', 1, { priority: 1 })
  ]
  const data: ProductivityData = {
    totalCompleted: 5,
    points: 8,
    days: ['2026-12-04', '2026-12-03', '2026-12-01'],
    recent,
    dayCounts: [
      { day: '2026-12-01', count: 1, points: 4 },
      { day: '2026-12-03', count: 1, points: 1 },
      { day: '2026-12-04', count: 3, points: 3 }
    ],
    firstDay: '2026-12-01'
  }
  const settings = { ...DEFAULT_SETTINGS, dailyGoal: 3, weeklyGoal: 5, daysOff: [] as never[] }

  it('meta do dia e da semana, e as barras por projeto', () => {
    const stats = buildGoalStats(data, settings, NOW)
    expect(stats.daily).toMatchObject({ done: 3, goal: 3, met: true })
    expect(stats.weekly).toMatchObject({ done: 5, goal: 5, met: true })
    const today = stats.last7[6]
    expect(today).toMatchObject({ day: '2026-12-04', count: 3 })
    expect(today.byProject).toEqual([
      { projectId: 'p', count: 2 },
      { projectId: null, count: 1 }
    ])
    expect(stats.weeks).toHaveLength(4)
    expect(stats.weeks[3].count).toBe(5)
  })

  it('karma: nível e tendência acumulada dos 7 dias', () => {
    const stats = buildGoalStats(data, settings, NOW)
    expect(stats.karma).toMatchObject({ points: 8, level: 'beginner', remaining: 492 })
    expect(stats.karma.trend.map((point) => point.total)).toEqual([0, 0, 0, 4, 4, 5, 8])
  })
})

describe('comemorar o objetivo (E26d)', () => {
  const data = (today: number, week: number): ProductivityData => ({
    totalCompleted: week,
    points: week,
    days: [],
    recent: [],
    dayCounts: [
      { day: '2026-12-01', count: week - today, points: week - today },
      { day: '2026-12-04', count: today, points: today }
    ].filter((item) => item.count > 0),
    firstDay: '2026-12-01'
  })
  const settings = { ...DEFAULT_SETTINGS, dailyGoal: 3, weeklyGoal: 6 }

  it('só no momento em que a conta chega ao objetivo, e só com as comemorações ligadas', () => {
    expect(goalReached(data(3, 4), settings, NOW)).toBe('daily')
    expect(goalReached(data(4, 5), settings, NOW)).toBeNull()
    expect(goalReached(data(2, 6), settings, NOW)).toBe('weekly')
    expect(goalReached(data(3, 6), settings, NOW)).toBe('daily')
    expect(goalReached(data(3, 4), { ...settings, celebrations: false }, NOW)).toBeNull()
    expect(goalReached(data(3, 4), { ...settings, dailyGoal: 0 }, NOW)).toBeNull()
  })
})

describe('gráfico semanal e meta até a data consultada (E132)', () => {
  it('separa as cores dos projetos e a Entrada e ignora as conclusões futuras', () => {
    const data: ProductivityData = {
      totalCompleted: 5, points: 5, days: [], firstDay: '2026-12-01',
      dayCounts: [
        { day: '2026-12-01', count: 1, points: 1 }, { day: '2026-12-03', count: 1, points: 1 },
        { day: '2026-12-04', count: 1, points: 1 }, { day: '2026-12-05', count: 2, points: 2 }
      ],
      recent: [record('a', 1, { projectId: 'p' }), record('b', 3), record('c', 4, { projectId: 'p' }),
        record('d', 5, { projectId: 'q' }), record('e', 5, { projectId: 'q' })]
    }
    const settings = { ...DEFAULT_SETTINGS, dailyGoal: 2, weeklyGoal: 5 }
    const stats = buildGoalStats(data, settings, NOW)
    expect(stats.weekly).toMatchObject({ done: 3, met: false })
    expect(stats.weeks.at(-1)).toEqual({
      start: '2026-11-30', end: '2026-12-06', count: 3,
      byProject: [{ projectId: 'p', count: 2 }, { projectId: null, count: 1 }]
    })
    expect(stats.karma.trend.at(-1)?.total).toBe(3)
    expect(stats.karma.points).toBe(3)
    expect(goalReached(data, settings, NOW)).toBeNull()
    expect(goalReached(data, { ...settings, dailyGoal: 0 }, new Date(2026, 11, 5))).toBe('weekly')
  })
})
