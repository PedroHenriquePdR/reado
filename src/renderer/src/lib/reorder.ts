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
