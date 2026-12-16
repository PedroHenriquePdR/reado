import { useLayoutEffect, useMemo, useState } from 'react'
import clsx from 'clsx'
import {
  DndContext,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent
} from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import type { Label, Task } from '@shared/types'
import { useGroupTargets } from '../lib/groupBoardDrag'
import { BoardRelease, useBoardDragFocus } from '../lib/useBoardDragFocus'
import { dayOrderForDrop } from '../lib/reorder'
import { groupDropChange } from '../lib/groupBoard'
import type { TaskNode, ViewGroup } from '../lib/selectors'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { BoardCard, BoardCardOverlay, CARD_PAGE, ShiftSpaceKeyboardSensor, useBoardReveal } from './BoardView'
import styles from './BoardView.module.css'

/**
 * A board outside a project (plan E45b): the columns are the view's groups
 * (the days of Hoje or Em breve, or the active grouping: priority, project,
 * label). Dropping a card on a column applies that column's value.
 */
export function GroupBoardView({ groups, now, timeFormat, orderByDay }: {
  groups: ViewGroup[]
  now: Date
  timeFormat: '12' | '24'
  orderByDay: boolean
}): React.JSX.Element {
  const t = useT()
  const tasks = useAppStore((state) => state.tasks)
  const labels = useAppStore((state) => state.labels)
  const reorderTasks = useAppStore((state) => state.reorderTasks)
  const updateTask = useAppStore((state) => state.updateTask)
  const moveTasks = useAppStore((state) => state.moveTasks)
  const dragFocus = useBoardDragFocus()
  const { target, keyboard, collision } = useGroupTargets(dragFocus.release)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(ShiftSpaceKeyboardSensor, { scrollBehavior: 'auto', coordinateGetter: keyboard })
  )
  const { rootId, revealId, action } = useBoardReveal(groups, tasks)
  const labelsById = useMemo(() => new Map(labels.map((label) => [label.id, label])), [labels])
  const labelsFor = (task: Task): Label[] => task.labelIds.map((id) => labelsById.get(id)).filter((label): label is Label => Boolean(label))

  const onDragEnd = async (event: DragEndEvent): Promise<boolean | void> => {
    const overId = event.activatorEvent.type === 'keydown' ? target.current ?? event.over?.id : dragFocus.release.current?.id
    target.current = null
    if (typeof overId !== 'string') return
    const group = overId.startsWith('group:')
      ? groups.find((item) => `group:${item.id}` === overId)
      : groups.find((item) => item.tasks.some((node) => node.id === overId))
    const task = tasks.find((item) => item.id === String(event.active.id))
    if (!group || !task || !groups.some((item) => item.tasks.some((node) => node.id === task.id))) return
    if (group.tasks.some((node) => node.id === task.id)) {
      if (!orderByDay || task.isCompleted) return
      const target = group.tasks.find((item) => item.id === overId)
      const order = dayOrderForDrop(
        group.tasks.filter((item) => !item.isCompleted),
        task.id,
        target && !target.isCompleted ? target.id : null
      )
      if (order) return reorderTasks(order)
      return
    }
    const change = groupDropChange(task, group)
    if (change?.kind === 'update') return Boolean(await updateTask(change.patch))
    if (change?.kind === 'move') return moveTasks(change.input)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      accessibility={dragFocus.accessibility}
      onDragStart={event => {
        action.forget()
        dragFocus.start(event)
        target.current = event.activatorEvent.type === 'keydown' ? String(event.active.id) : null
      }}
      onDragCancel={() => {
        dragFocus.cancel()
        target.current = null
      }}
      onDragEnd={(event) => void dragFocus.drop(() => onDragEnd(event))}
    >
      <div className={styles.board} data-board="" data-print-note={t('print.boardNote')}>
        {groups.map((group, index) => (
          <GroupColumn index={index} key={group.id} group={group} showId={rootId}>
            {(visible) =>
              visible.map((task) => (
                <BoardCard
                  key={task.id}
                  task={task}
                  now={now}
                  timeFormat={timeFormat}
                  focusId={task.id === rootId ? revealId : null}
                  focusTarget={action.focusTarget}
                  subtasks={task.children.length ? task.children : undefined}
                  labels={labelsFor(task)}
                />
              ))
            }
          </GroupColumn>
        ))}
      </div>
      <BoardRelease target={dragFocus.release} collision={collision} />
      <BoardCardOverlay />
    </DndContext>
  )
}

function GroupColumn({ group, index, children, showId }: {
  group: ViewGroup
  index: number
  showId?: string
  children: (visible: TaskNode[]) => React.ReactNode
}): React.JSX.Element {
  const t = useT()
  const [limit, setLimit] = useState(CARD_PAGE)
  useLayoutEffect(() => {
    if (!showId) return
    const index = group.tasks.findIndex((item) => item.id === showId)
    if (index >= limit) setLimit((Math.floor(index / CARD_PAGE) + 1) * CARD_PAGE)
  }, [showId, group, limit])
  const visible = group.tasks.slice(0, limit)
  const cards = visible.map((node) => node.id)
  const id = `group:${group.id}`
  const drop = useDroppable({ id, data: { label: group.title, column: { id, cards, index } } })
  const isOver = drop.isOver || visible.some((task) => task.id === drop.over?.id)
  return (
    <section ref={drop.setNodeRef} aria-label={group.title || group.id} data-board-column="" className={clsx(styles.column, isOver && styles.columnDragOver)}>
      <div className={styles.columnHeader}>
        <span className={styles.columnTitle}>{group.title}</span>
        <span className={styles.columnCount}>{group.tasks.length}</span>
      </div>
      <SortableContext items={cards} strategy={verticalListSortingStrategy}>
        <div className={styles.cards} data-board-cards="">{children(visible)}</div>
      </SortableContext>
      {group.tasks.length > limit ? (
        <button type="button" className={styles.addCard} onClick={() => setLimit((value) => value + CARD_PAGE)}>
          {t('board.showMore', { count: group.tasks.length - limit })}
        </button>
      ) : null}
    </section>
  )
}
