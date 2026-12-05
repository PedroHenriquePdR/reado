import { useMemo, useState } from 'react'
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
  const openTask = useAppStore((state) => state.openTask)
  const startOfWeek = useAppStore((state) => state.settings.startOfWeek)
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

      <div className={styles.grid}>
        {days.map((date) => {
          const key = formatDateKey(date)
          const dayTasks = tasksByDay.get(key) ?? []
          const inMonth = date.getMonth() === month.getMonth()
          const isToday = key === todayKey
          return (
            <div
              key={key}
              className={clsx(
                styles.day,
                !inMonth && styles.dayOutside,
                isToday && styles.dayToday
              )}
            >
              <div className={styles.dayNumber}>{date.getDate()}</div>
              <div className={styles.dayTasks}>
                {dayTasks.slice(0, 3).map((task) => (
                  <TaskMenuArea key={task.id} task={task}>
                  <button
                    className={styles.taskChip}
                    onClick={() => openTask(task.id)}
                    title={task.content}
                  >
                    {task.priority < 4 ? (
                      <span
                        className={styles.priorityDot}
                        style={{ background: PRIORITY_COLORS[task.priority] }}
                      />
                    ) : null}
                    <span className={styles.taskTitle}>{task.content}</span>
                    {task.dueDatetime ? (
                      <span className={styles.taskTime}>
                        {formatClock(new Date(task.dueDatetime), timeFormat)}
                      </span>
                    ) : null}
                  </button>
                  </TaskMenuArea>
                ))}
                {dayTasks.length > 3 ? (
                  <button
                    className={styles.moreTasks}
                    onClick={() => openTask(dayTasks[3].id)}
                  >
                    +{dayTasks.length - 3} mais
                  </button>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}
