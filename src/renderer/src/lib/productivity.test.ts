import { describe, expect, it } from 'vitest'
import type { Task } from '@shared/types'
import { buildKarmaStats, groupCompletedByDay } from './productivity'

const NOW = new Date(2026, 11, 4, 10, 0, 0) // sexta, 4 dez 2026

function task(partial: Partial<Task> & Pick<Task, 'id' | 'content'>): Task {
  return {
    description: '',
    projectId: null,
    sectionId: null,
    parentId: null,
    priority: 1,
    dueDate: null,
    dueDatetime: null,
    dueTimezone: null,
    dueString: null,
    isRecurring: false,
    recurrence: null,
    childOrder: 1,
    isCompleted: false,
    completedAt: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    labelIds: [],
    ...partial
  }
}

describe('produtividade', () => {
  const tasks = [
    task({
      id: 't1',
      content: 'Hoje',
      isCompleted: true,
      priority: 1,
      completedAt: '2026-12-04T12:00:00.000Z'
    }),
    task({
      id: 't2',
      content: 'Ontem',
      isCompleted: true,
      priority: 3,
      completedAt: '2026-12-03T12:00:00.000Z'
    }),
    task({
      id: 't3',
      content: 'Anteontem',
      isCompleted: true,
      priority: 4,
      completedAt: '2026-12-02T12:00:00.000Z'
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
