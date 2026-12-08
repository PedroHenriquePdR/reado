import { describe, expect, it } from 'vitest'
import { makeTask } from '@shared/testing/factories'
import { subtaskStats } from './subtaskStats'

describe('subtaskStats (E81)', () => {
  it('conta as subtarefas diretas, concluídas e no total, e reaproveita o cálculo da mesma lista', () => {
    const tasks = [
      makeTask({ id: 'p', content: 'Pai' }),
      makeTask({ id: 'a', content: 'A', parentId: 'p', isCompleted: true }),
      makeTask({ id: 'b', content: 'B', parentId: 'p' }),
      makeTask({ id: 'n', content: 'Neta', parentId: 'b' })
    ]
    const stats = subtaskStats(tasks)
    expect(stats.get('p')).toEqual({ done: 1, total: 2 })
    expect(stats.get('b')).toEqual({ done: 0, total: 1 })
    expect(stats.get('a')).toBeUndefined()
    expect(subtaskStats(tasks)).toBe(stats)
  })
})
