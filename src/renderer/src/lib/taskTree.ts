import type { Task } from '@shared/types'
import { compareTasks, type TaskNode } from './selectors'

/**
 * Task lists as visible rows with a depth (plan E14): the list is flat, so
 * a subtask can be dragged, indented and collapsed, and the keyboard moves
 * through the rows in order (E15).
 */

export interface FlatRow {
  node: TaskNode
  /** 0 for a top-level row of the list. */
  depth: number
  parentId: string | null
  hasChildren: boolean
  collapsed: boolean
}

/** Rows in display order; the subtasks of a collapsed task are left out. */
export function flattenVisible(nodes: TaskNode[], collapsed: ReadonlySet<string>): FlatRow[] {
  const rows: FlatRow[] = []
  const visit = (list: TaskNode[], depth: number, parentId: string | null): void => {
    for (const node of list) {
      const hasChildren = node.children.length > 0
      const isCollapsed = hasChildren && collapsed.has(node.id)
      rows.push({ node, depth, parentId, hasChildren, collapsed: isCollapsed })
      if (hasChildren && !isCollapsed) visit(node.children, depth + 1, node.id)
    }
  }
  visit(nodes, 0, null)
  return rows
}

/** How many rows `flattenVisible` gives, without building them. */
export function visibleRowCount(nodes: TaskNode[], collapsed: ReadonlySet<string>): number {
  let count = 0
  const visit = (list: TaskNode[]): void => {
    for (const node of list) {
      count += 1
      if (node.children.length > 0 && !collapsed.has(node.id)) visit(node.children)
    }
  }
  visit(nodes)
  return count
}

/**
 * How many rows of each group to mount when only `budget` rows fit, in
 * order: the first groups fill first (plan E36).
 */
export function groupRowLimits(counts: readonly number[], budget: number): number[] {
  let left = budget
  return counts.map((count) => {
    const limit = Math.max(0, Math.min(count, left))
    left -= count
    return limit
  })
}

/** Any flat tree row: tasks (E14) and projects in the sidebar (E16). */
export interface TreeRowLike {
  node: { id: string }
  depth: number
}

/** The rows without what is under `id` (it travels with `id` while dragged). */
export function withoutDescendants<R extends TreeRowLike>(rows: R[], id: string): R[] {
  const index = rows.findIndex((row) => row.node.id === id)
  if (index < 0) return rows
  let end = index + 1
  while (end < rows.length && rows[end].depth > rows[index].depth) end += 1
  return [...rows.slice(0, index + 1), ...rows.slice(end)]
}

export interface DropProjection {
  depth: number
  parentId: string | null
  /** Siblings right before and after the new place, for the order. */
  previousSiblingId: string | null
  nextSiblingId: string | null
}

/**
 * Where a dragged row lands (the dnd-kit tree pattern): it takes `overId`'s
 * place and its depth follows the horizontal offset, between the depth of
 * the row below and one more than the row above, capped by `maxDepth`.
 */
export function projectDrop(
  rows: readonly TreeRowLike[],
  activeId: string,
  overId: string,
  offsetX: number,
  indentWidth: number,
  maxDepth: number
): DropProjection | null {
  const activeIndex = rows.findIndex((row) => row.node.id === activeId)
  const overIndex = rows.findIndex((row) => row.node.id === overId)
  if (activeIndex < 0 || overIndex < 0) return null
  const moved = [...rows]
  const [active] = moved.splice(activeIndex, 1)
  moved.splice(overIndex, 0, active)

  const previous = moved[overIndex - 1]
  const next = moved[overIndex + 1]
  const upper = Math.min(previous ? previous.depth + 1 : 0, Math.max(0, maxDepth))
  const lower = Math.min(next ? next.depth : 0, upper)
  const wanted = active.depth + Math.round(offsetX / indentWidth)
  const depth = Math.max(lower, Math.min(wanted, upper))

  let parentId: string | null = null
  if (depth > 0) {
    for (let index = overIndex - 1; index >= 0; index -= 1) {
      if (moved[index].depth === depth - 1) {
        parentId = moved[index].node.id
        break
      }
    }
  }

  let previousSiblingId: string | null = null
  for (let index = overIndex - 1; index >= 0; index -= 1) {
    if (moved[index].depth < depth) break
    if (moved[index].depth === depth) {
      previousSiblingId = moved[index].node.id
      break
    }
  }
  let nextSiblingId: string | null = null
  for (let index = overIndex + 1; index < moved.length; index += 1) {
    if (moved[index].depth < depth) break
    if (moved[index].depth === depth) {
      nextSiblingId = moved[index].node.id
      break
    }
  }
  return { depth, parentId, previousSiblingId, nextSiblingId }
}

