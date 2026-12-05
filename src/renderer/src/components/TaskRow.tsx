import { useCallback, useRef, useState, type CSSProperties } from 'react'
import clsx from 'clsx'
import {
  Check,
  ChevronDown,
  ChevronRight,
  Flag,
  GripVertical,
  Hash,
  ListTree,
  MoreHorizontal,
  Repeat2
} from 'lucide-react'
import { colorHex, PRIORITY_COLORS, PRIORITY_LABELS } from '../lib/colors'
import { dueTone, formatDue } from '../lib/format'
import type { TaskNode } from '../lib/selectors'
import { orderNextTo } from '../lib/taskTree'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { TaskComposer } from './TaskComposer'
import { TaskMenu } from './TaskMenu'
import type { DragHandleProps } from './SortableTask'
import styles from './TaskRow.module.css'

interface TaskRowProps {
  node: TaskNode
  now: Date
  timeFormat: '12' | '24'
  depth?: number
  showProject?: boolean
  dragHandleProps?: DragHandleProps
  selectionMode?: boolean
  selectedIds?: string[]
  onToggleSelect?: (id: string) => void
  /** One row of a flat list (plan E14): indented by depth, children not drawn here. */
  flat?: boolean
  collapsed?: boolean
  onToggleCollapse?: () => void
}

