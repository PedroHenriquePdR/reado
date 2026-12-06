import type { MoveTasksInput, UpdateTaskInput } from '@shared/api'
import type { Task } from '@shared/types'

/**
 * A card dropped on a column of a board outside a project (plan E45b; a
 * ReaDo rule, the original was not observed here): the column's value is
 * applied: the day, the priority, the project or the label.
 */
export function groupDropChange(
  task: Task,
  group: { id: string; dueDate?: string }
): { kind: 'update'; patch: UpdateTaskInput } | { kind: 'move'; input: MoveTasksInput } | null {
  if (group.dueDate) return { kind: 'update', patch: { id: task.id, dueDate: group.dueDate } }
  const [kind, value] = group.id.split(':')
  if (kind === 'priority' && ['1', '2', '3', '4'].includes(value)) {
    return { kind: 'update', patch: { id: task.id, priority: Number(value) as 1 | 2 | 3 | 4 } }
  }
  if (kind === 'project' && value) {
    return { kind: 'move', input: { ids: [task.id], projectId: value === 'inbox' ? null : value, sectionId: null, parentId: null } }
  }
  if (kind === 'label' && value && value !== 'none') {
    return task.labelIds.includes(value) ? null : { kind: 'update', patch: { id: task.id, labelIds: [...task.labelIds, value] } }
  }
  return null
}
