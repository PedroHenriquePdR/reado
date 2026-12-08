import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { Check, ChevronDown, ChevronLeft, ChevronRight, Flag, GripVertical, ListTree, Plus, Tag } from 'lucide-react'
import {
  closestCorners,
  DndContext,
  pointerWithin,
  type CollisionDetection,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type KeyboardSensorOptions
} from '@dnd-kit/core'
import {
  horizontalListSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from '@dnd-kit/sortable'
import type { Label, Project, Task } from '@shared/types'
import { isUncompletable, taskDisplayContent } from '@shared/postpone'
import { PRIORITY_COLORS } from '../lib/colors'
import { dndAccessibility } from '../lib/dndAccessibility'
import { dueTone, formatDue } from '../lib/format'
import { orderBetween } from '../lib/taskTree'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { InlineNameForm } from './InlineNameForm'
import { RichText } from './RichText'
import { TaskComposer } from './TaskComposer'
import { TaskMenuArea } from './TaskMenuArea'
import styles from './BoardView.module.css'

interface BoardViewProps {
  project: Project
  now: Date
  timeFormat: '12' | '24'
}

interface BoardColumn {
  id: string
  title: string
  sectionId: string | null
  tasks: Task[]
}

/** Cards a column renders before "Mostrar mais" (plan E34b: 2,000 cards stay fast). */
const CARD_PAGE = 50
const COLLAPSED_KEY = 'reado.collapsedColumns'

function readCollapsed(): Record<string, string[]> {
  try {
    const value = JSON.parse(globalThis.localStorage?.getItem(COLLAPSED_KEY) ?? '{}') as unknown
    return value && typeof value === 'object' ? (value as Record<string, string[]>) : {}
  } catch {
    return {}
  }
}

/**
 * What is under the pointer wins, a card before its column: a card dropped
 * on the free part of a column (its "Adicionar tarefa", say) goes to the end
 * (E34a). The keyboard has no pointer: the nearest corner decides.
 */
const boardCollision: CollisionDetection = (args) => {
  const under = pointerWithin(args)
  if (under.length > 0) {
    return [...under].sort((a, b) => Number(String(a.id).startsWith('column')) - Number(String(b.id).startsWith('column')))
  }
  return closestCorners(args)
}

/** Shift+Space picks a card or a column up, as in the original (plan E34b, E41f). */
export class ShiftSpaceKeyboardSensor extends KeyboardSensor {
  static activators = [
    {
      eventName: 'onKeyDown' as const,
      handler: (event: React.KeyboardEvent, { onActivation }: KeyboardSensorOptions): boolean => {
        if (!(event.shiftKey && event.code === 'Space')) return false
        event.preventDefault()
        onActivation?.({ event: event.nativeEvent })
        return true
      }
    }
  ]
}

/** Moves the focus between cards: ↑/↓ in the column, ←/→ to the neighbour column (plan E34b). */
function moveCardFocus(event: React.KeyboardEvent<HTMLElement>): void {
  if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return
  const card = event.currentTarget
  const column = card.closest<HTMLElement>('[data-board-column]')
  const board = card.closest<HTMLElement>('[data-board]')
  if (!column || !board) return
  const cardsIn = (element: HTMLElement): HTMLElement[] => [...element.querySelectorAll<HTMLElement>('[data-board-card]')]
  const mine = cardsIn(column)
  const index = mine.indexOf(card)
  let target: HTMLElement | undefined
  if (event.key === 'ArrowUp') target = mine[index - 1]
  else if (event.key === 'ArrowDown') target = mine[index + 1]
  else {
    const columns = [...board.querySelectorAll<HTMLElement>('[data-board-column]')].filter((item) => cardsIn(item).length > 0)
    const next = columns[columns.indexOf(column) + (event.key === 'ArrowRight' ? 1 : -1)]
    if (next) {
      const cards = cardsIn(next)
      target = cards[Math.min(index, cards.length - 1)]
    }
  }
  if (!target) return
  event.preventDefault()
  target.focus()
  target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

export function BoardView({ project, now, timeFormat }: BoardViewProps): React.JSX.Element {
  const t = useT()
  const tasks = useAppStore((state) => state.tasks)
  const sections = useAppStore((state) => state.sections)
  const labels = useAppStore((state) => state.labels)
  const moveTasks = useAppStore((state) => state.moveTasks)
  const reorderSections = useAppStore((state) => state.reorderSections)
  const [addingIn, setAddingIn] = useState<string | null>(null)
  const [collapsedMap, setCollapsedMap] = useState(readCollapsed)
  const collapsed = new Set(collapsedMap[project.id] ?? [])
  const dndA11y = useMemo(() => dndAccessibility(t), [t])
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(ShiftSpaceKeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const toggleColumn = (id: string): void => {
    const next = new Set(collapsed)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    const map = { ...collapsedMap, [project.id]: [...next] }
    setCollapsedMap(map)
    try {
      globalThis.localStorage?.setItem(COLLAPSED_KEY, JSON.stringify(map))
    } catch {
      // Not critical: the columns open again next time.
    }
  }

  const projectSections = useMemo(
    () => sections.filter((section) => section.projectId === project.id).sort((a, b) => a.sectionOrder - b.sectionOrder),
    [sections, project.id]
  )

  const columns = useMemo<BoardColumn[]>(() => {
    const projectTasks = tasks
      .filter((task) => task.projectId === project.id && !task.isCompleted && !task.parentId)
      .sort((a, b) => a.childOrder - b.childOrder)
    if (projectSections.length === 0) {
      return [{ id: 'all', title: t('board.tasks'), sectionId: null, tasks: projectTasks }]
    }
    // "Sem seção" always first, as in the original (plan E34b).
    return [
      { id: 'unsectioned', title: t('board.unsectioned'), sectionId: null, tasks: projectTasks.filter((task) => !task.sectionId) },
      ...projectSections.map((section) => ({
        id: section.id,
        title: section.name,
        sectionId: section.id,
        tasks: projectTasks.filter((task) => task.sectionId === section.id)
      }))
    ]
  }, [tasks, project.id, projectSections, t])

  // Open subtasks per parent and labels by id, once per change (E34a).
  const subtaskCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const task of tasks) {
      if (task.parentId && !task.isCompleted) counts.set(task.parentId, (counts.get(task.parentId) ?? 0) + 1)
    }
    return counts
  }, [tasks])
  // Direct subtasks per parent, done ones included, for the card's "0/2" (plan E76).
  const childrenByParent = useMemo(() => {
    const children = new Map<string, Task[]>()
    for (const task of tasks) {
      if (!task.parentId) continue
      const list = children.get(task.parentId) ?? []
      list.push(task)
      children.set(task.parentId, list)
    }
    for (const list of children.values()) list.sort((a, b) => a.childOrder - b.childOrder)
    return children
  }, [tasks])
  const createSection = useAppStore((state) => state.createSection)
  const [addingSection, setAddingSection] = useState(false)
  const labelsById = useMemo(() => new Map(labels.map((label) => [label.id, label])), [labels])
  const labelsFor = (task: Task): Label[] =>
    task.labelIds.map((id) => labelsById.get(id)).filter((label): label is Label => Boolean(label))

  const handleDragEnd = async (event: DragEndEvent): Promise<void> => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const activeId = String(active.id)
    const overId = String(over.id)

    // A column moved: the sections' new order (plan E34b).
    if (activeId.startsWith('column:')) {
      const ids = projectSections.map((section) => section.id)
      const from = ids.indexOf(activeId.slice('column:'.length))
      const overColumn = overId.startsWith('column:') || overId.startsWith('column-drop:')
        ? overId.slice(overId.indexOf(':') + 1)
        : columns.find((column) => column.tasks.some((task) => task.id === overId))?.sectionId
      const to = overColumn ? ids.indexOf(overColumn) : -1
      if (from < 0 || to < 0 || from === to) return
      const next = [...ids]
      next.splice(to, 0, ...next.splice(from, 1))
      await reorderSections({ items: next.map((id, index) => ({ id, sectionOrder: index + 1 })) })
      return
    }

    // A card: dropped on a card (that place) or on a column (its end).
    const columnOf = (id: string): string | null =>
      id.startsWith('column:') ? id.slice('column:'.length) : id.startsWith('column-drop:') ? id.slice('column-drop:'.length) : null
    const overColumnId = columnOf(overId)
    const targetColumn = overColumnId
      ? columns.find((column) => column.id === overColumnId)
      : columns.find((column) => column.tasks.some((task) => task.id === overId))
    if (!targetColumn) return
    const siblings = targetColumn.tasks.filter((task) => task.id !== activeId)
    let childOrder: number | undefined
    if (!overColumnId) {
      const index = siblings.findIndex((task) => task.id === overId)
      const fromColumn = columns.find((column) => column.tasks.some((task) => task.id === activeId))
      const movingDown =
        fromColumn?.id === targetColumn.id &&
        fromColumn.tasks.findIndex((task) => task.id === activeId) < fromColumn.tasks.findIndex((task) => task.id === overId)
      const before = movingDown ? siblings[index] : siblings[index - 1]
      const after = movingDown ? siblings[index + 1] : siblings[index]
      childOrder = orderBetween(before?.childOrder ?? null, after?.childOrder ?? null)
    }
    // The end of the column, subtasks included, in one undo step (E34a).
    await moveTasks({
      ids: [activeId],
      projectId: project.id,
      sectionId: targetColumn.sectionId,
      parentId: null,
      ...(childOrder !== undefined ? { childOrder } : {})
    })
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={boardCollision}
      accessibility={dndA11y}
      onDragEnd={(event) => void handleDragEnd(event)}
    >
      <SortableContext items={columns.filter((column) => column.sectionId).map((column) => `column:${column.id}`)} strategy={horizontalListSortingStrategy}>
        <div className={styles.board} data-board="" data-print-note={t('print.boardNote')}>
          {columns.map((column) => (
            <BoardColumnView
              key={column.id}
              column={column}
              collapsed={collapsed.has(column.id)}
              onToggle={() => toggleColumn(column.id)}
              adding={addingIn === column.id}
              onAdd={(open) => setAddingIn(open ? column.id : null)}
              project={project}
            >
              {(visible) =>
                visible.map((task) => (
                  <BoardCard
                    key={task.id}
                    task={task}
                    now={now}
                    timeFormat={timeFormat}
                    subtaskCount={subtaskCounts.get(task.id) ?? 0}
                    subtasks={childrenByParent.get(task.id)}
                    labels={labelsFor(task)}
                  />
                ))
              }
            </BoardColumnView>
          ))}
          {/* As the original: a last column to add a section (plan E76). */}
          <div className={styles.addSectionColumn}>
            {addingSection ? (
              <InlineNameForm
                placeholder={t('board.sectionName')}
                submitLabel={t('board.addSection')}
                onSubmit={async (name) => {
                  const section = await createSection({ projectId: project.id, name })
                  if (section) setAddingSection(false)
                  return Boolean(section)
                }}
                onCancel={() => setAddingSection(false)}
              />
            ) : (
              <button type="button" className={styles.addSectionButton} onClick={() => setAddingSection(true)}>
                <Plus size={16} aria-hidden />
                {t('board.addSection')}
              </button>
            )}
          </div>
        </div>
      </SortableContext>
    </DndContext>
  )
}

