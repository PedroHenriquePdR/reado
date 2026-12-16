import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  type Announcements,
  type Collision,
  type DragMoveEvent,
  type CollisionDetection,
  DndContext,
  DragOverlay,
  PointerSensor,
  useDndContext,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors
} from '@dnd-kit/core'
import clsx from 'clsx'
import { ChevronLeft, ChevronRight, Plus, Repeat2 } from 'lucide-react'
import { formatDateKey, parseDateKey } from '@shared/date'
import { effectiveDatetime } from '@shared/floating-time'
import { dndAccessibility } from '../lib/dndAccessibility'
import { RichText } from './RichText'
import { taskDisplayContent } from '@shared/postpone'
import type { Task } from '@shared/types'
import {
  calendarInstant,
  futureOccurrences,
  gridMinute,
  HOUR_HEIGHT,
  monthGrid,
  shiftDay,
  shiftMonth,
  timedSlots,
  weekDays,
  weekdayNames
} from '../lib/calendarGrid'
import { PRIORITY_COLORS } from '../lib/colors'
import { formatClock, taskDueDateKey } from '../lib/format'
import { useT } from '../lib/useT'
import { durationEnd, formatDuration, resizedDuration, weekBlockHeight } from '../lib/duration'
import { usePointerRelease } from '../lib/usePointerRelease'
import { useLayer } from '../lib/layers'
import { quickAddDefaults } from '../lib/viewDefaults'
import { useAppStore } from '../store/appStore'
import { TaskMenuArea } from './TaskMenuArea'
import styles from './CalendarView.module.css'
import { intlLocale } from '../lib/locale'

interface CalendarViewProps {
  tasks: Task[]
  now: Date
  timeFormat: '12' | '24'
}

export type CalendarMode = 'month' | 'week'

/** Month or week, kept between sessions on this computer (plan E23a). */
const MODE_KEY = 'reado.calendarMode'
/** "Ocorrências futuras" of recurring tasks (plan E23h), kept on this computer. */
const FUTURE_KEY = 'reado.calendarFuture'

function storedMode(): CalendarMode {
  // The week with its hours first, as the original's calendar layout (plan E99).
  return globalThis.localStorage?.getItem(MODE_KEY) === 'month' ? 'month' : 'week'
}

/** "4 de dezembro", for labels read aloud. */
const spokenDate = { format: (date: Date) => new Intl.DateTimeFormat(intlLocale(), { day: 'numeric', month: 'long' }).format(date) }

/** Tasks shown in a cell before "+N mais" (plan E23c). */
const VISIBLE_PER_DAY = 3

/** Drop target that removes the date (plan E23a). */
const NO_DATE_ID = 'no-date'

/** Only the pointer chooses the destination. The grabbed block's top sets its start time. */
const calendarCollision: CollisionDetection = (args) => {
  const pointer = args.pointerCoordinates
  if (!pointer) return []
  // Rectangles in the scrollport can extend under the fixed header.
  // The right and bottom edges belong to the next column and row.
  const contains = (rect?: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>): boolean => Boolean(
    rect && pointer.x >= rect.left && pointer.x < rect.right && pointer.y >= rect.top && pointer.y < rect.bottom
  )
  if (!contains(document.querySelector('[data-calendar-scroll]')?.getBoundingClientRect())) return []
  const week = document.querySelector('[data-week-scroll]')?.getBoundingClientRect()
  const inGrid = contains(document.querySelector('[data-time-grid]')?.getBoundingClientRect())
  for (const { id, data } of args.droppableContainers) {
    const rect = args.droppableRects.get(id)
    if (!rect || !contains(rect)) continue
    if (week && id !== NO_DATE_ID && !contains(week)) continue
    const dayKey = data.current?.dayKey
    if (!String(id).startsWith('hour-day:')) {
      // The all-day cells may extend behind the toolbar and the hours.
      const strip = document.querySelector('[data-all-day-scroll]')
      if (strip && id !== NO_DATE_ID && !contains(strip.getBoundingClientRect())) continue
      return [{ id, data: { dayKey } }]
    }
    if (!inGrid) continue
    const original = args.active.data.current?.startMinute
    const timed = typeof original === 'number'
    const y = (timed ? args.collisionRect.top : pointer.y) - rect.top
    // A horizontal move of a 10:07 task must not quietly reschedule it to 10:00.
    const minute = timed && Math.abs(y - original * HOUR_HEIGHT / 60) < 1 ? original : gridMinute(y)
    // A crowded day can be wider than the visible week. Allow enough
    // space for the clock even when only a sliver of the column shows.
    let marker: CSSProperties | undefined
    if (week && (rect.width < 76 || rect.left < week.left || rect.right > week.right)) {
      const start = Math.max(rect.left, week.left)
      const end = Math.min(rect.right, week.right)
      const width = Math.max(76, end - start)
      const left = Math.max(week.left, Math.min(week.right - width, (start + end - width) / 2))
      marker = { left: left - rect.left + 1, width: width - 4 }
    }
    // On a day-only move the saved civil clock survives a spring gap.
    // Project it on the target day for both the marker and its announcement.
    const keepTime = timed && minute === original
    const instant = calendarInstant(dayKey, minute)
    const dueDatetime = keepTime ? effectiveDatetime({
      dueDate: dayKey, dueDatetime: instant, dueLocalTime: args.active.data.current?.dueLocalTime
    }) ?? instant : instant
    return [{ id, data: { dayKey, keepTime, dueDatetime, marker } }]
  }
  return []
}

