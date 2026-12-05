import { useMemo, useState } from 'react'
import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors
} from '@dnd-kit/core'
import clsx from 'clsx'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, addMonths, formatDateKey } from '@shared/date'
import type { Task } from '@shared/types'
import { PRIORITY_COLORS } from '../lib/colors'
import { formatClock, taskDueDateKey } from '../lib/format'
import { useAppStore } from '../store/appStore'
import { TaskMenuArea } from './TaskMenuArea'
import styles from './CalendarView.module.css'

interface CalendarViewProps {
  tasks: Task[]
  now: Date
  timeFormat: '12' | '24'
}

export function CalendarView({
  tasks,
  now,
  timeFormat
}: CalendarViewProps): React.JSX.Element {
  const updateTask = useAppStore((state) => state.updateTask)
  const startOfWeek = useAppStore((state) => state.settings.startOfWeek)
  // A few pixels before dragging, so a click still opens the task.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  const [month, setMonth] = useState(
    () => new Date(now.getFullYear(), now.getMonth(), 1)
  )

  const weekStartsOn = startOfWeek === 'sunday' ? 0 : 1
  const todayKey = formatDateKey(now)

  const tasksByDay = useMemo(() => {
    const map = new Map<string, Task[]>()
    for (const task of tasks) {
      if (task.isCompleted) continue
      const key = taskDueDateKey(task)
      if (!key) continue
      const list = map.get(key) ?? []
      list.push(task)
      map.set(key, list)
    }
    for (const list of map.values()) {
      list.sort((a, b) => {
        const aTime = a.dueDatetime ? new Date(a.dueDatetime).getTime() : 0
        const bTime = b.dueDatetime ? new Date(b.dueDatetime).getTime() : 0
        return aTime - bTime || a.childOrder - b.childOrder
      })
    }
    return map
  }, [tasks])

  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1)
    const offset = (first.getDay() - weekStartsOn + 7) % 7
    const start = addDays(first, -offset)
    return Array.from({ length: 42 }, (_, index) => addDays(start, index))
  }, [month, weekStartsOn])

  const weekdayLabels = useMemo(() => {
    const base = new Date(2024, 0, 7) // domingo
    return Array.from({ length: 7 }, (_, index) => {
      const date = addDays(base, (weekStartsOn + index) % 7)
      return new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })
        .format(date)
        .replace('.', '')
    })
  }, [weekStartsOn])

  const monthLabel = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric'
  }).format(month)

  const goToday = (): void => {
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1))
  }

  return (
    <div className={styles.calendar}>
      <div className={styles.toolbar}>
        <div className={styles.monthTitle}>{capitalize(monthLabel)}</div>
        <div className={styles.nav}>
          <button
            className={styles.navButton}
            onClick={() => setMonth(addMonths(month, -1))}
            aria-label="Mês anterior"
          >
            <ChevronLeft size={16} />
          </button>
          <button className={styles.todayButton} onClick={goToday}>
            Hoje
          </button>
          <button
            className={styles.navButton}
            onClick={() => setMonth(addMonths(month, 1))}
            aria-label="Próximo mês"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className={styles.weekdays}>
        {weekdayLabels.map((label) => (
          <div key={label} className={styles.weekday}>
            {label}
          </div>
        ))}
      </div>

      <DndContext
        sensors={sensors}
        onDragEnd={(event) => {
          // Dropping a task on another day reschedules it, keeping the time
          // (E12c). With the keyboard, the task menu has "Agendar".
          const dayKey = event.over?.data.current?.dayKey as string | undefined
          const taskId = String(event.active.id)
          const task = tasks.find((item) => item.id === taskId)
          if (!dayKey || !task || taskDueDateKey(task) === dayKey) return
          void updateTask({ id: taskId, dueDate: dayKey })
        }}
      >
        <div className={styles.grid}>
          {days.map((date) => {
            const key = formatDateKey(date)
            return (
              <CalendarDay
                key={key}
                date={date}
                dayKey={key}
                tasks={tasksByDay.get(key) ?? []}
                inMonth={date.getMonth() === month.getMonth()}
                isToday={key === todayKey}
                timeFormat={timeFormat}
              />
            )
          })}
        </div>
      </DndContext>
    </div>
  )
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

interface CalendarDayProps {
  date: Date
  dayKey: string
  tasks: Task[]
  inMonth: boolean
  isToday: boolean
  timeFormat: '12' | '24'
}

/** A day cell: tasks can be dropped on it (E12c). */
function CalendarDay({
  date,
  dayKey,
  tasks,
  inMonth,
  isToday,
  timeFormat
}: CalendarDayProps): React.JSX.Element {
  const openTask = useAppStore((state) => state.openTask)
  const { setNodeRef, isOver } = useDroppable({ id: `day:${dayKey}`, data: { dayKey } })
  return (
    <div
      ref={setNodeRef}
      data-day={dayKey}
      className={clsx(
        styles.day,
        !inMonth && styles.dayOutside,
        isToday && styles.dayToday,
        isOver && styles.dayOver
      )}
    >
      <div className={styles.dayNumber}>{date.getDate()}</div>
      <div className={styles.dayTasks}>
        {tasks.slice(0, 3).map((task) => (
          <TaskMenuArea key={task.id} task={task}>
            <CalendarChip task={task} timeFormat={timeFormat} />
          </TaskMenuArea>
        ))}
        {tasks.length > 3 ? (
          <button className={styles.moreTasks} onClick={() => openTask(tasks[3].id)}>
            +{tasks.length - 3} mais
          </button>
        ) : null}
      </div>
    </div>
  )
}

/** A task in the month grid; drag it to another day (E12c). */
function CalendarChip({ task, timeFormat }: { task: Task; timeFormat: '12' | '24' }): React.JSX.Element {
  const openTask = useAppStore((state) => state.openTask)
  const { setNodeRef, listeners, attributes, transform, isDragging } = useDraggable({
    id: task.id,
    data: { label: task.content }
  })
  return (
    <button
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={clsx(styles.taskChip, isDragging && styles.chipDragging)}
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined}
      onClick={() => openTask(task.id)}
      title={task.content}
    >
      {task.priority < 4 ? (
        <span className={styles.priorityDot} style={{ background: PRIORITY_COLORS[task.priority] }} />
      ) : null}
      <span className={styles.taskTitle}>{task.content}</span>
      {task.dueDatetime ? (
        <span className={styles.taskTime}>{formatClock(new Date(task.dueDatetime), timeFormat)}</span>
      ) : null}
    </button>
  )
}
