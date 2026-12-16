import { useContext, useLayoutEffect, useMemo, useRef, useState } from 'react'
import clsx from 'clsx'
import { Check, ChevronDown, ChevronLeft, ChevronRight, Flag, GripVertical, ListTree, MoreHorizontal, Plus, Tag } from 'lucide-react'
import {
  closestCorners,
  DndContext,
  DragOverlay,
  pointerWithin,
  type CollisionDetection,
  KeyboardSensor,
  PointerSensor,
  useDndContext,
  useSensor,
  useSensors,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
  type KeyboardSensorOptions,
  type KeyboardSensorProps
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
import { useGroupTargets } from '../lib/groupBoardDrag'
import { dueTone, formatDue } from '../lib/format'
import { orderAfterDrop } from '../lib/reorder'
import { orderBetween, orderNextTo } from '../lib/taskTree'
import { useLayer } from '../lib/layers'
import { BoardRelease, useBoardDragFocus } from '../lib/useBoardDragFocus'
import { subtaskStats } from '../lib/subtaskStats'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { InlineNameForm } from './InlineNameForm'
import { RichText } from './RichText'
import { TaskComposer, useComposerGuard } from './TaskComposer'
import type { EditorGuard } from './QuickAddDialog'
import { taskTarget } from '../lib/taskKeys'
import { TaskSelection, useTaskSelection } from './TaskSelection'
import { useTaskMenu } from './TaskMenuArea'
import areaStyles from './TaskMenuArea.module.css'
import { hint } from './CommandHint'
import styles from './BoardView.module.css'

interface BoardViewProps {
  project: Project
  filteredIds?: ReadonlySet<string>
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
export const CARD_PAGE = 50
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
 * (E34a). For moving whole sections by keyboard, use the closest column.
 */
const boardCollision: CollisionDetection = (args) => {
  if (args.pointerCoordinates) {
    const { x, y } = args.pointerCoordinates
    const hit = document.elementFromPoint(x, y)
    const board = hit?.closest<HTMLElement>('[data-board]')
    if (!board) return []
    const bounds = board.getBoundingClientRect()
    if (y >= bounds.top + board.clientHeight || x >= bounds.left + board.clientWidth) return []
    // Use the original lanes even when the dragged column follows the
    // pointer. Below a short column its free space is still a valid target.
    const column = args.droppableContainers.find(({ id, node }) => {
      if (!String(id).startsWith('column:') || !board.contains(node.current)) return false
      const rect = args.droppableRects.get(id)
      return rect && x >= rect.left && x < rect.right && y >= rect.top
    })
    if (!column) return []
    // A partially scrolled card may have coordinates under the header or
    // the footer. Only the visible part of the card list accepts positions.
    const list = hit?.closest<HTMLElement>('[data-board-cards]')
    if (list && list.scrollHeight > list.clientHeight &&
        x >= list.getBoundingClientRect().left + list.clientLeft + list.clientWidth) return []
    if (!String(args.active.id).startsWith('column:') && list) {
      const card = pointerWithin(args).find(match =>
        !String(match.id).startsWith('column:') &&
        column.node.current?.contains(match.data?.droppableContainer.node.current))
      if (card) return [card]
    }
    return [{ id: column.id }]
  }
  if (String(args.active.id).startsWith('column:')) {
    const droppableContainers = args.droppableContainers.filter(({ id }) => String(id).startsWith('column:'))
    return closestCorners({ ...args, droppableContainers })
  }
  return closestCorners(args)
}

// The first card starts 11 px to the right of its column. It must not consume
// ArrowRight when the user picked up the whole section (E103).
const boardKeyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
  const { context } = args
  const droppableRects = new Map([...context.droppableRects].filter(([id]) => String(id).startsWith('column:')))
  return sortableKeyboardCoordinates(event, { ...args, context: { ...context, droppableRects } })
}

/** Shift+Space picks a card or a column up, as in the original (plan E34b, E41f). */
export class ShiftSpaceKeyboardSensor extends KeyboardSensor {
  constructor(props: KeyboardSensorProps) {
    const { context } = props
    // The sensor's ancestor list can still belong to the previous column.
    // The coordinate getter scrolls the actual destination list. Keep the
    // board in the sensor for horizontal movement and leave sections alone.
    super(String(props.active).startsWith('column:') ? props : {
      ...props,
      context: {
        get current() {
          const state = context.current
          return {
            ...state,
            scrollableAncestors: state.scrollableAncestors.filter(el => !el.matches('[data-board-cards]'))
          }
        }
      }
    })
  }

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

// Scheduling can move a card to another day or take it out of the
// current view. Preserve the user's control, even on a later page.
function useBoardActionFocus(columns: { tasks: (Task & { children?: Task[] })[] }[], tasks: Task[]) {
  const last = useRef<{
    control: HTMLElement
    board: HTMLElement
    column: HTMLElement
    index: number
    row: number
    id: string
  } | null>(null)
  const forget = () => { last.current = null }
  useLayoutEffect(() => {
    const remember = (event: FocusEvent) => {
      forget()
      const control = event.target
      if (!(control instanceof HTMLElement) ||
          !control.matches('[data-board-date], [data-board-more], [data-task-focus]')) return
      const board = control.closest<HTMLElement>('[data-board]')
      const column = control.closest<HTMLElement>('[data-board-column]')
      const card = control.closest<HTMLElement>('[data-board-card]')
      const id = control.dataset.taskFocus ?? card?.dataset.taskFocus
      if (!board || !column || !card || !id) return
      last.current = {
        control, board, column, id,
        index: Array.from(board.querySelectorAll('[data-board-card]')).indexOf(card),
        row: Array.from(column.querySelectorAll('[data-board-card]')).indexOf(card)
      }
    }
    document.addEventListener('focusin', remember, true)
    return () => document.removeEventListener('focusin', remember, true)
  }, [])
  const focusTarget = (id: string) => {
    const card = taskTarget(id)
    const origin = last.current
    if (!card || origin?.id !== id || origin.control.isConnected) return card
    if (origin.control.hasAttribute('data-board-date')) return card.querySelector<HTMLElement>('[data-board-date]') ?? card
    if (origin.control.hasAttribute('data-board-more')) return card.querySelector<HTMLElement>('[data-board-more]') ?? card
    return card
  }
  useLayoutEffect(() => {
    const origin = last.current
    if (!origin || origin.control.isConnected) return
    const state = useAppStore.getState()
    if (document.activeElement !== document.body || !origin.board.isConnected || origin.board.closest('[inert]') ||
        state.revealTaskId) return forget()
    // On the same day a subtask becomes a button inside its parent's
    // card. On a different day it becomes a card in its own right.
    if (columns.some(group => group.tasks.some(task =>
      task.id === origin.id || task.children?.some(child => child.id === origin.id)))) {
      state.focusTaskRow(origin.id)
      return
    }
    forget()
    const local = origin.column.querySelectorAll<HTMLElement>('[data-board-card]')
    const visible = origin.board.querySelectorAll<HTMLElement>('[data-board-card]')
    const target = (origin.column.isConnected ? local[Math.min(local.length - 1, origin.row)] : null) ??
      visible[Math.min(visible.length - 1, origin.index)] ?? origin.board.closest<HTMLElement>('[data-region="view"]')
    target?.focus()
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [columns, tasks])
  return { focusTarget, forget }
}

/** Reveal a root or a direct child on the board. Deeper rows belong to the
 * parent's detail. Avoid opening a hidden task from a different view. */
export function useBoardReveal(columns: { tasks: Task[] }[], tasks: Task[]) {
  const action = useBoardActionFocus(columns, tasks)
  const revealId = useAppStore((state) => state.revealTaskId)
  const target = revealId ? tasks.find((task) => task.id === revealId && !task.isCompleted) : null
  const isRoot = (id: string): boolean => columns.some((column) => column.tasks.some((row) => row.id === id))
  const rootId = target ? [target.id, target.parentId].find((id) => id && isRoot(id)) : undefined
  useLayoutEffect(() => {
    if (!revealId || rootId) return
    const state = useAppStore.getState()
    state.clearReveal()
    if (!target?.parentId) return
    const visited = new Set<string>()
    let id: string | null = target.parentId
    while (id && !visited.has(id)) {
      if (isRoot(id)) {
        state.openTask(target.parentId, { focus: { subtask: target.id } })
        break
      }
      visited.add(id)
      id = tasks.find((task) => task.id === id)?.parentId ?? null
    }
  }, [revealId, rootId, target, columns, tasks])
  return { rootId: rootId ?? undefined, revealId, action }
}

export function BoardView({ project, now, timeFormat, filteredIds }: BoardViewProps): React.JSX.Element {
  const t = useT()
  const tasks = useAppStore((state) => state.tasks)
  const openQuickAdd = useAppStore((state) => state.openQuickAdd)
  const sections = useAppStore((state) => state.sections)
  const labels = useAppStore((state) => state.labels)
  const moveTasks = useAppStore((state) => state.moveTasks)
  const reorderSections = useAppStore((state) => state.reorderSections)
  const [guardRef, leaveComposer] = useComposerGuard()
  const [addingIn, setAddingIn] = useState<string | null>(null)
  const [collapsedMap, setCollapsedMap] = useState(readCollapsed)
  const collapsed = new Set(collapsedMap[project.id] ?? [])
  const dragFocus = useBoardDragFocus()
  const { release, accessibility: dndA11y } = dragFocus
  const { keyboard, target } = useGroupTargets(release)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(ShiftSpaceKeyboardSensor, {
      // Leave the cards in place as soon as the user releases or cancels.
      scrollBehavior: 'auto',
      coordinateGetter: (event, args) => String(args.active).startsWith('column:')
        ? boardKeyboardCoordinates(event, args)
        : keyboard(event, args)
    })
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
      .filter((task) => task.projectId === project.id && !task.isCompleted &&
        (!filteredIds || filteredIds.has(task.id)) &&
        (!task.parentId || (filteredIds && !filteredIds.has(task.parentId))))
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
  }, [tasks, project.id, projectSections, t, filteredIds])

  const { rootId, revealId, action } = useBoardReveal(columns, tasks)

  // Direct subtasks per parent, done ones included, for the card's "0/2" (plan E76).
  const childrenByParent = useMemo(() => {
    const children = new Map<string, Task[]>()
    for (const task of tasks) {
      if (!task.parentId || (filteredIds && !filteredIds.has(task.id))) continue
      const list = children.get(task.parentId) ?? []
      list.push(task)
      children.set(task.parentId, list)
    }
    for (const list of children.values()) list.sort((a, b) => a.childOrder - b.childOrder)
    return children
  }, [tasks, filteredIds])
  const createSection = useAppStore((state) => state.createSection)
  const [addingSection, setAddingSection] = useState(false)
  const labelsById = useMemo(() => new Map(labels.map((label) => [label.id, label])), [labels])
  const labelsFor = (task: Task): Label[] =>
    task.labelIds.map((id) => labelsById.get(id)).filter((label): label is Label => Boolean(label))

  const handleDragEnd = async (event: DragEndEvent): Promise<boolean | void> => {
    const { active } = event
    const overId = event.activatorEvent.type === 'keydown' ? target.current ?? event.over?.id : release.current?.id
    target.current = null
    if (typeof overId !== 'string' || active.id === overId) return
    const activeId = String(active.id)

    // A column moved: the sections' new order (plan E34b).
    if (activeId.startsWith('column:')) {
      const ids = projectSections.map((section) => section.id)
      const overColumn = overId.startsWith('column:') || overId.startsWith('column-drop:')
        ? overId.slice(overId.indexOf(':') + 1)
        : columns.find((column) => column.tasks.some((task) => task.id === overId))?.sectionId
      if (!overColumn) return
      const next = orderAfterDrop(ids, activeId.slice('column:'.length), overColumn)
      if (!next) return
      await reorderSections({ items: next.map((id, index) => ({ id, sectionOrder: index + 1 })) })
      return
    }

    // Do not reorder among hidden siblings or reparent a filtered child.
    if (filteredIds || !columns.some(column => column.tasks.some(task => task.id === activeId))) return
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
    // A free spot in the same column sends a card to the end too. Without
    // an explicit order, moving to its current section would be a no-op.
    if (overColumnId && targetColumn.tasks.some(task => task.id === activeId)) {
      if (targetColumn.tasks.at(-1)?.id === activeId) return
      childOrder = orderBetween(siblings.at(-1)?.childOrder ?? null, null)
    }
    const move = () => moveTasks({
      ids: [activeId],
      projectId: project.id,
      sectionId: targetColumn.sectionId,
      parentId: null,
      ...(childOrder !== undefined ? { childOrder } : {})
    })

    return move()
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={(args) => target.current && !args.pointerCoordinates
        ? [{ id: target.current }]
        : boardCollision(args)}
      accessibility={dndA11y}
      onDragStart={event => {
        const { active, activatorEvent } = event
        action.forget()
        dragFocus.start(event)
        // A folded column is only 44 px wide. Corner distance can skip
        // over it. Use the same one-step keyboard targets as grouped boards.
        target.current = activatorEvent.type === 'keydown' && !String(active.id).startsWith('column:')
          ? String(active.id) : null
      }}
      onDragCancel={() => {
        dragFocus.cancel()
        target.current = null
      }}
      onDragEnd={(event) => void dragFocus.drop(() => handleDragEnd(event))}
    >
      <SortableContext items={columns.filter((column) => column.sectionId).map((column) => `column:${column.id}`)} strategy={horizontalListSortingStrategy}>
        <div className={styles.board} data-board="" data-print-note={t('print.boardNote')}>
          {columns.map((column, index) => (
            <BoardColumnView
              index={index}
              key={`${project.id}:${column.id}`}
              guardRef={guardRef}
              showId={rootId}
              column={column}
              collapsed={collapsed.has(column.id)}
              onToggle={() => {
                if (addingIn === column.id) leaveComposer(() => toggleColumn(column.id))
                else toggleColumn(column.id)
              }}
              adding={addingIn === column.id}
              onAdd={(open) => {
                if (open) leaveComposer(() => setAddingIn(column.id))
                else setAddingIn(null)
              }}
              project={project}
            >
              {(visible) =>
                visible.map((task) => (
                  <BoardCard
                    key={task.id}
                    task={task}
                    focusId={task.id === rootId ? revealId : null}
                    focusTarget={action.focusTarget}
                    canDrag={!filteredIds}
                    onAddAt={filteredIds ? undefined : (position) => openQuickAdd({
                      projectId: project.id,
                      sectionId: task.sectionId,
                      childOrder: orderNextTo(tasks, task, position)
                    })}
                    now={now}
                    timeFormat={timeFormat}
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
      <BoardRelease target={release} collision={boardCollision} />
      <BoardCardOverlay />
    </DndContext>
  )
}

function BoardColumnView({
  index,
  showId,
  guardRef,
  column,
  collapsed,
  onToggle,
  adding,
  onAdd,
  project,
  children
}: {
  index: number
  showId?: string
  guardRef: EditorGuard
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
  const visible = column.tasks.slice(0, limit)
  // `label`: what the screen reader announces while dragging.
  const sortable = useSortable({
    id: `column:${column.id}`,
    disabled: { draggable: !column.sectionId, droppable: false },
    data: {
      label: column.title,
      column: { index, id: `column:${column.id}`, cards: collapsed ? [] : visible.map(task => task.id) }
    }
  })
  useLayoutEffect(() => {
    if (!showId) return
    const index = column.tasks.findIndex((item) => item.id === showId)
    if (index < 0) return
    if (collapsed) onToggle()
    if (index >= limit) setLimit((Math.floor(index / CARD_PAGE) + 1) * CARD_PAGE)
  }, [showId, column, collapsed, limit, onToggle])
  const isOver = sortable.isOver || visible.some((task) => task.id === sortable.over?.id)
  return (
    <section
      ref={sortable.setNodeRef}
      aria-label={column.title}
      data-board-column=""
      className={clsx(styles.column, isOver && styles.columnDragOver, collapsed && styles.columnCollapsed)}
      style={sortable.transform ? { transform: `translate3d(${sortable.transform.x}px, 0, 0)`, transition: sortable.transition } : undefined}
    >
      <div className={styles.columnHeader}>
        {column.sectionId ? (
          <span
            ref={sortable.setActivatorNodeRef}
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
            <div className={styles.cards} data-board-cards="">{children(visible)}</div>
          </SortableContext>
          {column.tasks.length > limit ? (
            <button type="button" className={styles.addCard} onClick={() => setLimit((value) => value + CARD_PAGE)}>
              {t('board.showMore', { count: column.tasks.length - limit })}
            </button>
          ) : null}
          {adding ? (
            <TaskComposer
              guardRef={guardRef}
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

interface BoardCardProps {
  task: Task
  now: Date
  timeFormat: '12' | '24'
  /** Direct subtasks, done ones included: the card shows "done/total" and lists the open ones (plan E76). */
  subtasks?: Task[]
  labels: Label[]
}

interface BoardCardViewProps extends BoardCardProps {
  subtasksOpen: boolean
  onToggleSubtasks?: () => void
  onSchedule?: (anchor: HTMLElement) => void
  onMenu?: (anchor: HTMLElement) => void
  menuOpen?: boolean
}

export function BoardCard({ onAddAt, focusId, focusTarget, canDrag = true, ...props }: BoardCardProps & {
  canDrag?: boolean
  focusId?: string | null
  focusTarget: (id: string) => HTMLElement | null
  onAddAt?: (position: 'above' | 'below') => void
}): React.JSX.Element {
  const { task } = props
  const selection = useContext(TaskSelection)
  const [subtasksOpen, setSubtasksOpen] = useState(true)
  const openTask = useAppStore((state) => state.openTask)
  useLayoutEffect(() => {
    if (!focusId) return
    if (focusId !== task.id && !subtasksOpen) return setSubtasksOpen(true)
    const item = focusTarget(focusId)
    item?.focus()
    item?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    useAppStore.getState().clearReveal()
  }, [focusId, task.id, subtasksOpen])
  const card = { ...props, subtasksOpen }
  const toggleSubtasks = () => setSubtasksOpen(open => !open)
  const { areaProps, menu, openAction, menuOpen, toggleMenu } = useTaskMenu(task, onAddAt, { toggleSubtasks })
  const { open } = useTaskSelection(task.id)
  const pressedControl = useRef(false)
  const draggable = canDrag && !selection?.active
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: !draggable,
    data: { label: taskDisplayContent(task.content), card }
  })
  return (
    <div className={areaStyles.area} {...areaProps}>
      <article
        ref={setNodeRef}
        {...(draggable ? attributes : {})}
        onPointerDown={event => {
          const control = (event.target as Element).closest('button, a, li')
          pressedControl.current = Boolean(control && !control.hasAttribute('data-card-title'))
          if (draggable && !pressedControl.current) listeners?.onPointerDown?.(event)
        }}
        onClick={event => {
          if (isDragging || pressedControl.current || (event.target as Element).closest('button, a, li')) return
          event.currentTarget.focus()
          open(event)
        }}
        role="article"
        tabIndex={0}
        data-board-card=""
        data-selected={selection?.ids.has(task.id)}
        data-task-focus={task.id}
        aria-label={taskDisplayContent(task.content)}
        className={clsx(styles.card, isDragging && styles.cardDragging)}
        style={!isDragging && transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, transition } : undefined}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return
          if (draggable) listeners?.onKeyDown?.(event)
          // During a drag the document sensor owns Enter and the arrows.
          if (isDragging) {
            if (!['Enter', 'Escape', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
              event.preventDefault()
            }
            return
          }
          if (event.defaultPrevented) return
          if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey && !event.altKey) {
            event.preventDefault()
            if (selection?.active) selection.select(task.id)
            else openTask(task.id)
            return
          }
          moveCardFocus(event)
        }}
      >
        <BoardCardView
          {...card}
          onToggleSubtasks={toggleSubtasks}
          onSchedule={anchor => openAction('schedule', anchor)}
          onMenu={toggleMenu}
          menuOpen={menuOpen}
        />
      </article>
      {menu}
    </div>
  )
}

/** One inert copy outside the scrollable columns. Only the original registers the id. */
export function BoardCardOverlay(): React.JSX.Element | null {
  const { active } = useDndContext()
  useLayer(Boolean(active), 'drag')
  // Even an empty DragOverlay would suppress the column's own displacement.
  if (active && String(active.id).startsWith('column:')) return null
  const card: BoardCardViewProps | undefined = active?.data.current?.card
  return (
    <DragOverlay dropAnimation={null} style={{ pointerEvents: 'none' }}>
      {card ? (
        // Dnd-kit measures this child. Rotate the visual inside it, not the collision rectangle.
        <div data-board-overlay="" inert aria-hidden>
          <div className={clsx(styles.card, styles.cardOverlay)}>
            <BoardCardView {...card} />
          </div>
        </div>
      ) : null}
    </DragOverlay>
  )
}

function BoardCardView({
  task,
  now,
  timeFormat,
  subtasks,
  labels,
  subtasksOpen,
  onToggleSubtasks,
  onSchedule,
  onMenu,
  menuOpen
}: BoardCardViewProps): React.JSX.Element {
  const t = useT()
  const openSubtasks = subtasks?.filter((child) => !child.isCompleted) ?? []
  const stats = useAppStore((state) => subtaskStats(state.tasks).get(task.id))
  const descriptionLine = task.description.split('\n').find((line) => line.trim())?.trim() ?? ''
  const selection = useTaskSelection(task.id)
  const toggleTask = useAppStore((state) => state.toggleTask)
  const due = formatDue(task, now, timeFormat)
  const tone = dueTone(task, now)
  return (
    <>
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
        <button className={styles.cardContent} tabIndex={-1} data-card-title="" onClick={selection.open}>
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
        {selection.control}
        {onMenu && !selection.control ? (
          <button
            type="button"
            aria-label={t('taskMenu.more')}
            {...hint(t('taskPanel.more'), 'taskMenu')}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className={styles.more}
            data-board-more=""
            onClick={event => onMenu(event.currentTarget)}
          >
            <MoreHorizontal width={22} height={24} strokeWidth={3} aria-hidden />
          </button>
        ) : null}
      </div>
      {descriptionLine ? <p className={styles.cardDescription}><RichText text={descriptionLine} mode="preview" /></p> : null}
      <div className={styles.cardMeta}>
        {due && onSchedule ? (
          <button
            type="button"
            className={clsx(styles.due, styles[tone])}
            data-board-date=""
            aria-label={t('dueDatePicker.trigger', { value: due })}
            aria-haspopup="dialog"
            onClick={event => onSchedule(event.currentTarget)}
          >
            {due}
          </button>
        ) : due ? <span className={clsx(styles.due, styles[tone])}>{due}</span> : null}
        {labels.length > 0 ? (
          <span className={styles.labels}>
            <Tag size={11} />
            {labels.map((label) => label.name).join(', ')}
          </span>
        ) : null}
        {stats ? (
          <button
            type="button"
            className={styles.subtasksToggle}
            aria-expanded={subtasksOpen}
            aria-label={t('board.subtasksDone', { done: stats.done, total: stats.total })}
            title={t('board.subtasks', { count: stats.total - stats.done })}
            disabled={openSubtasks.length === 0}
            onClick={onToggleSubtasks}
          >
            <ListTree size={11} aria-hidden />
            {stats.done}/{stats.total}
            {subtasksOpen ? <ChevronDown size={11} aria-hidden /> : <ChevronRight size={11} aria-hidden />}
          </button>
        ) : null}
      </div>
      {subtasksOpen && openSubtasks.length > 0 ? (
        <ul className={styles.subtaskList} aria-label={t('board.subtaskList')}>
          {openSubtasks.map((child) => (
            <BoardSubtask key={child.id} task={child} interactive={Boolean(onToggleSubtasks)} />
          ))}
        </ul>
      ) : null}
    </>
  )
}

function BoardSubtask({ task, interactive }: { task: Task; interactive: boolean }): React.JSX.Element {
  const t = useT()
  const selection = useTaskSelection(task.id)
  const toggleTask = useAppStore((state) => state.toggleTask)
  const { areaProps, menu } = useTaskMenu(task, undefined, interactive ? {} : undefined)
  return (
    <li className={styles.subtaskRow} data-selected={selection.selected} {...(interactive ? areaProps : {})}>
      {selection.control}
      {isUncompletable(task.content) ? null : (
        <button
          className={styles.checkbox}
          onClick={() => void toggleTask(task.id, true)}
          aria-label={t('board.completeNamed', { name: taskDisplayContent(task.content) })}
        >
          <Check size={11} strokeWidth={3} />
        </button>
      )}
      <button
        className={styles.cardContent}
        data-task-focus={interactive ? task.id : undefined}
        tabIndex={interactive ? 0 : -1}
        onClick={selection.open}
      >
        <RichText text={taskDisplayContent(task.content)} mode="inline" />
      </button>
      {menu}
    </li>
  )
}
