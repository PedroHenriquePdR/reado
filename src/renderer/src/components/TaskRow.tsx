import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import clsx from 'clsx'
import {
  Check,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Hash,
  ListTree,
  MoreHorizontal,
  Repeat2,
  Target,
  Clock,
  Pencil,
  CalendarDays,
  MessageSquare
} from 'lucide-react'
import { colorVar, PRIORITY_COLORS } from '../lib/colors'
import { dueTone, formatClock, formatDue } from '../lib/format'
import type { TaskNode } from '../lib/selectors'
import { matchCommand } from '../lib/commands'
import { orderNextTo } from '../lib/taskTree'
import { deadlineText, deadlineTone } from '../lib/deadline'
import { durationEnd, formatDuration } from '../lib/duration'
import { useT } from '../lib/useT'
import { subtaskStats } from '../lib/subtaskStats'
import { useAppStore } from '../store/appStore'
import { TaskComposer } from './TaskComposer'
import { TaskMenu } from './TaskMenu'
import type { DragHandleProps } from './SortableTask'
import styles from './TaskRow.module.css'
import { isUncompletable, taskDisplayContent } from '@shared/postpone'
import { RichText } from './RichText'

interface TaskRowProps {
  node: TaskNode
  now: Date
  timeFormat: '12' | '24'
  depth?: number
  showProject?: boolean
  dragHandleProps?: DragHandleProps
  selectionMode?: boolean
  /** Selected tasks (a Set: one lookup per row, E36a). */
  selectedIds?: ReadonlySet<string>
  onToggleSelect?: (id: string) => void
  /** One row of a flat list (plan E14): indented by depth, children not drawn here. */
  flat?: boolean
  collapsed?: boolean
  onToggleCollapse?: () => void
  /** Roving tabindex (E15a): only one row of a list is a Tab stop. */
  tabbable?: boolean
  onFocusRow?: (id: string) => void
  /** Space on the row: selection (E15b). */
  onSelectKey?: (id: string, mode?: 'toggle' | 'range') => void
}

