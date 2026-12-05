import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { FlatRow } from '../lib/taskTree'
import { TaskRow } from './TaskRow'
import styles from './SortableTask.module.css'

export interface DragHandleProps {
  attributes: ReturnType<typeof useSortable>['attributes']
  listeners: ReturnType<typeof useSortable>['listeners']
}

interface SortableTaskProps {
  row: FlatRow
  /** Off for subtask rows in views that cannot nest (E14). */
  sortable?: boolean
  tabbable?: boolean
  onFocusRow?: (id: string) => void
  onSelectKey?: (id: string) => void
  onToggleCollapse?: () => void
  groupId: string
  projectId?: string | null
  sectionId?: string | null
  now: Date
  timeFormat: '12' | '24'
  showProject: boolean
  selectionMode?: boolean
  selectedIds?: string[]
  onToggleSelect?: (id: string) => void
}

export function SortableTask({
  row,
  sortable = true,
  tabbable,
  onFocusRow,
  onSelectKey,
  onToggleCollapse,
  groupId,
  projectId,
  sectionId,
  now,
  timeFormat,
  showProject,
  selectionMode,
  selectedIds,
  onToggleSelect
}: SortableTaskProps): React.JSX.Element {
  const node = row.node
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: node.id,
    disabled: !sortable,
    data: {
      type: 'task',
      label: node.content,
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
        depth={row.depth}
        flat
        collapsed={row.collapsed}
        onToggleCollapse={onToggleCollapse}
        tabbable={tabbable}
        onFocusRow={onFocusRow}
        onSelectKey={onSelectKey}
        now={now}
        timeFormat={timeFormat}
        showProject={showProject}
        dragHandleProps={selectionMode || !sortable ? undefined : { attributes, listeners }}
        selectionMode={selectionMode}
        selectedIds={selectedIds}
        onToggleSelect={onToggleSelect}
      />
    </div>
  )
}
