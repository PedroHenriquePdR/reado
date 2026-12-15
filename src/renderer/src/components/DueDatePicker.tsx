import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import clsx from 'clsx'
import { Ban, CalendarArrowUp, CalendarCheck, ChevronLeft, ChevronRight, Circle, Repeat2, Sofa, Sun, X } from 'lucide-react'
import { formatDateKey, parseDateKey } from '@shared/date'
import { normalizeDuePatch, type DueFields, type DuePatch } from '@shared/due'
import { parsePickerDue } from '@shared/parser'
import { pastRecurrenceEnd, type RecurrenceMode } from '@shared/recurrence'
import { QUICK_SCHEDULES, quickScheduleDate } from '@shared/schedule'
import { monthGrid, shiftDay, shiftMonth, weekdayNames } from '../lib/calendarGrid'
import { formatDue } from '../lib/format'
import { useT } from '../lib/useT'
import { Popover } from './Popover'
import { useAppStore } from '../store/appStore'
import styles from './DueDatePicker.module.css'
import type { DurationUnit } from '@shared/types'
import { DURATION_CHOICES, formatDuration } from '../lib/duration'

/** A due change from the picker; `recurrence` only when typed text replaces it. */
export type DueChange = DuePatch & {
  recurrence?: string | null
  recurrenceMode?: RecurrenceMode
  /** Plan E43b: minutes; null removes the duration. */
  durationAmount?: number | null
  durationUnit?: DurationUnit | null
}

interface DueDatePickerProps {
  className?: string
  open: boolean
  onClose: () => void
  anchorRef: RefObject<HTMLElement | null>
  due: DueFields & { recurrence?: string | null; dueLocalTime?: string | null }
  now: Date
  startOfWeek: 'monday' | 'sunday'
  timeFormat: '12' | '24'
  onApply: (change: DueChange) => void
  /**
   * The deadline (plan E42b): a day only, no time and no repetition; the
   * labels speak of the deadline.
   */
  dayOnly?: boolean
  /** A bulk move changes only the day, retaining the time of each task. */
  scheduleDays?: boolean
  /** The task's duration, shown next to the time (plan E43b). */
  duration?: { amount: number | null; unit: DurationUnit | null }
  /**
   * "Repetir" at the foot, as the original's date picker (plan E61): the
   * caller opens its repetition editor; the text says the current rule.
   */
  repeat?: { label: string; onOpen: () => void }
}

const SCHEDULE_ICONS = {
  today: [CalendarCheck, 'var(--due-today, #058527)'],
  tomorrow: [Sun, 'var(--due-tomorrow, #eb8909)'],
  weekend: [Sofa, 'var(--due-week, #246fe0)'],
  nextWeek: [CalendarArrowUp, 'var(--due-next, #692ec2)'],
  none: [Ban, 'var(--text-muted)']
} as const

const QUICK_LABELS = {
  today: 'dueDatePicker.quick.today',
  tomorrow: 'dueDatePicker.quick.tomorrow',
  weekend: 'dueDatePicker.quick.weekend',
  nextWeek: 'dueDatePicker.quick.nextWeek',
  none: 'dueDatePicker.quick.none'
} as const

