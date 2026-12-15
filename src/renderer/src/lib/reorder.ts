export interface OrderableTask {
  id: string
  childOrder: number
}

/**
 * Computes a fractional child order for a dropped task, avoiding renumbering
 * every task in the list. Returns null when the gap is too small and the
 * caller needs to rebalance the group.
 */
export function childOrderForDrop(
  tasks: OrderableTask[],
  activeId: string,
  overId: string | null
): number | null {
  const withoutActive = tasks.filter((task) => task.id !== activeId)
  let insertIndex = withoutActive.length

  if (overId !== null) {
    const overIndex = tasks.findIndex((task) => task.id === overId)
    if (overIndex >= 0) insertIndex = Math.min(overIndex, withoutActive.length)
  }

  const previous = withoutActive[insertIndex - 1]
  const next = withoutActive[insertIndex]

  if (!previous && !next) return 1
  if (!previous) return next.childOrder - 1
  if (!next) return previous.childOrder + 1

  const candidate = (previous.childOrder + next.childOrder) / 2
  if (candidate <= previous.childOrder || candidate >= next.childOrder) return null
  return candidate
}

/** Use the destination's original slot. Removing the source first would
 * make the final position unreachable for a downward move (E114). */
export function orderAfterDrop(ids: string[], active: string, over: string | null): string[] | null {
  const from = ids.indexOf(active)
  const to = over === null ? ids.length - 1 : ids.indexOf(over)
  if (from < 0 || to < 0 || from === to) return null
  const result = [...ids]
  result.splice(to, 0, ...result.splice(from, 1))
  return result
}

/** A day owns its order, independently of section, parent and project. */
export function dayOrderForDrop(
  roots: { id: string; dayOrder?: number | null }[],
  active: string,
  over: string | null
) {
  const ids = orderAfterDrop(roots.map((task) => task.id), active, over)
  if (!ids) return null
  // A fresh or partially numbered day still needs its entire order.
  const previous = new Map(roots.map((task) => [task.id, task.dayOrder]))
  const items: { id: string; dayOrder: number }[] = []
  ids.forEach((id, index) => {
    if (previous.get(id) !== index + 1) items.push({ id, dayOrder: index + 1 })
  })
  return items.length ? { items } : null
}
