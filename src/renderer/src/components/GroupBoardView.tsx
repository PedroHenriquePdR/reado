import { useLayoutEffect, useMemo, useState } from 'react'
import clsx from 'clsx'
import { closestCorners, DndContext, PointerSensor, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import type { Label, Task } from '@shared/types'
import { dndAccessibility } from '../lib/dndAccessibility'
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
export function GroupBoardView({ groups, now, timeFormat }: { groups: ViewGroup[]; now: Date; timeFormat: '12' | '24' }): React.JSX.Element {
  const t = useT()
  const tasks = useAppStore((state) => state.tasks)
  const labels = useAppStore((state) => state.labels)
  const updateTask = useAppStore((state) => state.updateTask)
  const moveTasks = useAppStore((state) => state.moveTasks)
  const dndA11y = useMemo(() => dndAccessibility(t), [t])
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(ShiftSpaceKeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const { rootId, revealId } = useBoardReveal(groups, tasks)
  const labelsById = useMemo(() => new Map(labels.map((label) => [label.id, label])), [labels])
  const labelsFor = (task: Task): Label[] => task.labelIds.map((id) => labelsById.get(id)).filter((label): label is Label => Boolean(label))

  const onDragEnd = async (event: DragEndEvent): Promise<void> => {
    if (!event.over) return
    const overId = String(event.over.id)
    const group = overId.startsWith('group:')
      ? groups.find((item) => `group:${item.id}` === overId)
      : groups.find((item) => item.tasks.some((node) => node.id === overId))
    const task = tasks.find((item) => item.id === String(event.active.id))
    if (!group || !task) return
    if (group.tasks.some((node) => node.id === task.id)) return
    const change = groupDropChange(task, group)
    if (change?.kind === 'update') await updateTask(change.patch)
    else if (change?.kind === 'move') await moveTasks(change.input)
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} accessibility={dndA11y} onDragEnd={(event) => void onDragEnd(event)}>
      <div className={styles.board} data-board="" data-print-note={t('print.boardNote')}>
        {groups.map((group) => (
          <GroupColumn key={group.id} group={group} showId={rootId}>
            {(visible) =>
              visible.map((task) => (
                <BoardCard
                  key={task.id}
                  task={task}
                  now={now}
                  timeFormat={timeFormat}
                  focusId={task.id === rootId ? revealId : null}
                  subtasks={task.children.length ? task.children : undefined}
                  labels={labelsFor(task)}
                />
              ))
            }
          </GroupColumn>
        ))}
      </div>
      <BoardCardOverlay />
    </DndContext>
  )
}

function GroupColumn({ group, children, showId }: { group: ViewGroup; showId?: string; children: (visible: TaskNode[]) => React.ReactNode }): React.JSX.Element {
  const t = useT()
  const [limit, setLimit] = useState(CARD_PAGE)
  const drop = useDroppable({ id: `group:${group.id}`, data: { label: group.title } })
  useLayoutEffect(() => {
    if (!showId) return
    const index = group.tasks.findIndex((item) => item.id === showId)
    if (index >= limit) setLimit((Math.floor(index / CARD_PAGE) + 1) * CARD_PAGE)
  }, [showId, group, limit])
  const visible = group.tasks.slice(0, limit)
  const isOver = drop.isOver || visible.some((task) => task.id === drop.over?.id)
  return (
    <section ref={drop.setNodeRef} aria-label={group.title || group.id} data-board-column="" className={clsx(styles.column, isOver && styles.columnDragOver)}>
      <div className={styles.columnHeader}>
        <span className={styles.columnTitle}>{group.title}</span>
        <span className={styles.columnCount}>{group.tasks.length}</span>
      </div>
      <SortableContext items={visible.map((node) => node.id)} strategy={verticalListSortingStrategy}>
        <div className={styles.cards}>{children(visible)}</div>
      </SortableContext>
      {group.tasks.length > limit ? (
        <button type="button" className={styles.addCard} onClick={() => setLimit((value) => value + CARD_PAGE)}>
          {t('board.showMore', { count: group.tasks.length - limit })}
        </button>
      ) : null}
    </section>
  )
}
