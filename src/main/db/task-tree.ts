import { AppError } from '@shared/errors'
import { wouldCreateCycle } from '@shared/tree'
import { getSqlite } from './database'

/**
 * Task hierarchy rules shared by create, update and move (plan E14):
 * a parent must exist and be active, no cycles, at most five levels
 * (decision 8), and a subtree always lives in its root's project/section.
 */

/** Levels of a task tree: a top-level task is level 1. */
export const MAX_TASK_LEVELS = 5

interface ParentRow {
  id: string
  parent_id: string | null
  project_id: string | null
  section_id: string | null
  deleted_at: string | null
  archived_at: string | null
}

function parentRow(id: string): ParentRow | undefined {
  return getSqlite()
    .prepare(
      'SELECT id, parent_id, project_id, section_id, deleted_at, archived_at FROM tasks WHERE id = ?'
    )
    .get(id) as ParentRow | undefined
}

function parentIdOf(id: string): string | null {
  return parentRow(id)?.parent_id ?? null
}

/** Level of `id` (1 = top level). Stops at a broken or cyclic chain. */
export function levelOf(id: string): number {
  const seen = new Set<string>()
  let level = 1
  let current = parentIdOf(id)
  while (current && !seen.has(current)) {
    seen.add(current)
    level += 1
    current = parentIdOf(current)
  }
  return level
}

/** Levels from `id` down to its deepest active descendant (a leaf is 1). */
export function heightOf(id: string): number {
  const row = getSqlite()
    .prepare(
      `WITH RECURSIVE tree(id, depth) AS (
         SELECT id, 1 FROM tasks WHERE id = ?
         UNION
         SELECT t.id, tree.depth + 1 FROM tasks t JOIN tree ON t.parent_id = tree.id
         WHERE t.deleted_at IS NULL AND tree.depth < 64
       )
       SELECT MAX(depth) AS height FROM tree`
    )
    .get(id) as { height: number | null }
  return row.height ?? 1
}

/**
 * Checks `parentId` as the new parent of `id` (null for a task being
 * created) and returns it. The subtree of `id` must still fit in five levels.
 */
export function assertParent(id: string | null, parentId: string): ParentRow {
  const parent = parentRow(parentId)
  if (!parent || parent.deleted_at) {
    throw new AppError('task.parentNotFound', 'A tarefa-mãe não foi encontrada')
  }
  if (parent.archived_at) {
    throw new AppError('task.parentInactive', 'A tarefa-mãe está arquivada')
  }
  if (id && (parentId === id || wouldCreateCycle(id, parentId, parentIdOf))) {
    throw new AppError('task.cycle', 'Uma tarefa não pode ser subtarefa de uma das suas subtarefas')
  }
  if (levelOf(parentId) + (id ? heightOf(id) : 1) > MAX_TASK_LEVELS) {
    throw new AppError('task.tooDeep', `As subtarefas vão até ${MAX_TASK_LEVELS} níveis`)
  }
  return parent
}

/** Ids of the active descendants of `id` (not `id` itself). */
export function descendantIds(id: string): string[] {
  return (
    getSqlite()
      .prepare(
        `WITH RECURSIVE descendants(id) AS (
           SELECT id FROM tasks WHERE parent_id = ? AND deleted_at IS NULL
           UNION
           SELECT t.id FROM tasks t JOIN descendants d ON t.parent_id = d.id
           WHERE t.deleted_at IS NULL
         )
         SELECT id FROM descendants`
      )
      .all(id) as Array<{ id: string }>
  ).map((row) => row.id)
}

/** The descendants of `id` follow it to its project and section. */
export function propagateContainer(
  id: string,
  projectId: string | null,
  sectionId: string | null,
  timestamp: string
): void {
  const update = getSqlite().prepare(
    'UPDATE tasks SET project_id = ?, section_id = ?, updated_at = ? WHERE id = ?'
  )
  for (const childId of descendantIds(id)) update.run(projectId, sectionId, timestamp, childId)
}

/** Order that puts a task after the last child of `parentId` (or of the top level). */
export function endOrder(
  parentId: string | null,
  projectId: string | null,
  sectionId: string | null
): number {
  const connection = getSqlite()
  const row = parentId
    ? (connection
        .prepare('SELECT MAX(child_order) AS last FROM tasks WHERE parent_id = ? AND deleted_at IS NULL')
        .get(parentId) as { last: number | null })
    : (connection
        .prepare(
          `SELECT MAX(child_order) AS last FROM tasks
           WHERE parent_id IS NULL AND deleted_at IS NULL
             AND project_id IS ? AND section_id IS ?`
        )
        .get(projectId, sectionId) as { last: number | null })
  return (row.last ?? 0) + 1
}