export function TaskRow({
  node,
  now,
  timeFormat,
  depth = 0,
  showProject = true,
  dragHandleProps,
  selectionMode = false,
  selectedIds,
  onToggleSelect,
  flat = false,
  collapsed = false,
  onToggleCollapse,
  tabbable = true,
  onFocusRow,
  onSelectKey
}: TaskRowProps): React.JSX.Element {
  const t = useT()
  const projects = useAppStore((state) => state.projects)
  const labels = useAppStore((state) => state.labels)
  const sections = useAppStore((state) => state.sections)
  // "done/total" over all direct subtasks, as the original (plan E81).
  const stats = useAppStore((state) => subtaskStats(state.tasks).get(node.id))
  const toggleTask = useAppStore((state) => state.toggleTask)
  const openTask = useAppStore((state) => state.openTask)
  const updateTask = useAppStore((state) => state.updateTask)
  const indentTask = useAppStore((state) => state.indentTask)
  const outdentTask = useAppStore((state) => state.outdentTask)
  const rowAction = useAppStore((state) =>
    state.rowAction?.taskId === node.id ? state.rowAction : null
  )
  const tabIndex = tabbable ? 0 : -1

  const [menuOpen, setMenuOpen] = useState(false)
  // Mounted only while the menu (or a dialog it opened) is in use.
  const [menuActive, setMenuActive] = useState(false)
  const menuIdle = useCallback(() => setMenuActive(false), [])
  // Which dialog the menu opens straight on (D, M, Delete); the key remounts it.
  const [menuStart, setMenuStart] = useState<{ action?: 'schedule' | 'move' | 'delete' | 'priority' | 'deadline'; key: number }>({ key: 0 })
  // Context menu at the pointer; null opens it under the "more" button.
  const [menuPoint, setMenuPoint] = useState<{ x: number; y: number } | null>(null)
  const [addingAt, setAddingAt] = useState<{ position: 'above' | 'below'; order: number } | null>(
    null
  )
  const moreRef = useRef<HTMLButtonElement | null>(null)
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const openMenu = (point: { x: number; y: number } | null): void => {
    setMenuPoint(point)
    setMenuStart((current) => ({ key: current.key + 1 }))
    setMenuActive(true)
    setMenuOpen(true)
  }
  const openAction = (action: 'schedule' | 'move' | 'delete' | 'priority' | 'deadline'): void => {
    setMenuPoint(null)
    setMenuStart((current) => ({ action, key: current.key + 1 }))
    setMenuOpen(false)
    setMenuActive(true)
  }
  useEffect(() => {
    if (rowAction) openAction(rowAction.action)
    // Each palette request has its own nonce.
  }, [rowAction?.nonce])

  /** Keys of the focused row (decision 16, plan E15b). */
  const onRowKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.defaultPrevented) return
    const command = matchCommand(event, 'task')
    if (!command || command === 'pending') return
    if (command === 'taskMenu') {
      event.preventDefault()
      openMenu(null)
      return
    }
    // The other keys belong to the row's main button (not the checkbox,
    // the drag handle during a keyboard drag, or a text field).
    if (!(event.target instanceof HTMLElement) || !event.target.hasAttribute('data-row-focus')) return
    const refocus = (): void => {
      window.requestAnimationFrame(() =>
        document
          .querySelector<HTMLElement>(`[data-task-id="${CSS.escape(node.id)}"] [data-row-focus]`)
          ?.focus()
      )
    }
    switch (command) {
      case 'openTask':
        return
      case 'editTask':
        openTask(node.id, { focus: 'title' })
        break
      case 'commentTask':
        openTask(node.id, { focus: 'comment' })
        break
      case 'changeLabels':
        openTask(node.id, { focus: 'labels' })
        break
      case 'reminders':
        openTask(node.id, { focus: 'reminders' })
        break
      case 'changePriority':
        openAction('priority')
        break
      case 'setDeadline':
        openAction('deadline')
        break
      case 'removeDeadline':
        if (node.deadline) void updateTask({ id: node.id, deadline: null })
        break
      case 'removeDate':
        if (node.dueDate) void updateTask({ id: node.id, dueDate: null })
        break
      case 'openInProject':
        useAppStore.getState().revealTask(node)
        break
      case 'pickUp': {
        // Shift+Space picks the task up (plan E41f): the drag handle starts
        // a keyboard drag; arrows move it, Space drops it, Esc puts it back.
        const handle = (event.target as HTMLElement)
          .closest('[data-task-id]')
          ?.querySelector<HTMLElement>('[data-drag-handle]')
        if (!handle) return
        handle.focus()
        handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }))
        break
      }
      case 'toggleSubtasks':
        if (node.children.length > 0) onToggleCollapse?.()
        break
      case 'editAbove':
      case 'editBelow': {
        // The task above or below, edited in the panel (Ctrl+↑/↓, plan E41a).
        const rows = [...document.querySelectorAll<HTMLElement>('[data-task-id] [data-row-focus]')]
        const index = rows.indexOf(event.target)
        const next = rows[command === 'editAbove' ? index - 1 : index + 1]
        const id = next?.closest<HTMLElement>('[data-task-id]')?.dataset.taskId
        if (id) openTask(id, { focus: 'title' })
        break
      }
      case 'completeTask':
        if (!isUncompletable(node.content)) void toggleTask(node.id, !node.isCompleted)
        break
      case 'priority1':
      case 'priority2':
      case 'priority3':
      case 'priority4':
        void updateTask({ id: node.id, priority: Number(command.slice(-1)) as 1 | 2 | 3 | 4 })
        break
      case 'scheduleTask':
        openAction('schedule')
        break
      case 'moveTask':
        openAction('move')
        break
      case 'deleteTask':
        openAction('delete')
        break
      case 'selectTask':
        onSelectKey?.(node.id)
        break
      case 'indentTask':
        void indentTask(node.id).then(refocus)
        break
      case 'outdentTask':
        void outdentTask(node.id).then(refocus)
        break
      case 'copyTaskLink':
        void useAppStore.getState().copyTaskLink(node.id)
        break
      default:
        return
    }
    event.preventDefault()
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

  const selected = selectedIds?.has(node.id) ?? false
  const project = node.projectId
    ? projects.find((item) => item.id === node.projectId)
    : undefined
  const nodeLabels = node.labelIds
    .map((id) => labels.find((label) => label.id === id))
    .filter((label): label is NonNullable<typeof label> => Boolean(label))

  // With a time and a duration the date reads as a range, "15:00–16:30" (plan E43b).
  const end = durationEnd(node.dueDatetime, node.durationAmount, node.durationUnit)
  const dueText = formatDue(node, now, timeFormat)
  const due = dueText && end ? `${dueText}–${formatClock(end, timeFormat)}` : dueText
  const durationBadge = !end && node.durationAmount ? formatDuration(node.durationAmount, node.durationUnit) : ''
  const tone = dueTone(node, now)
  const section = showProject && node.sectionId ? sections.find((item) => item.id === node.sectionId) : undefined
  const descriptionLine = node.description.split('\n').find((line) => line.trim())?.trim() ?? ''
  const hasMeta = Boolean(due) || Boolean(node.deadline) || Boolean(durationBadge) || nodeLabels.length > 0 || (showProject && project) || Boolean(stats)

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
        onKeyDown={onRowKeyDown}
        onFocusCapture={() => onFocusRow?.(node.id)}
      >
        {selectionMode ? (
          <button
            className={clsx(styles.selectBox, selected && styles.selectBoxChecked)}
            onClick={() => onToggleSelect?.(node.id)}
            aria-label={selected ? t('taskRow.deselect') : t('taskRow.select')}
            aria-pressed={selected}
          >
            {selected ? <Check size={11} strokeWidth={3} /> : null}
          </button>
        ) : dragHandleProps ? (
          <button
            className={styles.dragHandle}
            {...dragHandleProps.attributes}
            {...dragHandleProps.listeners}
            data-drag-handle=""
            tabIndex={tabIndex}
            aria-label={t('taskRow.move')}
            title={t('taskRow.move')}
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
              tabIndex={tabIndex}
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
        {/* "* Título" has no checkbox (plan E40c). */}
        {isUncompletable(node.content) ? (
          <span className={styles.collapseSpacer} />
        ) : (
          <button
            tabIndex={tabIndex}
            className={clsx(styles.checkbox, node.isCompleted && styles.checked)}
            // As the original: the priority is the circle's color (plan E63).
            data-priority={node.priority < 4 ? node.priority : undefined}
            style={node.priority < 4 ? ({ '--priority': PRIORITY_COLORS[node.priority] } as React.CSSProperties) : undefined}
            onClick={() => void toggleTask(node.id, !node.isCompleted)}
            aria-label={node.isCompleted ? t('taskPanel.reopen') : t('taskPanel.complete')}
            title={node.isRecurring ? t('taskRow.recurringHint') : undefined}
          >
            <Check className={styles.checkIcon} size={12} strokeWidth={3} />
          </button>
        )}

        <button
          className={styles.content}
          data-row-focus=""
          tabIndex={tabIndex}
          onClick={(event) => {
            // Ctrl+click and Shift+click select several, as in the original (E41b).
            if (onSelectKey && (event.ctrlKey || event.metaKey)) onSelectKey(node.id, 'toggle')
            else if (onSelectKey && event.shiftKey) onSelectKey(node.id, 'range')
            else if (selectionMode) onToggleSelect?.(node.id)
            else openTask(node.id)
          }}
        >
          <RichText text={taskDisplayContent(node.content)} mode="inline" className={styles.contentText} />
          {/* As the original (plan E81): the description's first line under the title. */}
          {descriptionLine ? <span className={styles.description}>{descriptionLine}</span> : null}
          {hasMeta ? (
            <span className={styles.meta}>
              {due ? (
                <span className={clsx(styles.due, styles[tone])}>
                  <CalendarDays size={11} aria-hidden />
                  {due}
                  {node.isRecurring ? <Repeat2 size={11} className={styles.repeatIcon} /> : null}
                </span>
              ) : null}
              {stats ? (
                <span className={styles.subtasks} aria-label={t('board.subtasksDone', { done: stats.done, total: stats.total })}>
                  <ListTree size={12} aria-hidden />
                  {stats.done}/{stats.total}
                </span>
              ) : null}
              {durationBadge ? (
                // A duration without a time: only the badge (plan E43b).
                <span className={clsx(styles.due, styles.deadline)} aria-label={t('dueDatePicker.durationBadge', { value: durationBadge })}>
                  <Clock size={11} aria-hidden />
                  {durationBadge}
                </span>
              ) : null}
              {node.deadline ? (
                // The deadline, as in the original: a target and the day (plan E42f).
                <span
                  className={clsx(styles.due, styles.deadline, deadlineTone(node.deadline, now) === 'overdue' && styles.overdue)}
                  aria-label={t('deadline.badge', { value: deadlineText(node.deadline, now, timeFormat) })}
                >
                  <Target size={11} aria-hidden />
                  {deadlineText(node.deadline, now, timeFormat)}
                </span>
              ) : null}
              {nodeLabels.map((label) => (
                <span key={label.id} className={styles.label}>
                  @{label.name}
                </span>
              ))}
              {showProject && project ? (
                // On the right, "Projeto / Seção #", as the original (plan E81).
                <span className={styles.project}>
                  {section ? `${project.name} / ${section.name}` : project.name}
                  <Hash size={11} aria-hidden style={{ color: colorVar(project.color) }} />
                </span>
              ) : null}
            </span>
          ) : null}
        </button>

        {/* The priority, for screen readers: the circle shows it (E63). */}
        {node.priority < 4 ? (
          <span className={styles.srOnly} role="img" aria-label={t('taskMenu.priorityItem', { priority: node.priority })} />
        ) : null}

        {/* On hover, as the original (plan E63): edit, date, comment, "···". */}
        <div className={styles.hoverActions}>
          <button
            type="button"
            tabIndex={-1}
            className={styles.hoverAction}
            onClick={() => openTask(node.id, { focus: 'title' })}
            aria-label={t('taskRow.edit')}
            title={t('taskRow.edit')}
          >
            <Pencil size={15} aria-hidden />
          </button>
          <button
            type="button"
            tabIndex={-1}
            className={styles.hoverAction}
            onClick={() => openAction('schedule')}
            aria-label={t('taskRow.schedule')}
            title={t('taskRow.schedule')}
          >
            <CalendarDays size={15} aria-hidden />
          </button>
          <button
            type="button"
            tabIndex={-1}
            className={styles.hoverAction}
            onClick={() => openTask(node.id, { focus: 'comment' })}
            aria-label={t('taskRow.comment')}
            title={t('taskRow.comment')}
          >
            <MessageSquare size={15} aria-hidden />
          </button>
        </div>

        <div className={styles.moreWrap}>
          <button
            ref={moreRef}
            tabIndex={tabIndex}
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
              key={menuStart.key}
              startWith={menuStart.action}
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