function CalendarRelease({ target }: { target: React.RefObject<Collision | undefined> }): null {
  usePointerRelease(calendarCollision, hit => { target.current = hit })
  return null
}

/** Only pointer drags are supported. The keyboard opens the task to reschedule it.
 * Announce the same collision as the time marker, including the final pointerup. */
function useCalendarFeedback(mode: CalendarMode, timeFormat: '12' | '24') {
  const t = useT()
  const preview = useRef<Collision | undefined>(undefined)
  const release = useRef<Collision | undefined>(undefined)
  const remember = ({ collisions }: Pick<DragMoveEvent, 'collisions'>) => { preview.current = collisions?.[0] }
  const accessibility = useMemo(() => {
    const feedback = (hit: Collision | undefined, item: string, end: boolean) => {
      if (!hit) return t(end ? 'dnd.cancel' : 'dnd.outside', { item })
      let target = t('calendar.noDate')
      if (hit.data?.dayKey) {
        target = spokenDate.format(parseDateKey(hit.data.dayKey))
        if (hit.data.dueDatetime) target += ', ' + formatClock(new Date(hit.data.dueDatetime), timeFormat)
        else if (mode === 'week') target += ', ' + t('calendar.allDay')
      }
      return t(end ? 'calendar.dropped' : 'dnd.over', { item, target })
    }
    const over: Announcements['onDragOver'] = ({ active }) =>
      feedback(preview.current, active.data.current?.label ?? t('dnd.item'), false)
    const announcements: Announcements = {
      ...dndAccessibility(t).announcements,
      onDragMove: over,
      onDragOver: over,
      onDragEnd: ({ active }) => feedback(release.current, active.data.current?.label ?? t('dnd.item'), true)
    }
    return { announcements, screenReaderInstructions: { draggable: t('calendar.dragInstructions') } }
  }, [t, timeFormat, mode])
  return { release, remember, accessibility }
}

function cancelCalendarDrag(source: React.RefObject<Task | undefined>): void {
  if (!source.current) return
  source.current = undefined
  document.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }))
}

function addOn(day: string, minute?: number): void {
  const state = useAppStore.getState()
  state.openQuickAdd({
    ...quickAddDefaults(state.activeView, state),
    dueDate: day,
    ...(minute === undefined ? {} : { dueDatetime: calendarInstant(day, minute) })
  })
}

