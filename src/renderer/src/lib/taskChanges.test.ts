import { describe, expect, it } from 'vitest'
import { makeTask } from '@shared/testing/factories'
import type { Task } from '@shared/types'
import { mergeTaskChanges } from './taskChanges'

describe('mesclar as mudanças de uma ação (E36e)', () => {
  const byOrder = (tasks: Task[]): Task[] => [...tasks].sort((a, b) => a.childOrder - b.childOrder)

  it('troca as alteradas, tira as removidas, inclui as novas e mantém o objeto das outras', () => {
    const a = makeTask({ id: 'a', content: 'A', childOrder: 1 })
    const b = makeTask({ id: 'b', content: 'B', childOrder: 2 })
    const c = makeTask({ id: 'c', content: 'C', childOrder: 3 })
    const movedB = { ...b, childOrder: 0 }
    const restored = makeTask({ id: 'd', content: 'D', childOrder: 4 })
    const merged = mergeTaskChanges([a, b, c], { tasks: [movedB, restored], removedIds: ['c'] }, byOrder)
    expect(merged.map((task) => task.id)).toEqual(['b', 'a', 'd'])
    expect(merged[1]).toBe(a)
    expect(merged[0]).toBe(movedB)
  })
})
