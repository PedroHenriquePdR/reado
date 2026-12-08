import type { Task } from '@shared/types'

export interface SubtaskStats {
  done: number
  total: number
}

const cache = new WeakMap<readonly Task[], Map<string, SubtaskStats>>()

/**
 * Direct subtasks per parent, done ones included, for a row's "done/total"
 * as the original's (plan E81). Built once per tasks array, so a long list
 * does not count again for every row.
 */
export function subtaskStats(tasks: readonly Task[]): Map<string, SubtaskStats> {
  const cached = cache.get(tasks)
  if (cached) return cached
  const stats = new Map<string, SubtaskStats>()
  for (const task of tasks) {
    if (!task.parentId) continue
    const entry = stats.get(task.parentId) ?? { done: 0, total: 0 }
    entry.total += 1
    if (task.isCompleted) entry.done += 1
    stats.set(task.parentId, entry)
  }
  cache.set(tasks, stats)
  return stats
}
