import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { TaskNode } from '../lib/selectors'
import { TaskRow } from './TaskRow'
import styles from './SortableTask.module.css'

export interface DragHandleProps {
  attributes: ReturnType<typeof useSortable>['attributes']
  listeners: ReturnType<typeof useSortable>['listeners']
}

interface SortableTaskProps {
  node: TaskNode
  groupId: string
  projectId?: string | null
  sectionId?: string | null
  now: Date
  timeFormat: '12' | '24'
  showProject: boolean
}

export function SortableTask({
  node,
  groupId,
  projectId,
  sectionId,
  now,
  timeFormat,
  showProject
}: SortableTaskProps): React.JSX.Element {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: node.id,
    data: {
      type: 'task',
      taskId: node.id,
      groupId,
      projectId,
      sectionId
    }
  })

  return (
    <div
      ref={setNodeRef}
      className={isDragging ? styles.dragging : undefined}
      style={{
        transform: CSS.Transform.toString(transform),
        transition
      }}
    >
      <TaskRow
        node={node}
        now={now}
        timeFormat={timeFormat}
        showProject={showProject}
        dragHandleProps={{ attributes, listeners }}
      />
    </div>
  )
}
