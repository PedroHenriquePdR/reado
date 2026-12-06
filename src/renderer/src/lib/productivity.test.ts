import { describe, expect, it } from 'vitest'
import { localIso, TEST_NOW as NOW } from '@shared/testing/clock'
import type { CompletionRecord, ProductivityData } from '@shared/types'
import { buildKarmaStats, groupCompletedByDay } from './productivity'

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

describe('produtividade', () => {
  const recent = [
    record('hoje', 4, { priority: 1 }),
    record('ontem', 3, { priority: 3 }),
    record('anteontem', 2)
  ]
  const data: ProductivityData = {
    totalCompleted: 40,
    points: 90,
    days: ['2026-12-04', '2026-12-03', '2026-12-02', '2026-11-20'],
    recent,
    dayCounts: [],
    firstDay: '2026-11-20'
  }

  it('usa os totais do registro de conclusões e calcula dia, semana e sequência', () => {
    const stats = buildKarmaStats(data, NOW)
    expect(stats.totalCompleted).toBe(40)
    expect(stats.points).toBe(90)
    expect(stats.completedToday).toBe(1)
    expect(stats.completedWeek).toBe(3)
    expect(stats.streak).toBe(3)
    expect(stats.daily).toHaveLength(7)
    expect(stats.daily.at(-1)?.count).toBe(1)
  })

  it('a sequência continua de ontem quando ainda não houve conclusão hoje', () => {
    const stats = buildKarmaStats({ ...data, days: ['2026-12-03', '2026-12-02'] }, NOW)
    expect(stats.streak).toBe(2)
  })

  it('agrupa o histórico por dia e conta cada ocorrência de uma recorrente', () => {
    const twice = [
      ...recent,
      record('rec-1', 4, { taskId: 'diaria', content: 'Diária', isRecurring: true }),
      record('rec-2', 4, { taskId: 'diaria', content: 'Diária', isRecurring: true })
    ]
    const groups = groupCompletedByDay(twice, 30, NOW)
    expect(groups.map((group) => group.dateKey)).toEqual(['2026-12-04', '2026-12-03', '2026-12-02'])
    expect(groups[0].items.filter((item) => item.taskId === 'diaria')).toHaveLength(2)
    expect(new Set(groups[0].items.map((item) => item.id)).size).toBe(groups[0].items.length)
  })
})
