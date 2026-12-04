import type { Label, Task } from '@shared/types'

export type LabelBulkState = 'all' | 'none' | 'mixed'

export function getBulkLabelState(
  tasks: Pick<Task, 'labelIds'>[],
  labelId: string
): LabelBulkState {
  if (tasks.length === 0) return 'none'
  const count = tasks.filter((task) => task.labelIds.includes(labelId)).length
  if (count === 0) return 'none'
  if (count === tasks.length) return 'all'
  return 'mixed'
}

export function buildBulkLabelInput(
  tasks: Pick<Task, 'labelIds'>[],
  labels: Pick<Label, 'id'>[],
  changes: Record<string, boolean | undefined>
): { addLabelIds: string[]; removeLabelIds: string[] } {
  const addLabelIds: string[] = []
  const removeLabelIds: string[] = []

  for (const label of labels) {
    const change = changes[label.id]
    if (change === undefined) continue
    const state = getBulkLabelState(tasks, label.id)
    if (change && state !== 'all') addLabelIds.push(label.id)
    if (!change && state !== 'none') removeLabelIds.push(label.id)
  }

  return { addLabelIds, removeLabelIds }
}