export function CalendarView({ tasks, now, timeFormat }: CalendarViewProps): React.JSX.Element {
  const t = useT()
  const updateTask = useAppStore((state) => state.updateTask)
  const notify = useAppStore((state) => state.notify)
  const startOfWeek = useAppStore((state) => state.settings.startOfWeek)
  // A few pixels before dragging, so a click still opens the task.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  const todayKey = formatDateKey(now)
  const [mode, setModeState] = useState<CalendarMode>(storedMode)
  const [anchor, setAnchor] = useState(todayKey)
  // The one cell in the Tab order (plan E23d); the arrow keys move it.
  const [focusDay, setFocusDay] = useState(todayKey)
  const [showFuture, setShowFutureState] = useState(() => globalThis.localStorage?.getItem(FUTURE_KEY) === '1')
  const gridRef = useRef<HTMLDivElement>(null)
  const dragged = useRef(false)
  const original = useRef<Task | undefined>(undefined)
  const { release, remember, accessibility } = useCalendarFeedback(mode, timeFormat)
  const view = useAppStore(state => state.activeView)
  // Never resolve a previous gesture against the next view's drop targets.
  // The pointer sensor listens on document even after the source unmounts.
  useLayoutEffect(() => () => cancelCalendarDrag(original), [view, mode, anchor, startOfWeek])
  useLayoutEffect(() => {
    const source = original.current
    if (source && !tasks.some(item => item.id === source.id && !item.isCompleted)) cancelCalendarDrag(original)
  }, [tasks])

  // The cell to focus after the next render: applied right after React
  // writes the grid (a requestAnimationFrame came after the next key).
  const pendingFocus = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (pendingFocus.current === null) return
    gridRef.current?.querySelector<HTMLElement>(`[data-day="${pendingFocus.current}"]`)?.focus()
    pendingFocus.current = null
  })
  const weekStartsOn = startOfWeek === 'sunday' ? 0 : 1

  const setMode = (next: CalendarMode): void => {
    setModeState(next)
    globalThis.localStorage?.setItem(MODE_KEY, next)
  }
  const setShowFuture = (next: boolean): void => {
    setShowFutureState(next)
    globalThis.localStorage?.setItem(FUTURE_KEY, next ? '1' : '0')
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
  const weeks = useMemo(() => {
    if (mode === 'week') return [weekDays(anchor, weekStartsOn)]
    const date = parseDateKey(anchor)
    return monthGrid(date.getFullYear(), date.getMonth(), weekStartsOn)
  }, [anchor, mode, weekStartsOn])
  const slots = useMemo(() => mode === 'week'
    ? weeks[0].map(day => timedSlots(tasksByDay.get(day) ?? [])) : [], [mode, weeks, tasksByDay])
  // One set of tracks for the headings, the all-day strip and the hours.
  // A crowded day can expand without widening the other six days.
  const widths = slots.map(day => day.reduce((w, slot) => Math.max(w, 1 + 26 * slot.lanes), 48))
  const tracks = mode === 'week' ? {
    '--days': widths.map(w => `minmax(${w}px, 1fr)`).join(' '),
    '--days-width': widths.reduce((sum, w) => sum + w, 0) + 'px'
  } as CSSProperties : undefined
  const days = weeks.flat()
  const first = days[0]
  const last = days[days.length - 1]
  // As the original (plan E99): the month in bold and the year, also for a week.
  const titleDate = mode === 'week' ? parseDateKey(first) : anchorDate
  const titleMonth = new Intl.DateTimeFormat(intlLocale(), { month: 'long' }).format(titleDate)
  const titleYear = String(titleDate.getFullYear())
  const title = `${titleMonth} ${titleYear}`

  // Next occurrences of recurring tasks in the days shown (plan E23h).
  const future = useMemo(() => {
    const map = new Map<string, Task[]>()
    if (!showFuture) return map
    for (const task of tasks) {
      if (task.isCompleted) continue
      for (const key of futureOccurrences(task, first, last)) map.set(key, [...(map.get(key) ?? []), task])
    }
    return map
  }, [showFuture, tasks, first, last])

  const undated = useMemo(
    () => tasks.filter((task) => !task.isCompleted && taskDueDateKey(task) === null).slice(0, 30),
    [tasks]
  )

  // Previous or next month / week; Shift+←/→ do the same, as in the original.
  const move = (step: number): void => {
    const next = mode === 'week' ? shiftDay(anchor, step * 7) : shiftMonth(anchor, step)
    setAnchor(next)
    setFocusDay(next)
  }

  // t, Shift+→ and Shift+← anywhere in the view (plan E41e), as in the original.
  const listRequest = useAppStore((state) => state.listRequest)
  // A request made before the calendar mounted is not for it.
  const seenRequest = useRef(listRequest?.nonce)
  useEffect(() => {
    if (listRequest?.nonce === seenRequest.current) return
    seenRequest.current = listRequest?.nonce
    if (listRequest?.action === 'calendarToday') {
      setAnchor(todayKey)
      setFocusDay(todayKey)
    } else if (listRequest?.action === 'calendarNext') move(1)
    else if (listRequest?.action === 'calendarPrev') move(-1)
    // Only a new request moves the calendar.
  }, [listRequest?.nonce])

  // The cell in the Tab order: the remembered one, else today, else the first.
  const tabDay = days.includes(focusDay) ? focusDay : days.includes(todayKey) ? todayKey : first

  const focusCell = (next: string, changePage = false): void => {
    // The edge days of another month may already be in this 42-cell grid.
    if (changePage || !days.includes(next)) setAnchor(next)
    setFocusDay(next)
    pendingFocus.current = next
  }

  return (
    <div
      className={styles.calendar}
      // Two quick drags can outlive the sensor's click suppression. Never open
      // a task (or Q) on pointer release. Keyboard clicks remain independent.
      onPointerDownCapture={event => {
        // Releasing a cancelled resize over an empty hour also generates a click.
        dragged.current = event.target instanceof Element && Boolean(event.target.closest('[role="separator"]'))
      }}
      onClickCapture={(event) => {
        if (dragged.current && event.detail > 0) event.stopPropagation()
      }}
      onKeyDown={(event) => {
        if (!event.shiftKey || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
        event.preventDefault()
        move(event.key === 'ArrowRight' ? 1 : -1)
      }}
    >
      <div className={styles.toolbar}>
        <div className={styles.monthTitle} aria-live="polite">
          <strong>{titleMonth}</strong> <span className={styles.titleYear}>{titleYear}</span>
        </div>
        <div className={styles.nav}>
          <label className={styles.futureToggle}>
            <input type="checkbox" checked={showFuture} onChange={(event) => setShowFuture(event.target.checked)} />
            <Repeat2 size={16} aria-hidden />
            <span>{t('calendar.future')}</span>
          </label>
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
          <button
            className={styles.todayButton}
            onClick={() => {
              setAnchor(todayKey)
              setFocusDay(todayKey)
            }}
          >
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

      <DndContext
        sensors={sensors}
        // Near the bottom edge, auto-scroll replaced the cell under a stationary pointer.
        // Wheel and trackpad scrolling still update the measured drop rectangles.
        autoScroll={false}
        accessibility={accessibility}
        collisionDetection={calendarCollision}
        onDragMove={remember}
        onDragOver={remember}
        onDragStart={({ active }) => {
          dragged.current = true
          release.current = undefined
          original.current = tasks.find(item => item.id === active.id)
        }}
        onDragCancel={() => { original.current = undefined }}
        onDragEnd={(event) => {
          const task = original.current
          original.current = undefined
          const target = release.current
          if (!target || !task || task.id !== event.active.id) return
          const taskId = task.id
          if (!tasks.some(item => item.id === taskId && !item.isCompleted)) return
          const expected = {
            projectId: task.projectId, isCompleted: false,
            dueDate: task.dueDate, dueDatetime: task.dueDatetime, dueString: task.dueString,
            recurrence: task.recurrence, recurrenceMode: task.recurrenceMode
          }
          if (target.id === NO_DATE_ID) {
            if (taskDueDateKey(task) === null) return
            void updateTask({ id: taskId, dueDate: null, dueDatetime: null, expected }).then((updated) => {
              if (updated) notify(t('calendar.dateRemoved', { content: taskDisplayContent(task.content) }), 'success')
            })
            return
          }
          const dayKey = target.data?.dayKey as string | undefined
          if (!dayKey) return
          const sameDay = taskDueDateKey(task) === dayKey
          // A horizontal drag moves only the day, including instants that
          // cannot be represented by the minute grid or during a DST gap.
          if (mode === 'month' || target.data?.keepTime) {
            if (!sameDay) void updateTask({ id: taskId, dueDate: dayKey, expected })
            return
          }
          const dueDatetime: string | null = target.data?.dueDatetime ?? null
          if (sameDay && task.dueDatetime === dueDatetime) return
          void updateTask({ id: taskId, dueDate: dayKey, dueDatetime, expected })
        }}
      >
        <CalendarRelease target={release} />
        <div className={styles.body}>
          <div className={styles.gridColumn} style={tracks} data-week-scroll={mode === 'week' ? '' : undefined}>
          <div
            ref={gridRef}
            role="grid"
            aria-label={title}
            className={clsx(styles.gridBox, mode === 'week' && styles.gridBoxWeek)}
          >
            <div role="row" className={styles.weekdays}>
              {weekdayNames(weekStartsOn, intlLocale()).map((label, index) => (
                <div key={label} role="columnheader" className={styles.weekday}>
                  {label}
                  {mode === 'week' ? ` ${parseDateKey(weeks[0][index]).getDate()}` : null}
                </div>
              ))}
            </div>
            {weeks.map((week) => (
              <div key={week[0]} role="row" data-all-day-scroll={mode === 'week' ? '' : undefined} className={clsx(styles.row, mode === 'week' && styles.rowWeek)}>
                {mode === 'week' ? (
                  <span className={styles.allDayLabel} aria-hidden="true">
                    {t('calendar.allDay')}
                  </span>
                ) : null}
                {week.map((key) => (
                  <CalendarDay
                    key={key}
                    dayKey={key}
                    // In the week, timed tasks go to the hours below (plan E99).
                    tasks={(tasksByDay.get(key) ?? []).filter((task) => mode !== 'week' || !task.dueDatetime)}
                    future={future.get(key) ?? []}
                    inMonth={mode === 'week' || parseDateKey(key).getMonth() === anchorDate.getMonth()}
                    isToday={key === todayKey}
                    week={mode === 'week'}
                    tabbable={key === tabDay}
                    timeFormat={timeFormat}
                    onKey={(event) => {
                      const step =
                        event.key === 'ArrowLeft'
                          ? -1
                          : event.key === 'ArrowRight'
                            ? 1
                            : event.key === 'ArrowUp'
                              ? -7
                              : event.key === 'ArrowDown'
                                ? 7
                                : 0
                      if (event.target !== event.currentTarget || event.shiftKey) return
                      if (event.key === 'Enter') {
                        // Enter on a day: add a task on it (the "+" of the mouse).
                        event.preventDefault()
                        addOn(key)
                      } else if (step !== 0) {
                        event.preventDefault()
                        focusCell(shiftDay(key, step))
                      } else if (event.key === 'PageUp' || event.key === 'PageDown') {
                        event.preventDefault()
                        const sign = event.key === 'PageDown' ? 1 : -1
                        focusCell(mode === 'week' ? shiftDay(key, sign * 7) : shiftMonth(key, sign), true)
                      }
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
          {/* Outside the grid role, which takes only rows (plan E99). */}
          {mode === 'week' ? (
            <TimeGrid days={weeks[0]} slots={slots} now={now} todayKey={todayKey} timeFormat={timeFormat} />
          ) : null}
          </div>
          <NoDateBar tasks={undated} timeFormat={timeFormat} />
        </div>
        <CalendarOverlay />
      </DndContext>
    </div>
  )
}

/**
 * "Sem data" (plan E23a): the open tasks without a date, to drag onto a day;
 * dropping a task here removes its date.
 */
function NoDateBar({ tasks, timeFormat }: { tasks: Task[]; timeFormat: '12' | '24' }): React.JSX.Element {
  const t = useT()
  const { setNodeRef, isOver } = useDroppable({ id: NO_DATE_ID })
  // Once the strip holds a task, keep its drop area in the same place,
  // even between dragging the last task out and returning it.
  const [used, setUsed] = useState(tasks.length > 0)
  useLayoutEffect(() => { if (tasks.length) setUsed(true) }, [tasks.length])
  return (
    <section
      ref={setNodeRef}
      className={clsx(styles.noDate, isOver && styles.dayOver)}
      aria-label={t('calendar.noDate')}
      data-undated-idle={!used ? '' : undefined}
    >
      <h3 className={styles.noDateTitle}>{t('calendar.noDate')}</h3>
      {tasks.length === 0 ? <p className={styles.noDateHint}>{t('calendar.noDateHint')}</p> : null}
      {tasks.map((task) => (
        <TaskMenuArea key={task.id} task={task}>
          <CalendarChip task={task} timeFormat={timeFormat} />
        </TaskMenuArea>
      ))}
    </section>
  )
}

interface CalendarDayProps {
  dayKey: string
  tasks: Task[]
  /** Next occurrences of recurring tasks on this day (plan E23h): shown, without actions. */
  future: Task[]
  inMonth: boolean
  isToday: boolean
  /** Week view: tasks without a time first ("dia inteiro"), then by time; no limit. */
  week: boolean
  tabbable: boolean
  timeFormat: '12' | '24'
  onKey: (event: React.KeyboardEvent<HTMLDivElement>) => void
}

/** A day cell (gridcell): tasks can be dropped on it (E12c); "+" adds a task on that day (E23e). */
function CalendarDay({
  dayKey,
  tasks,
  future,
  inMonth,
  isToday,
  week,
  tabbable,
  timeFormat,
  onKey
}: CalendarDayProps): React.JSX.Element {
  const t = useT()
  const { setNodeRef, isOver } = useDroppable({ id: `day:${dayKey}`, data: { dayKey } })
  const [expanded, setExpanded] = useState(false)
  const date = parseDateKey(dayKey)
  const allDay = tasks.filter((task) => !task.dueDatetime)
  const timed = tasks.filter((task) => task.dueDatetime)
  const visible = week || expanded ? tasks : tasks.slice(0, VISIBLE_PER_DAY)
  const chip = (task: Task): React.JSX.Element => (
    <TaskMenuArea key={task.id} task={task}>
      <CalendarChip task={task} timeFormat={timeFormat} week={week} />
    </TaskMenuArea>
  )
  return (
    <div
      ref={setNodeRef}
      role="gridcell"
      tabIndex={tabbable ? 0 : -1}
      aria-current={isToday ? 'date' : undefined}
      data-day={dayKey}
      onKeyDown={onKey}
      className={clsx(
        styles.day,
        !inMonth && styles.dayOutside,
        isToday && styles.dayToday,
        isOver && styles.dayOver,
        week && styles.dayWeek
      )}
    >
      {/* The day's name comes from its content, so it includes the tasks'
          text: an aria-label alone hid them from the name (axe
          label-content-name-mismatch, seen on a Monday). */}
      <span className={styles.srOnly}>
        {`${spokenDate.format(date)}, ${t('calendar.taskCount', { count: tasks.length })}`}
      </span>
      <div className={styles.dayHeader}>
        <div className={styles.dayNumber} aria-hidden="true">
          {date.getDate()}
        </div>
        <button
          type="button"
          tabIndex={-1}
          className={styles.dayAdd}
          onClick={() => addOn(dayKey)}
          aria-label={t('calendar.addOn', { date: spokenDate.format(date) })}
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
            <button
              className={styles.moreTasks}
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
            >
              {expanded ? t('calendar.less') : t('calendar.more', { count: tasks.length - VISIBLE_PER_DAY })}
            </button>
          ) : null}
        </div>
      )}
      {future.map((task) => (
        <span key={`future:${task.id}`} className={styles.futureChip} title={t('calendar.futureOf', { content: task.content })}>
          <RichText text={taskDisplayContent(task.content)} mode="inline" />
        </span>
      ))}
    </div>
  )
}

/**
 * A task in the calendar; drag it to another day (E12c). In the week a task
 * with a time is a block as tall as its duration, with its range; dragging
 * the bottom edge changes the duration (plan E43d).
 */
function CalendarChip({
  task,
  timeFormat,
  week = false,
  pxPerMinute
}: {
  task: Task
  timeFormat: '12' | '24'
  week?: boolean
  /** In the week's hours (plan E99): the block is as tall as its duration at this scale. */
  pxPerMinute?: number
}): React.JSX.Element {
  const openTask = useAppStore((state) => state.openTask)
  const minutes = task.durationUnit === 'minute' ? task.durationAmount : null
  const [preview, setPreview] = useState<number | null>(null)
  const shown = preview ?? minutes
  const block = week && Boolean(task.dueDatetime)
  const end = durationEnd(task.dueDatetime, shown, shown ? 'minute' : null)
  const start = block && task.dueDatetime ? new Date(task.dueDatetime) : null
  const startMinute = start ? start.getHours() * 60 + start.getMinutes() : null
  // Keep the real start, including 23:59. Allow at most the minimum
  // readable block height below midnight, not another day of blank grid.
  const visibleMinutes = Math.max(30, Math.min(shown ?? 30, 1440 - (startMinute ?? 0)))
  const content = taskDisplayContent(task.content)
  const time = task.dueDatetime ? formatClock(new Date(task.dueDatetime), timeFormat) : null
  const days = task.durationUnit === 'day' ? formatDuration(task.durationAmount, 'day') : ''
  const rangeEnd = days ? ' · ' + days : end ? '–' + formatClock(end, timeFormat) : ''
  const face = (
    <>
      {task.priority < 4 ? (
        <span className={styles.priorityDot} style={{ background: PRIORITY_COLORS[task.priority] }} />
      ) : null}
      <RichText className={styles.taskTitle} text={content} mode="inline" />
      {time ? (
        <span className={styles.taskTime}>
          {time}{rangeEnd && <span>{rangeEnd}</span>}
        </span>
      ) : null}
    </>
  )
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: task.id,
    data: { label: content, startMinute, dueLocalTime: task.dueLocalTime, face, block }
  })
  return (
    <>
      <button
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        aria-roledescription={undefined}
        data-calendar-task={task.id}
        className={clsx(styles.taskChip, isDragging && styles.chipDragging, block && styles.taskBlock)}
        style={block ? { height: pxPerMinute ? visibleMinutes * pxPerMinute : weekBlockHeight(shown) } : undefined}
        onClick={() => openTask(task.id)}
        onKeyDown={event => {
          // The pointer sensor suppresses even keyboard-generated clicks for
          // 50 ms after a drop. Enter can open the task directly in that gap.
          if (event.key !== 'Enter' || event.defaultPrevented || isDragging || event.nativeEvent.isComposing) return
          event.preventDefault()
          if (!event.repeat) openTask(task.id)
        }}
        title={time ? content + ' · ' + time + rangeEnd : content}
      >
        {face}
      </button>
      {block && !isDragging && !days ? (
        <DurationHandle task={task} preview={preview} setPreview={setPreview} scale={pxPerMinute ?? 1} />
      ) : null}
    </>
  )
}

/** Keep the moving copy outside all three scrollports. */
function CalendarOverlay() {
  const { active } = useDndContext()
  useLayer(Boolean(active), 'drag')
  const data = active?.data.current
  return (
    <DragOverlay zIndex={5} dropAnimation={null} style={{ pointerEvents: 'none' }}>
      {data ? (
        <div data-calendar-overlay="" inert aria-hidden className={clsx(styles.taskChip, data.block && styles.taskBlock, styles.chipOverlay)}>
          {data.face}
        </div>
      ) : null}
    </DragOverlay>
  )
}

/** A sibling of the task button so that the value and the keyboard
 * target stay independent of opening and dragging the task. */
function DurationHandle({
  task, preview, setPreview, scale
}: {
  task: Task
  preview: number | null
  setPreview: (minutes: number | null) => void
  scale: number
}) {
  const t = useT()
  const update = useAppStore(state => state.updateTask)
  const edge = useRef<HTMLSpanElement>(null)
  const initial = useRef<Task | null>(null)
  const pointer = useRef<{
    id: number
    y: number
    clientY: number
    base: number
    grid: Element
    controller: AbortController
  } | null>(null)
  useLayoutEffect(() => () => pointer.current?.controller.abort(), [])
  const stored = task.durationUnit === 'minute' ? task.durationAmount : null
  const value = preview ?? stored ?? 30
  const minimum = Math.min(stored ?? 15, 15)
  const cancel = () => {
    const id = pointer.current?.id
    pointer.current?.controller.abort()
    pointer.current = null
    initial.current = null
    if (id !== undefined && edge.current?.hasPointerCapture(id)) edge.current.releasePointerCapture(id)
    setPreview(null)
  }
  useLayer(preview !== null, 'popover', cancel)
  useLayoutEffect(() => {
    const grip = edge.current
    if (grip && !pointer.current && document.activeElement === grip) {
      grip.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
    }
  }, [value])
  const finish = (next: number) => {
    const before = initial.current
    cancel()
    if (!before) return
    const { durationAmount, durationUnit, dueDatetime, dueDate } = before
    if (durationUnit === 'minute' && next === durationAmount) return
    void update({
      id: before.id, durationAmount: next, durationUnit: 'minute',
      expected: { durationAmount, durationUnit, dueDatetime, dueDate, projectId: before.projectId, isCompleted: false }
    })
  }
  const fromPointer = (drag: NonNullable<typeof pointer.current>): number => {
    const delta = (drag.clientY + drag.grid.scrollTop - drag.y) / scale
    return Math.abs(delta) < 4 ? drag.base : resizedDuration(drag.base, delta)
  }
  return (
    <span
      ref={edge}
      className={styles.resizeHandle}
      role="separator"
      aria-orientation="horizontal"
      aria-label={t('calendar.resizeDuration', { content: taskDisplayContent(task.content) })}
      aria-valuemin={minimum}
      aria-valuemax={1439}
      aria-valuenow={value}
      aria-valuetext={preview === null && stored === null ? t('dueDatePicker.noDuration') : formatDuration(value, 'minute')}
      tabIndex={0}
      onKeyDown={event => {
        if (event.ctrlKey || event.altKey || event.metaKey || pointer.current) return
        let next: number
        switch (event.key) {
          case 'ArrowDown': next = Math.min(1439, value + 15); break
          case 'ArrowUp': next = Math.max(minimum, value - 15); break
          case 'Home': next = minimum; break
          case 'End': next = 1439; break
          case 'Enter':
            event.preventDefault()
            if (preview !== null) finish(preview)
            return
          default: return
        }
        event.preventDefault()
        initial.current ??= task
        setPreview(next)
      }}
      onPointerDown={event => {
        if (event.button !== 0 || !event.isPrimary || pointer.current) return
        const grid = event.currentTarget.closest('[data-time-grid]')
        if (!grid) return
        event.stopPropagation()
        event.preventDefault()
        event.currentTarget.focus({ preventScroll: true })
        event.currentTarget.setPointerCapture(event.pointerId)
        initial.current ??= task
        const controller = new AbortController()
        const drag = {
          id: event.pointerId, y: event.clientY + grid.scrollTop, clientY: event.clientY, base: value, grid, controller
        }
        pointer.current = drag
        grid.addEventListener('scroll', () => setPreview(fromPointer(drag)), { signal: controller.signal })
        setPreview(value)
      }}
      onPointerMove={event => {
        const drag = pointer.current
        if (!drag || drag.id !== event.pointerId) return
        drag.clientY = event.clientY
        setPreview(fromPointer(drag))
      }}
      onPointerUp={event => {
        const drag = pointer.current
        if (!drag || drag.id !== event.pointerId) return
        drag.clientY = event.clientY
        const next = fromPointer(drag)
        if (next === drag.base) cancel()
        else finish(next)
      }}
      onPointerCancel={event => { if (event.pointerId === pointer.current?.id) cancel() }}
      onLostPointerCapture={event => { if (event.pointerId === pointer.current?.id) cancel() }}
      onBlur={cancel}
      onClick={event => event.stopPropagation()}
    />
  )
}

/**
 * The week's hours, as the original's calendar layout (plan E99): a 68 px
 * gutter with the hours, a line per hour, the timed tasks placed by their
 * time and duration (at least half an hour), a line at the current time;
 * it opens scrolled to the hour before now. A click on an hour adds a task
 * at that time, rounded to the closest quarter of an hour.
 */
function TimeGrid({
  days,
  slots,
  now,
  todayKey,
  timeFormat
}: {
  days: string[]
  slots: ReturnType<typeof timedSlots>[]
  now: Date
  todayKey: string
  timeFormat: '12' | '24'
}): React.JSX.Element {
  const t = useT()
  const scrollRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = scrollRef.current
    if (box) {
      // Labels are 20px high and centered on each hour. Even the scroll
      // limit at the bottom may intersect one of them.
      const target = Math.max(0, (now.getHours() - 1) * HOUR_HEIGHT - 10)
      const top = Math.min(target, box.scrollHeight - box.clientHeight)
      const line = Math.round(top / HOUR_HEIGHT) * HOUR_HEIGHT
      box.scrollTop = line > 0 && Math.abs(line - top) < 10 ? line - 10 : top
    }
    // Only when it opens: later ticks of the clock leave the scroll alone.
  }, [])
  const hours = Array.from({ length: 24 }, (_, hour) => hour)
  const label = (hour: number): string => formatClock(new Date(2000, 0, 1, hour, 0), timeFormat)
  const nowTop = (now.getHours() + now.getMinutes() / 60) * HOUR_HEIGHT
  return (
    // Focusable, so the keyboard can scroll the hours (axe: scrollable-region-focusable).
    <div ref={scrollRef} className={styles.timeGrid} data-time-grid="" tabIndex={0} role="region" aria-label={t('calendar.hours')}>
      <div className={styles.timeGridInner} style={{ height: 24 * HOUR_HEIGHT }}>
        <div className={styles.gutter} aria-hidden="true">
          {hours.map((hour) => (
            <span key={hour} className={styles.hourLabel} style={{ top: hour * HOUR_HEIGHT }}>
              {hour === 0 ? '' : label(hour)}
            </span>
          ))}
        </div>
        {days.map((key, index) => (
          <HourColumn
            key={key}
            dayKey={key}
            slots={slots[index]}
            timeFormat={timeFormat}
            nowTop={key === todayKey ? nowTop : null}
          />
        ))}
      </div>
    </div>
  )
}

/** The preview and the mutation consume the same measured drop time. */
function HourColumn({
  dayKey,
  slots,
  timeFormat,
  nowTop
}: {
  dayKey: string
  slots: ReturnType<typeof timedSlots>
  timeFormat: '12' | '24'
  nowTop: number | null
}): React.JSX.Element {
  const id = 'hour-day:' + dayKey
  const { setNodeRef, isOver } = useDroppable({ id, data: { dayKey } })
  const { collisions } = useDndContext()
  const target = collisions?.[0]
  const drop = target?.id === id && target.data?.dueDatetime ? new Date(target.data.dueDatetime) : null
  return (
    <div
      ref={setNodeRef}
      className={clsx(styles.hourColumn, isOver && styles.dayOver)}
      data-hour-day={dayKey}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const y = event.clientY - event.currentTarget.getBoundingClientRect().top
        addOn(dayKey, gridMinute(y))
      }}
    >
      {slots.map(({ task, minute, lane, lanes }) => {
        const top = minute * HOUR_HEIGHT / 60
        return (
          <div key={task.id} className={styles.timedSlot} style={{ top, '--lane': lane, '--lanes': lanes } as CSSProperties}>
            <TaskMenuArea task={task}>
              <CalendarChip task={task} timeFormat={timeFormat} week pxPerMinute={HOUR_HEIGHT / 60} />
            </TaskMenuArea>
          </div>
        )
      })}
      {drop ? (
        <span
          className={styles.dropTime}
          data-drop-time=""
          style={{ top: (drop.getHours() + drop.getMinutes() / 60) * HOUR_HEIGHT, ...target?.data?.marker }}
          aria-hidden="true"
        >
          {formatClock(drop, timeFormat)}
        </span>
      ) : null}
      {nowTop !== null ? <span className={styles.nowLine} style={{ top: nowTop }} aria-hidden="true" /> : null}
    </div>
  )
}
