import { useEffect, useRef, useState, type CSSProperties } from 'react'
import clsx from 'clsx'
import {
  Archive,
  Check,
  ChevronDown,
  ChevronRight,
  Flag,
  GripVertical,
  Hash,
  ListTree,
  MoreHorizontal,
  Repeat2,
  Trash2
} from 'lucide-react'
import { colorHex, PRIORITY_COLORS, PRIORITY_LABELS } from '../lib/colors'
import { dueTone, formatDue } from '../lib/format'
import type { TaskNode } from '../lib/selectors'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { ConfirmDialog } from './ConfirmDialog'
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
  const updateTask = useAppStore((state) => state.updateTask)
  const deleteTask = useAppStore((state) => state.deleteTask)
  const archiveTasks = useAppStore((state) => state.archiveTasks)
  const openTask = useAppStore((state) => state.openTask)

  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event: PointerEvent): void => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [menuOpen])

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
      <div
        className={clsx(
          styles.row,
          node.isCompleted && styles.completed,
          selected && styles.rowSelected
        )}
        data-task-id={node.id}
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
            className={clsx(styles.more, menuOpen && styles.moreOpen)}
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Mais ações da tarefa"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
          >
            <MoreHorizontal size={16} />
          </button>
          {menuOpen ? (
            <div className={styles.menu} ref={menuRef} role="menu">
              <div className={styles.menuLabel}>Prioridade</div>
              {([1, 2, 3, 4] as const).map((priority) => (
                <button
                  key={priority}
                  className={styles.menuItem}
                  role="menuitem"
                  onClick={() => {
                    void updateTask({ id: node.id, priority })
                    setMenuOpen(false)
                  }}
                >
                  <Flag
                    size={14}
                    fill={priority < 4 ? 'currentColor' : 'none'}
                    style={{ color: PRIORITY_COLORS[priority] }}
                  />
                  <span>{PRIORITY_LABELS[priority]}</span>
                  {node.priority === priority ? <Check size={13} className={styles.menuCheck} /> : null}
                </button>
              ))}
              <div className={styles.menuDivider} />
              <button
                className={styles.menuItem}
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  void archiveTasks([node.id])
                }}
              >
                <Archive size={14} />
                <span>Arquivar tarefa</span>
              </button>
              <div className={styles.menuDivider} />
              <button
                className={clsx(styles.menuItem, styles.menuDanger)}
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  setConfirmDelete(true)
                }}
              >
                <Trash2 size={14} />
                <span>Excluir tarefa</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>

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

      <ConfirmDialog
        open={confirmDelete}
        title="Excluir tarefa?"
        description={`“${node.content}” será removida junto com suas subtarefas.`}
        confirmLabel="Excluir"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false)
          await deleteTask(node.id)
        }}
      />
    </div>
  )
}
