import { AppError } from '@shared/errors'
import type { Task } from '@shared/types'

type Position = Pick<Task, 'id' | 'parentId' | 'projectId' | 'sectionId' | 'childOrder' | 'isCompleted'>

// Rows come in the same order as listTasks. Select a root once even when
// its children were selected first. A completed child stops the traversal,
// but can still be duplicated explicitly, just like a single task.
export function planCopies(rows: Position[], ids: string[]) {
  const selected = new Set(ids)
  const byId = new Map(rows.map(row => [row.id, row]))
  const children = new Map<string, string[]>()
  const groups = new Map<string, Position[]>()
  for (const row of rows) {
    if (row.parentId !== null && !row.isCompleted) {
      const list = children.get(row.parentId) ?? []
      list.push(row.id)
      children.set(row.parentId, list)
    }
    const key = JSON.stringify([row.parentId, row.projectId, row.sectionId])
    const siblings = groups.get(key) ?? []
    siblings.push(row)
    groups.set(key, siblings)
  }

  const roots = new Set(selected)
  for (const id of selected) {
    let row = byId.get(id)
    if (!row) throw new AppError('task.notFound', 'Tarefa não encontrada')
    const seen = new Set<string>()
    while (row && !row.isCompleted && row.parentId !== null && !seen.has(row.id)) {
      if (selected.has(row.parentId)) {
        roots.delete(id)
        break
      }
      seen.add(row.id)
      row = byId.get(row.parentId)
    }
  }

  const order = new Map<string, number>()
  const reindex: Array<{ id: string; childOrder: number }> = []
  for (const siblings of groups.values()) {
    let tight = false
    for (const [i, row] of siblings.entries()) {
      if (!roots.has(row.id)) continue
      const next = siblings[i + 1]
      const value = next ? (row.childOrder + next.childOrder) / 2 : row.childOrder + 1
      if (value <= row.childOrder || (next && value >= next.childOrder)) {
        tight = true
        break
      }
      order.set(row.id, value)
    }
    // Ties from imports and adjacent floating-point values leave no room
    // for a new row. Renumber just this family, preserving its exact order.
    if (tight) {
      let index = 0
      for (const row of siblings) {
        index += 1
        if (index !== row.childOrder) reindex.push({ id: row.id, childOrder: index })
        if (roots.has(row.id)) order.set(row.id, ++index)
      }
    }
  }

  // Iteration over a Set includes the children appended during the walk.
  // This puts each parent before its copies and avoids repeated SQL walks.
  const family = new Set(roots)
  const childOrder = new Map<string, number>()
  for (const id of family) {
    const list = children.get(id)
    if (!list) continue
    // All copies share a timestamp. Resolve ties among the new siblings
    // before their UUIDs can affect the order of the delta or a redo.
    const tied = list.some((child, i) =>
      i > 0 && byId.get(child)!.childOrder === byId.get(list[i - 1])!.childOrder)
    for (const [index, child] of list.entries()) {
      family.add(child)
      if (tied) childOrder.set(child, index + 1)
    }
  }
  return { family: [...family], order, childOrder, reindex }
}