function BoardColumnView({
  column,
  collapsed,
  onToggle,
  adding,
  onAdd,
  project,
  children
}: {
  column: BoardColumn
  collapsed: boolean
  onToggle: () => void
  adding: boolean
  onAdd: (open: boolean) => void
  project: Project
  children: (visible: Task[]) => React.ReactNode
}): React.JSX.Element {
  const t = useT()
  const [limit, setLimit] = useState(CARD_PAGE)
  // `label`: what the screen reader announces while dragging.
  const sortable = useSortable({ id: `column:${column.id}`, disabled: !column.sectionId, data: { label: column.title } })
  const { setNodeRef: setDropRef, isOver } = useDroppable({ id: `column-drop:${column.id}`, data: { label: column.title } })
  const visible = column.tasks.slice(0, limit)
  return (
    <section
      ref={(node) => {
        sortable.setNodeRef(node)
        setDropRef(node)
      }}
      aria-label={column.title}
      data-board-column=""
      className={clsx(styles.column, isOver && styles.columnDragOver, collapsed && styles.columnCollapsed)}
      style={sortable.transform ? { transform: `translate3d(${sortable.transform.x}px, 0, 0)`, transition: sortable.transition } : undefined}
    >
      <div className={styles.columnHeader}>
        {column.sectionId ? (
          <span
            className={styles.columnHandle}
            {...sortable.attributes}
            {...sortable.listeners}
            aria-label={t('board.moveColumn', { name: column.title })}
            title={t('board.moveColumn', { name: column.title })}
          >
            <GripVertical size={13} />
          </span>
        ) : null}
        <span className={styles.columnTitle}>{column.title}</span>
        <span className={styles.columnCount}>{column.tasks.length}</span>
        <button
          type="button"
          className={styles.columnToggle}
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-label={t(collapsed ? 'board.expandColumn' : 'board.collapseColumn', { name: column.title })}
          title={t(collapsed ? 'board.expandColumn' : 'board.collapseColumn', { name: column.title })}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>

      {collapsed ? null : (
        <>
          <SortableContext items={visible.map((task) => task.id)} strategy={verticalListSortingStrategy}>
            <div className={styles.cards}>{children(visible)}</div>
          </SortableContext>
          {column.tasks.length > limit ? (
            <button type="button" className={styles.addCard} onClick={() => setLimit((value) => value + CARD_PAGE)}>
              {t('board.showMore', { count: column.tasks.length - limit })}
            </button>
          ) : null}
          {adding ? (
            <TaskComposer
              autoFocus
              defaults={{ projectId: project.id, sectionId: column.sectionId }}
              placeholder={t('board.addPlaceholder')}
              keepOpen={false}
              onCancel={() => onAdd(false)}
            />
          ) : (
            <button className={styles.addCard} onClick={() => onAdd(true)}>
              <Plus size={14} />
              {t('board.add')}
            </button>
          )}
        </>
      )}
    </section>
  )
}

