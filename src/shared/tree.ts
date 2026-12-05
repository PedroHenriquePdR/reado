/**
 * Pure helpers for parent/child hierarchies (tasks today, projects later).
 * They never trust the stored data to be acyclic.
 */

/** Levels of a task tree: a top-level task is level 1 (decision 8). */
export const MAX_TASK_LEVELS = 5

/**
 * True when making `parentId` the parent of `id` would create a cycle, i.e.
 * `parentId` is `id` itself or one of its descendants. An already cyclic
 * ancestor chain is also refused, since attaching to it can never be valid.
 */
export function wouldCreateCycle(
  id: string,
  parentId: string,
  getParentId: (id: string) => string | null | undefined
): boolean {
  const seen = new Set<string>()
  let current: string | null | undefined = parentId
  while (current) {
    if (current === id || seen.has(current)) return true
    seen.add(current)
    current = getParentId(current)
  }
  return false
}
