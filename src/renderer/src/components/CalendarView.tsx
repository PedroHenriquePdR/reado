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
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { formatDateKey, parseDateKey } from '@shared/date'
import { taskDisplayContent } from '@shared/postpone'
import type { Task } from '@shared/types'
import { monthGrid, shiftDay, shiftMonth, weekDays, weekdayNames } from '../lib/calendarGrid'
import { PRIORITY_COLORS } from '../lib/colors'
import { formatClock, taskDueDateKey } from '../lib/format'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { TaskMenuArea } from './TaskMenuArea'
import styles from './CalendarView.module.css'

interface CalendarViewProps {
  tasks: Task[]
  now: Date
  timeFormat: '12' | '24'
}

export type CalendarMode = 'month' | 'week'

/** Month or week, kept between sessions on this computer (plan E23a). */
const MODE_KEY = 'reado.calendarMode'

function storedMode(): CalendarMode {
  return globalThis.localStorage?.getItem(MODE_KEY) === 'week' ? 'week' : 'month'
}

/** "4 de dezembro", for labels read aloud. */
const spokenDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' })

/** Tasks shown in a cell before "+N mais" (plan E23c). */
const VISIBLE_PER_DAY = 3

export function CalendarView({ tasks, now, timeFormat }: CalendarViewProps): React.JSX.Element {
  const t = useT()
  const updateTask = useAppStore((state) => state.updateTask)
  const startOfWeek = useAppStore((state) => state.settings.startOfWeek)
  // A few pixels before dragging, so a click still opens the task.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  const todayKey = formatDateKey(now)
  const [mode, setModeState] = useState<CalendarMode>(storedMode)
  const [anchor, setAnchor] = useState(todayKey)
  const weekStartsOn = startOfWeek === 'sunday' ? 0 : 1

  const setMode = (next: CalendarMode): void => {
    setModeState(next)
    globalThis.localStorage?.setItem(MODE_KEY, next)
  }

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

  const anchorDate = parseDateKey(anchor)
  const days =
    mode === 'week'
      ? weekDays(anchor, weekStartsOn)
      : monthGrid(anchorDate.getFullYear(), anchorDate.getMonth(), weekStartsOn).flat()
  const title =
    mode === 'week'
      ? weekTitle(days[0], days[6])
      : capitalize(new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(anchorDate))

  // Previous or next month / week; Shift+←/→ do the same, as in the original.
  const move = (step: number): void => {
    setAnchor((current) => (mode === 'week' ? shiftDay(current, step * 7) : shiftMonth(current, step)))
  }

  return (
    <div
      className={styles.calendar}
      onKeyDown={(event) => {
        if (!event.shiftKey || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
        event.preventDefault()
        move(event.key === 'ArrowRight' ? 1 : -1)
      }}
    >
      <div className={styles.toolbar}>
        <div className={styles.monthTitle} aria-live="polite">
          {title}
        </div>
        <div className={styles.nav}>
          <div className={styles.modes} role="group" aria-label={t('calendar.mode')}>
            {(['month', 'week'] as const).map((item) => (
              <button
                key={item}
                type="button"
                className={styles.modeButton}
                aria-pressed={mode === item}
                onClick={() => setMode(item)}
              >
                {t(item === 'month' ? 'calendar.month' : 'calendar.week')}
              </button>
            ))}
          </div>
          <button
            className={styles.navButton}
            onClick={() => move(-1)}
            aria-label={t(mode === 'week' ? 'calendar.previousWeek' : 'calendar.previousMonth')}
          >
            <ChevronLeft size={16} />
          </button>
          <button className={styles.todayButton} onClick={() => setAnchor(todayKey)}>
            {t('calendar.today')}
          </button>
          <button
            className={styles.navButton}
            onClick={() => move(1)}
            aria-label={t(mode === 'week' ? 'calendar.nextWeek' : 'calendar.nextMonth')}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className={styles.weekdays}>
        {weekdayNames(weekStartsOn, 'pt-BR').map((label, index) => (
          <div key={label} className={styles.weekday}>
            {label}
            {mode === 'week' ? ` ${parseDateKey(days[index]).getDate()}` : null}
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
        <div className={clsx(styles.grid, mode === 'week' && styles.gridWeek)}>
          {days.map((key) => (
            <CalendarDay
              key={key}
              dayKey={key}
              tasks={tasksByDay.get(key) ?? []}
              inMonth={mode === 'week' || parseDateKey(key).getMonth() === anchorDate.getMonth()}
              isToday={key === todayKey}
              week={mode === 'week'}
              timeFormat={timeFormat}
            />
          ))}
        </div>
      </DndContext>
    </div>
  )
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

/** "30 nov – 6 dez 2026". */
function weekTitle(first: string, last: string): string {
  const short = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' })
  const a = parseDateKey(first)
  const b = parseDateKey(last)
  const clean = (date: Date): string => short.format(date).replace(' de ', ' ').replace('.', '')
  return `${clean(a)} – ${clean(b)} ${b.getFullYear()}`
}

interface CalendarDayProps {
  dayKey: string
  tasks: Task[]
  inMonth: boolean
  isToday: boolean
  /** Week view: tasks without a time first ("dia inteiro"), then by time; no limit. */
  week: boolean
  timeFormat: '12' | '24'
}

/** A day cell: tasks can be dropped on it (E12c); "+" adds a task on that day (E23e). */
function CalendarDay({ dayKey, tasks, inMonth, isToday, week, timeFormat }: CalendarDayProps): React.JSX.Element {
  const t = useT()
  const openQuickAdd = useAppStore((state) => state.openQuickAdd)
  const { setNodeRef, isOver } = useDroppable({ id: `day:${dayKey}`, data: { dayKey } })
  const [expanded, setExpanded] = useState(false)
  const allDay = tasks.filter((task) => !task.dueDatetime)
  const timed = tasks.filter((task) => task.dueDatetime)
  const visible = week || expanded ? tasks : tasks.slice(0, VISIBLE_PER_DAY)
  const chip = (task: Task): React.JSX.Element => (
    <TaskMenuArea key={task.id} task={task}>
      <CalendarChip task={task} timeFormat={timeFormat} />
    </TaskMenuArea>
  )
  return (
    <div
      ref={setNodeRef}
      data-day={dayKey}
      className={clsx(
        styles.day,
        !inMonth && styles.dayOutside,
        isToday && styles.dayToday,
        isOver && styles.dayOver,
        week && styles.dayWeek
      )}
    >
      <div className={styles.dayHeader}>
        <div className={styles.dayNumber}>{parseDateKey(dayKey).getDate()}</div>
        <button
          type="button"
          className={styles.dayAdd}
          onClick={() => openQuickAdd({ dueDate: dayKey })}
          aria-label={t('calendar.addOn', { date: spokenDate.format(parseDateKey(dayKey)) })}
          title={t('calendar.add')}
        >
          <Plus size={12} />
        </button>
      </div>
      {week ? (
        <div className={styles.dayTasks}>
          {allDay.length > 0 ? (
            <div className={styles.allDay} aria-label={t('calendar.allDay')} role="group">
              {allDay.map(chip)}
            </div>
          ) : null}
          {timed.map(chip)}
        </div>
      ) : (
        <div className={styles.dayTasks}>
          {visible.map(chip)}
          {tasks.length > VISIBLE_PER_DAY ? (
            // "+N mais" opens the whole day in the cell (plan E23c).
            <button className={styles.moreTasks} onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>
              {expanded ? t('calendar.less') : t('calendar.more', { count: tasks.length - VISIBLE_PER_DAY })}
            </button>
          ) : null}
        </div>
      )}
    </div>
  )
}

/** A task in the calendar; drag it to another day (E12c). */
function CalendarChip({ task, timeFormat }: { task: Task; timeFormat: '12' | '24' }): React.JSX.Element {
  const openTask = useAppStore((state) => state.openTask)
  const { setNodeRef, listeners, attributes, transform, isDragging } = useDraggable({
    id: task.id,
    data: { label: task.content }
  })
  const content = taskDisplayContent(task.content)
  return (
    <button
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={clsx(styles.taskChip, isDragging && styles.chipDragging)}
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined}
      onClick={() => openTask(task.id)}
      title={content}
    >
      {task.priority < 4 ? (
        <span className={styles.priorityDot} style={{ background: PRIORITY_COLORS[task.priority] }} />
      ) : null}
      <span className={styles.taskTitle}>{content}</span>
      {task.dueDatetime ? (
        <span className={styles.taskTime}>{formatClock(new Date(task.dueDatetime), timeFormat)}</span>
      ) : null}
    </button>
  )
}
