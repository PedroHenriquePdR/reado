import type { TaskChanges } from '@shared/api'
import type { Task } from '@shared/types'

/**
 * The store's tasks with what an action changed (plan E36e): changed tasks
 * replaced, removed ones dropped, new ones added. Unchanged tasks keep their
 * object, so rows of untouched tasks see the same data. `sort` keeps the
 * store's order (completed last, then child order).
 */
export function mergeTaskChanges(
  current: Task[],
  changes: Pick<TaskChanges, 'tasks' | 'removedIds'>,
  sort: (tasks: Task[]) => Task[]
): Task[] {
  const changed = new Map(changes.tasks.map((task) => [task.id, task]))
  const removed = new Set(changes.removedIds)
  const next: Task[] = []
  for (const task of current) {
    if (removed.has(task.id)) continue
    const update = changed.get(task.id)
    next.push(update ?? task)
    changed.delete(task.id)
  }
  next.push(...changed.values())
  return sort(next)
}