export function TaskRow({
  node,
  now,
  timeFormat,
  depth = 0,
  showProject = true,
  dragHandleProps,
  selectionMode = false,
  selectedIds = [],
  onToggleSelect,
  flat = false,
  collapsed = false,
  onToggleCollapse
}: TaskRowProps): React.JSX.Element {
  const t = useT()
  const projects = useAppStore((state) => state.projects)
  const labels = useAppStore((state) => state.labels)
  const toggleTask = useAppStore((state) => state.toggleTask)
  const openTask = useAppStore((state) => state.openTask)

  const [menuOpen, setMenuOpen] = useState(false)
  // Mounted only while the menu (or a dialog it opened) is in use.
  const [menuActive, setMenuActive] = useState(false)
  const menuIdle = useCallback(() => setMenuActive(false), [])
  // Context menu at the pointer; null opens it under the "more" button.
  const [menuPoint, setMenuPoint] = useState<{ x: number; y: number } | null>(null)
  const [addingAt, setAddingAt] = useState<{ position: 'above' | 'below'; order: number } | null>(
    null
  )
  const moreRef = useRef<HTMLButtonElement | null>(null)
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const openMenu = (point: { x: number; y: number } | null): void => {
    setMenuPoint(point)
    setMenuActive(true)
    setMenuOpen(true)
  }
  const addAt = (position: 'above' | 'below'): void => {
    const tasks = useAppStore.getState().tasks
    setAddingAt({ position, order: orderNextTo(tasks, node, position) })
  }
  const composer = addingAt ? (
    <TaskComposer
      autoFocus
      keepOpen={false}
      defaults={{ projectId: node.projectId, sectionId: node.sectionId }}
      parentId={node.parentId}
      childOrder={addingAt.order}
      onCancel={() => setAddingAt(null)}
      onCreated={() => setAddingAt(null)}
    />
  ) : null

  const selected = selectedIds.includes(node.id)
  const project = node.projectId
    ? projects.find((item) => item.id === node.projectId)
    : undefined
  const nodeLabels = node.labelIds
    .map((id) => labels.find((label) => label.id === id))
    .filter((label): label is NonNullable<typeof label> => Boolean(label))

  const due = formatDue(node, now, timeFormat)
  const tone = dueTone(node, now)
  const hasMeta = Boolean(due) || nodeLabels.length > 0 || (showProject && project) || node.children.length > 0

  return (
    <div
      className={styles.wrapper}
      data-depth={depth}
      data-flat={flat || undefined}
      style={flat ? ({ '--depth': depth } as CSSProperties) : undefined}
    >
      {addingAt?.position === 'above' ? composer : null}
      <div
        className={clsx(
          styles.row,
          node.isCompleted && styles.completed,
          selected && styles.rowSelected
        )}
        data-task-id={node.id}
        onContextMenu={(event) => {
          // Right click opens the task menu at the pointer (E11f).
          event.preventDefault()
          openMenu({ x: event.clientX, y: event.clientY })
        }}
        onKeyDown={(event) => {
          if ((event.key === 'F10' && event.shiftKey) || event.key === 'ContextMenu') {
            event.preventDefault()
            openMenu(null)
          }
        }}
      >
        {selectionMode ? (
          <button
            className={clsx(styles.selectBox, selected && styles.selectBoxChecked)}
            onClick={() => onToggleSelect?.(node.id)}
            aria-label={selected ? 'Desmarcar tarefa' : 'Selecionar tarefa'}
            aria-pressed={selected}
          >
            {selected ? <Check size={11} strokeWidth={3} /> : null}
          </button>
        ) : dragHandleProps ? (
          <button
            className={styles.dragHandle}
            {...dragHandleProps.attributes}
            {...dragHandleProps.listeners}
            aria-label="Mover tarefa"
            title="Mover tarefa"
          >
            <GripVertical size={13} />
          </button>
        ) : (
          <span className={styles.dragHandleSpacer} />
        )}
        {flat ? (
          node.children.length > 0 && onToggleCollapse ? (
            <button
              className={styles.collapseToggle}
              onClick={onToggleCollapse}
              aria-expanded={!collapsed}
              aria-label={collapsed ? t('subtasks.expand') : t('subtasks.collapse')}
              title={collapsed ? t('subtasks.expand') : t('subtasks.collapse')}
            >
              {collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
            </button>
          ) : (
            <span className={styles.collapseSpacer} />
          )
        ) : null}
        <button
          className={clsx(styles.checkbox, node.isCompleted && styles.checked)}
          onClick={() => void toggleTask(node.id, !node.isCompleted)}
          aria-label={node.isCompleted ? 'Reabrir tarefa' : 'Concluir tarefa'}
          title={node.isRecurring ? 'Concluir avança a recorrência' : undefined}
        >
          <Check className={styles.checkIcon} size={12} strokeWidth={3} />
        </button>

        <button
          className={styles.content}
          data-row-focus=""
          onClick={() => {
            if (selectionMode) onToggleSelect?.(node.id)
            else openTask(node.id)
          }}
        >
          <span className={styles.contentText}>{node.content}</span>
          {hasMeta ? (
            <span className={styles.meta}>
              {due ? (
                <span className={clsx(styles.due, styles[tone])}>
                  {due}
                  {node.isRecurring ? <Repeat2 size={11} className={styles.repeatIcon} /> : null}
                </span>
              ) : null}
              {nodeLabels.map((label) => (
                <span key={label.id} className={styles.label}>
                  @{label.name}
                </span>
              ))}
              {showProject && project ? (
                <span className={styles.project}>
                  <Hash size={11} style={{ color: colorHex(project.color) }} />
                  {project.name}
                </span>
              ) : null}
              {node.children.length > 0 ? (
                <span className={styles.subtasks}>
                  <ListTree size={12} />
                  {node.children.length}
                </span>
              ) : null}
            </span>
          ) : null}
        </button>

        {node.priority < 4 ? (
          <span
            className={styles.priorityFlag}
            style={{ color: PRIORITY_COLORS[node.priority] }}
            title={PRIORITY_LABELS[node.priority]}
            role="img"
            aria-label={PRIORITY_LABELS[node.priority]}
          >
            <Flag size={13} fill="currentColor" />
          </span>
        ) : (
          <span className={styles.prioritySpacer} />
        )}

        <div className={styles.moreWrap}>
          <button
            ref={moreRef}
            className={clsx(styles.more, menuOpen && styles.moreOpen)}
            onClick={() => (menuOpen ? closeMenu() : openMenu(null))}
            aria-label={t('taskMenu.more')}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
          >
            <MoreHorizontal size={16} />
          </button>
          {menuActive ? (
            <TaskMenu
              task={node}
              open={menuOpen}
              onClose={closeMenu}
              anchorRef={moreRef}
              point={menuPoint}
              onAddAt={flat ? addAt : undefined}
              onIdle={menuIdle}
            />
          ) : null}
        </div>
      </div>
      {addingAt?.position === 'below' ? composer : null}

      {!flat && node.children.length > 0 ? (
        <div className={styles.children}>
          {node.children.map((child) => (
            <TaskRow
              key={child.id}
              node={child}
              now={now}
              timeFormat={timeFormat}
              depth={depth + 1}
              showProject={false}
              selectionMode={selectionMode}
              selectedIds={selectedIds}
              onToggleSelect={onToggleSelect}
            />
          ))}
        </div>
      ) : null}

    </div>
  )
}