export function BoardCard({
  task,
  now,
  timeFormat,
  subtaskCount,
  subtasks,
  labels
}: {
  task: Task
  now: Date
  timeFormat: '12' | '24'
  subtaskCount: number
  /** Direct subtasks, done ones included: the card shows "done/total" and lists the open ones (plan E76). */
  subtasks?: Task[]
  labels: Label[]
}): React.JSX.Element {
  const t = useT()
  const [subtasksOpen, setSubtasksOpen] = useState(true)
  const openSubtasks = subtasks?.filter((child) => !child.isCompleted) ?? []
  const doneSubtasks = (subtasks?.length ?? 0) - openSubtasks.length
  const descriptionLine = task.description.split('\n').find((line) => line.trim())?.trim() ?? ''
  const openTask = useAppStore((state) => state.openTask)
  const toggleTask = useAppStore((state) => state.toggleTask)
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { label: taskDisplayContent(task.content) }
  })
  const due = formatDue(task, now, timeFormat)
  const tone = dueTone(task, now)
  return (
    <TaskMenuArea task={task}>
      <article
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        role="article"
        tabIndex={0}
        data-board-card=""
        aria-label={taskDisplayContent(task.content)}
        className={clsx(styles.card, isDragging && styles.cardDragging)}
        style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, transition } : undefined}
        onKeyDown={(event) => {
          listeners?.onKeyDown?.(event)
          if (event.defaultPrevented) return
          if (event.key === 'Enter') {
            event.preventDefault()
            openTask(task.id)
            return
          }
          moveCardFocus(event)
        }}
      >
        <div className={styles.cardTop}>
          {isUncompletable(task.content) ? null : (
            <button
              className={styles.checkbox}
              onClick={() => void toggleTask(task.id, !task.isCompleted)}
              aria-label={t('board.complete')}
            >
              <Check size={11} strokeWidth={3} />
            </button>
          )}
          <button className={styles.cardContent} tabIndex={-1} onClick={() => openTask(task.id)}>
            <RichText text={taskDisplayContent(task.content)} mode="inline" />
          </button>
          {task.priority < 4 ? (
            <span
              className={styles.priority}
              style={{ color: PRIORITY_COLORS[task.priority] }}
              role="img"
              aria-label={t('board.priority', { priority: task.priority })}
              title={t('board.priority', { priority: task.priority })}
            >
              <Flag size={12} fill="currentColor" />
            </span>
          ) : null}
        </div>
        {descriptionLine ? <p className={styles.cardDescription}>{descriptionLine}</p> : null}
        <div className={styles.cardMeta}>
          {due ? <span className={clsx(styles.due, styles[tone])}>{due}</span> : null}
          {labels.length > 0 ? (
            <span className={styles.labels}>
              <Tag size={11} />
              {labels.map((label) => label.name).join(', ')}
            </span>
          ) : null}
          {subtasks && subtasks.length > 0 ? (
            <button
              type="button"
              className={styles.subtasksToggle}
              aria-expanded={subtasksOpen}
              aria-label={t('board.subtasksDone', { done: doneSubtasks, total: subtasks.length })}
              onClick={() => setSubtasksOpen((open) => !open)}
            >
              <ListTree size={11} aria-hidden />
              {doneSubtasks}/{subtasks.length}
              {subtasksOpen ? <ChevronDown size={11} aria-hidden /> : <ChevronRight size={11} aria-hidden />}
            </button>
          ) : !subtasks && subtaskCount > 0 ? (
            <span className={styles.subtasks} title={t('board.subtasks', { count: subtaskCount })}>
              <ListTree size={11} />
              {subtaskCount}
            </span>
          ) : null}
        </div>
        {subtasksOpen && openSubtasks.length > 0 ? (
          <ul className={styles.subtaskList} aria-label={t('board.subtaskList')}>
            {openSubtasks.map((child) => (
              <li key={child.id} className={styles.subtaskRow}>
                <button
                  className={styles.checkbox}
                  onClick={() => void toggleTask(child.id, true)}
                  aria-label={t('board.completeNamed', { name: taskDisplayContent(child.content) })}
                >
                  <Check size={11} strokeWidth={3} />
                </button>
                <button className={styles.cardContent} tabIndex={-1} onClick={() => openTask(child.id)}>
                  <RichText text={taskDisplayContent(child.content)} mode="inline" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </article>
    </TaskMenuArea>
  )
}