function timeValue(dueDatetime: string | null): string {
  if (!dueDatetime) return ''
  const date = new Date(dueDatetime)
  if (Number.isNaN(date.getTime())) return ''
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/**
 * Date picker of a task (plan E13b): typed text with a preview ("amanhã
 * 15h", "toda segunda", "sem data"), quick options, a month grid moved with
 * the arrow keys and the time. Picking a day keeps the time and the
 * recurrence; typed text replaces the whole due date.
 */
export function DueDatePicker({
  className,
  open,
  onClose,
  anchorRef,
  due,
  now,
  startOfWeek,
  timeFormat,
  onApply,
  dayOnly = false,
  scheduleDays = false,
  repeat,
  duration
}: DueDatePickerProps): React.JSX.Element | null {
  // "Próxima semana" and "Fim de semana" of the preferences (plan E50b).
  const nextWeekDay = useAppStore((state) => state.settings.nextWeekDay)
  const weekendStartDay = useAppStore((state) => state.settings.weekendStartDay)
  const schedulePrefs = { nextWeekDay, weekendStartDay }
  const dateFormat = useAppStore((state) => state.settings.dateFormat)
  const dateOnly = dayOnly || scheduleDays
  const t = useT()
  const previewId = useId()
  const todayKey = formatDateKey(now)
  const [text, setText] = useState('')
  const [pastEnd, setPastEnd] = useState(false)
  const [focusDay, setFocusDay] = useState(due.dueDate ?? todayKey)
  const [time, setTime] = useState(timeValue(due.dueDatetime))
  const gridRef = useRef<HTMLDivElement | null>(null)
  const fieldRef = useRef<HTMLInputElement>(null)
  const pendingFocus = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (pendingFocus.current === null) return
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${pendingFocus.current}"]`)?.focus()
    pendingFocus.current = null
  })
  const weekStartsOn = startOfWeek === 'sunday' ? 0 : 1

  useEffect(() => {
    if (!open) return
    setText('')
    setPastEnd(false)
    setFocusDay(due.dueDate ?? todayKey)
    setTime(timeValue(due.dueDatetime))
  }, [open, due.dueDate, due.dueDatetime, todayKey])

  const parsed = useMemo(
    () => text.trim() ? parsePickerDue(text, {
      now, baseDate: due.dueDate, dateOnly, deadline: dayOnly,
      prefs: { dateFormat, nextWeekDay, weekendStartDay, startOfWeek }
    }) : null,
    [text, now, due.dueDate, dateOnly, dayOnly, dateFormat, nextWeekDay, weekendStartDay, startOfWeek]
  )
  const shown = parseDateKey(focusDay)
  const weeks = useMemo(
    () => monthGrid(shown.getFullYear(), shown.getMonth(), weekStartsOn),
    [shown.getFullYear(), shown.getMonth(), weekStartsOn]
  )
  const weekdays = useMemo(() => weekdayNames(weekStartsOn, t.language), [weekStartsOn, t.language])

  const apply = (change: DueChange): void => {
    // A day change keeps the time. Check the resulting instant before saving.
    if (change.recurrence === undefined && due.recurrence &&
        (change.dueDate || change.dueDatetime) &&
        pastRecurrenceEnd(due.recurrence, {
          ...normalizeDuePatch(change, due),
          dueLocalTime: change.dueDatetime === undefined ? due.dueLocalTime : null
        })) {
      setPastEnd(true)
      fieldRef.current?.focus()
      fieldRef.current?.scrollIntoView({ block: 'start' })
      return
    }
    onApply(change)
    onClose()
  }

  const applyText = (): void => {
    if (!parsed) return
    if (parsed.clear) {
      apply(dateOnly ? { dueDate: null } : { dueDate: null, recurrence: null, recurrenceMode: 'due' })
    } else if (dateOnly && parsed.dueDate) {
      apply({ dueDate: parsed.dueDate })
    } else if (parsed.dueDate) {
      apply({
        dueDate: parsed.dueDate,
        dueDatetime: parsed.dueDatetime,
        dueString: text.trim(),
        recurrence: parsed.recurrence,
        recurrenceMode: parsed.recurrenceMode
      })
    }
  }

  const atTime = (dayKey: string, value: string): string => {
    const [hours, minutes] = value.split(':').map(Number)
    const day = parseDateKey(dayKey)
    day.setHours(hours, minutes, 0, 0)
    return day.toISOString()
  }

  /** Enter in the time field: the current day (or today) at that time. */
  const applyTime = (value: string): void => {
    if (!value) {
      apply({ dueDatetime: null })
      return
    }
    const dayKey = due.dueDate ?? todayKey
    apply({ dueDate: dayKey, dueDatetime: atTime(dayKey, value) })
  }

  /** A day from the grid or a quick option; a time edited meanwhile goes with it. */
  const applyDay = (dayKey: string | null): void => {
    if (!dayKey) {
      apply(dateOnly ? { dueDate: null } : { dueDate: null, recurrence: null, recurrenceMode: 'due' })
    } else if (!dateOnly && time !== timeValue(due.dueDatetime)) {
      apply({ dueDate: dayKey, dueDatetime: time ? atTime(dayKey, time) : null })
    } else {
      apply({ dueDate: dayKey })
    }
  }

  const invalid = Boolean(text.trim()) && !parsed
  const preview = !parsed
    ? invalid ? t('dueDatePicker.notUnderstood') : null
    : parsed.clear
      ? t(dayOnly ? 'dueDatePicker.clearsDeadline' : 'dueDatePicker.clears')
      : parsed.dueDate
        ? [
            formatDue({ ...parsed, isCompleted: false }, now, timeFormat),
            parsed.recurrence ? t('dueDatePicker.repeats') : null
          ]
            .filter(Boolean)
            .join(' · ')
        : t('dueDatePicker.notUnderstood')

  const moveFocus = (next: string): void => {
    pendingFocus.current = next
    setFocusDay(next)
  }

  const onGridKeyDown = (event: React.KeyboardEvent): void => {
    const steps: Record<string, () => string> = {
      ArrowLeft: () => shiftDay(focusDay, -1),
      ArrowRight: () => shiftDay(focusDay, 1),
      ArrowUp: () => shiftDay(focusDay, -7),
      ArrowDown: () => shiftDay(focusDay, 7),
      PageUp: () => shiftMonth(focusDay, -1),
      PageDown: () => shiftMonth(focusDay, 1)
    }
    const step = steps[event.key]
    if (!step) return
    event.preventDefault()
    moveFocus(step())
  }

  const monthTitle = new Intl.DateTimeFormat(t.language, { month: 'long', year: 'numeric' }).format(
    shown
  )
  const dayLabel = new Intl.DateTimeFormat(t.language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })
  const weekdayHint = new Intl.DateTimeFormat(t.language, { weekday: 'short' })

  return (
    <Popover
      open={open}
      onClose={onClose}
      anchorRef={anchorRef}
      label={t(dayOnly ? 'dueDatePicker.deadlineLabel' : 'dueDatePicker.label')}
      className={clsx(styles.picker, className)}
    >
      <input
        ref={fieldRef}
        className={styles.text}
        value={text}
        onChange={(event) => {
          setPastEnd(false)
          setText(event.target.value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            applyText()
          }
        }}
        placeholder={t('dueDatePicker.placeholder')}
        aria-label={t('dueDatePicker.inputLabel')}
        aria-describedby={previewId}
        aria-invalid={pastEnd || invalid || undefined}
        spellCheck={false}
      />
      <div id={previewId} className={styles.preview} aria-live="polite">
        {pastEnd ? t('dueDatePicker.afterEnd') : preview}
      </div>

      <div className={styles.quick}>
        {QUICK_SCHEDULES.map((option) => {
          if (option === 'none' && !due.dueDate && !scheduleDays) return null
          if (option === 'today' && due.dueDate === todayKey) return null
          const [Icon, color] = SCHEDULE_ICONS[option]
          const day = quickScheduleDate(option, now, startOfWeek, schedulePrefs)
          return (
            <button
              key={option}
              type="button"
              className={styles.quickButton}
              onClick={() => applyDay(day)}
            >
              <Icon size={20} strokeWidth={1.5} color={color} aria-hidden />
              <span>{t(dayOnly && option === 'none' ? 'dueDatePicker.noDeadline' : QUICK_LABELS[option])}</span>
              {day ? (
                <span className={styles.quickHint}>
                  {weekdayHint.format(parseDateKey(day)).replace('.', '')}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      <div className={styles.monthHeader}>
        <span className={styles.monthTitle}>{monthTitle}</span>
        <button
          type="button"
          className={styles.monthButton}
          onClick={() => setFocusDay(shiftMonth(focusDay, -1))}
          aria-label={t('dueDatePicker.previousMonth')}
        >
          <ChevronLeft size={15} />
        </button>
        <button
          type="button"
          className={styles.monthButton}
          disabled={focusDay.slice(0, 7) === todayKey.slice(0, 7)}
          onClick={() => moveFocus(todayKey)}
          aria-label={t('dueDatePicker.currentMonth')}
          title={t('dueDatePicker.currentMonth')}
        >
          <Circle size={12} aria-hidden />
        </button>
        <button
          type="button"
          className={styles.monthButton}
          onClick={() => setFocusDay(shiftMonth(focusDay, 1))}
          aria-label={t('dueDatePicker.nextMonth')}
        >
          <ChevronRight size={15} />
        </button>
      </div>
      <div ref={gridRef} className={styles.grid} role="group" aria-label={monthTitle} onKeyDown={onGridKeyDown}>
        {weekdays.map((name) => (
          <span key={name} className={styles.weekday} aria-hidden="true">
            {name}
          </span>
        ))}
        {weeks.flat().map((day) => {
          const date = parseDateKey(day)
          return (
            <button
              key={day}
              type="button"
              data-day={day}
              tabIndex={day === focusDay ? 0 : -1}
              className={clsx(
                styles.day,
                date.getMonth() !== shown.getMonth() && styles.outside,
                day === todayKey && styles.today
              )}
              aria-label={dayLabel.format(date)}
              aria-pressed={day === due.dueDate}
              onClick={() => applyDay(day)}
            >
              <span>{date.getDate()}</span>
            </button>
          )
        })}
      </div>

      <div className={styles.timeRow} hidden={dateOnly}>
        <label className={styles.timeLabel}>
          {t('dueDatePicker.time')}
          <input
            type="time"
            className={styles.time}
            value={time}
            onChange={(event) => {
              setPastEnd(false)
              setTime(event.target.value)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                applyTime(time)
              }
            }}
          />
        </label>
        {due.dueDatetime ? (
          <button
            type="button"
            className={styles.removeTime}
            aria-label={t('dueDatePicker.removeTime')}
            title={t('dueDatePicker.removeTime')}
            onClick={() => applyTime('')}
          >
            <X size={16} aria-hidden />
          </button>
        ) : null}
        {duration ? (
          // The duration, with or without a date or time, as in the original (plan E43b).
          <label className={styles.timeLabel}>
            {t('dueDatePicker.duration')}
            <select
              className={styles.time}
              value={duration.unit === 'minute' && duration.amount ? String(duration.amount) : ''}
              onChange={(event) => {
                const amount = Number(event.target.value)
                onApply(amount ? { durationAmount: amount, durationUnit: 'minute' } : { durationAmount: null, durationUnit: null })
              }}
            >
              <option value="">{t('dueDatePicker.noDuration')}</option>
              {[...new Set([...(duration.unit === 'minute' && duration.amount ? [duration.amount] : []), ...DURATION_CHOICES])]
                .sort((a, b) => a - b)
                .map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {formatDuration(minutes, 'minute')}
                  </option>
                ))}
            </select>
          </label>
        ) : null}
      </div>
      {repeat && !dateOnly ? (
        <button
          type="button"
          className={styles.repeatButton}
          title={repeat.label}
          onClick={repeat.onOpen}
        >
          <Repeat2 size={14} aria-hidden />
          <span>{repeat.label}</span>
        </button>
      ) : null}
    </Popover>
  )
}