/** Order between two neighbors (either may be missing). */
export function orderBetween(previous: number | null, next: number | null): number {
  if (previous === null && next === null) return 1
  if (previous === null) return (next as number) - 1
  if (next === null) return previous + 1
  return (previous + next) / 2
}

/** Open siblings of `task` in the data, in list order (it included). */
function siblingsOf(tasks: Task[], task: Task): Task[] {
  return tasks
    .filter(
      (item) =>
        (item.id === task.id || !item.isCompleted) &&
        item.parentId === task.parentId &&
        (task.parentId !== null ||
          (item.projectId === task.projectId && item.sectionId === task.sectionId))
    )
    .sort(compareTasks)
}

/** Ctrl+]: the open task right above, at the same level, becomes the parent. */
export function indentTarget(tasks: Task[], task: Task): string | null {
  const siblings = siblingsOf(tasks, task)
  const index = siblings.findIndex((item) => item.id === task.id)
  return index > 0 ? siblings[index - 1].id : null
}

/** Ctrl+[: the task goes up one level, right after its old parent. */
export function outdentTarget(
  tasks: Task[],
  task: Task
): { parentId: string | null; childOrder: number } | null {
  if (!task.parentId) return null
  const parent = tasks.find((item) => item.id === task.parentId)
  if (!parent) return null
  const siblings = siblingsOf(tasks, parent)
  const index = siblings.findIndex((item) => item.id === parent.id)
  const next = siblings[index + 1]
  return {
    parentId: parent.parentId,
    childOrder: orderBetween(parent.childOrder, next ? next.childOrder : null)
  }
}

/** Collapsed ids that still name an existing task (the stored list is pruned). */
export function pruneCollapsed(ids: readonly string[], tasks: Task[]): string[] {
  const existing = new Set(tasks.map((task) => task.id))
  return ids.filter((id) => existing.has(id))
}

/** Levels of a subtree (a task without subtasks is 1). */
export function nodeHeight(node: TaskNode): number {
  return 1 + Math.max(0, ...node.children.map(nodeHeight))
}

/** Every task under `id` (children, grandchildren…), for the panel tree (E14c). */
export function descendantsOf(tasks: Task[], id: string): Task[] {
  const byParent = new Map<string, Task[]>()
  for (const task of tasks) {
    if (!task.parentId) continue
    const list = byParent.get(task.parentId) ?? []
    list.push(task)
    byParent.set(task.parentId, list)
  }
  const result: Task[] = []
  const seen = new Set<string>([id])
  const queue = [id]
  while (queue.length > 0) {
    for (const child of byParent.get(queue.shift() as string) ?? []) {
      if (seen.has(child.id)) continue
      seen.add(child.id)
      result.push(child)
      queue.push(child.id)
    }
  }
  return result
}

/** Order for a new task right above or below `task`, among its siblings (E11e). */
export function orderNextTo(tasks: Task[], task: Task, position: 'above' | 'below'): number {
  const siblings = siblingsOf(tasks, task)
  const index = siblings.findIndex((item) => item.id === task.id)
  const neighbor = siblings[position === 'above' ? index - 1 : index + 1]
  return position === 'above'
    ? orderBetween(neighbor ? neighbor.childOrder : null, task.childOrder)
    : orderBetween(task.childOrder, neighbor ? neighbor.childOrder : null)
}
