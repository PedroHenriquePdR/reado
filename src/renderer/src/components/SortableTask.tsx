import { memo, useCallback } from 'react'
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
  depth: number
  collapsed: boolean
  hasChildren: boolean
  /** Off for subtask rows in views that cannot nest (E14). */
  sortable?: boolean
  tabbable?: boolean
  onFocusRow?: (id: string) => void
  onSelectKey?: (id: string, mode?: 'toggle' | 'range') => void
  onToggleCollapse?: (id: string) => void
  groupId: string
  projectId?: string | null
  sectionId?: string | null
  now: Date
  timeFormat: '12' | '24'
  showProject: boolean
  selectionMode?: boolean
  selectedIds?: ReadonlySet<string>
  onToggleSelect?: (id: string) => void
}

/**
 * One draggable row. Memoized with plain props (plan E36c): with stable
 * nodes and callbacks, a change to one task renders one row, not the 200
 * rows on screen.
 */
export const SortableTask = memo(function SortableTask({
  node,
  depth,
  collapsed,
  hasChildren,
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
  const toggleCollapse = useCallback(() => onToggleCollapse?.(node.id), [onToggleCollapse, node.id])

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
        depth={depth}
        flat
        collapsed={collapsed}
        onToggleCollapse={hasChildren ? toggleCollapse : undefined}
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
})
