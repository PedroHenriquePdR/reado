import { useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react'
import clsx from 'clsx'
import { ChevronLeft, ChevronRight, Repeat2 } from 'lucide-react'
import { formatDateKey, parseDateKey } from '@shared/date'
import type { DueFields, DuePatch } from '@shared/due'
import { parseDue } from '@shared/parser'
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
  /** Plan E43b: minutes; null removes the duration. */
  durationAmount?: number | null
  durationUnit?: DurationUnit | null
}

interface DueDatePickerProps {
  open: boolean
  onClose: () => void
  anchorRef: RefObject<HTMLElement | null>
  due: DueFields
  now: Date
  startOfWeek: 'monday' | 'sunday'
  timeFormat: '12' | '24'
  onApply: (change: DueChange) => void
  /**
   * The deadline (plan E42b): a day only, no time and no repetition; the
   * labels speak of the deadline.
   */
  dayOnly?: boolean
  /** The task's duration, shown next to the time (plan E43b). */
  duration?: { amount: number | null; unit: DurationUnit | null }
  /**
   * "Repetir" at the foot, as the original's date picker (plan E61): the
   * caller opens its repetition editor; the text says the current rule.
   */
  repeat?: { label: string; onOpen: () => void }
}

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
  open,
  onClose,
  anchorRef,
  due,
  now,
  startOfWeek,
  timeFormat,
  onApply,
  dayOnly = false,
  repeat,
  duration
}: DueDatePickerProps): React.JSX.Element | null {
  // "Próxima semana" and "Fim de semana" of the preferences (plan E50b).
  const nextWeekDay = useAppStore((state) => state.settings.nextWeekDay)
  const weekendStartDay = useAppStore((state) => state.settings.weekendStartDay)
  const schedulePrefs = { nextWeekDay, weekendStartDay }
  const t = useT()
  const previewId = useId()
  const todayKey = formatDateKey(now)
  const [text, setText] = useState('')
  const [focusDay, setFocusDay] = useState(due.dueDate ?? todayKey)
  const [time, setTime] = useState(timeValue(due.dueDatetime))
  const gridRef = useRef<HTMLDivElement | null>(null)
  const weekStartsOn = startOfWeek === 'sunday' ? 0 : 1

  useEffect(() => {
    if (!open) return
    setText('')
    setFocusDay(due.dueDate ?? todayKey)
    setTime(timeValue(due.dueDatetime))
  }, [open, due.dueDate, due.dueDatetime, todayKey])

  const parsed = useMemo(
    () => (text.trim() ? parseDue(text, { now, baseDate: due.dueDate }) : null),
    [text, now, due.dueDate]
  )
  const shown = parseDateKey(focusDay)
  const weeks = useMemo(
    () => monthGrid(shown.getFullYear(), shown.getMonth(), weekStartsOn),
    [shown.getFullYear(), shown.getMonth(), weekStartsOn]
  )
  const weekdays = useMemo(() => weekdayNames(weekStartsOn, t.language), [weekStartsOn, t.language])

  const apply = (change: DueChange): void => {
    onApply(change)
    onClose()
  }

  const applyText = (): void => {
    if (!parsed) return
    if (parsed.clear) {
      apply({ dueDate: null })
    } else if (dayOnly && parsed.dueDate) {
      // A deadline keeps only the day of what was typed.
      apply({ dueDate: parsed.dueDate })
    } else if (parsed.dueDate) {
      apply({
        dueDate: parsed.dueDate,
        dueDatetime: parsed.dueDatetime,
        dueString: text.trim(),
        recurrence: parsed.recurrence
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
      apply({ dueDate: null })
    } else if (!dayOnly && time !== timeValue(due.dueDatetime)) {
      apply({ dueDate: dayKey, dueDatetime: time ? atTime(dayKey, time) : null })
    } else {
      apply({ dueDate: dayKey })
    }
  }

  const preview = !parsed
    ? null
    : parsed.clear
      ? t('dueDatePicker.clears')
      : parsed.dueDate
        ? [
            formatDue({ ...parsed, isCompleted: false }, now, timeFormat),
            parsed.recurrence ? t('dueDatePicker.repeats') : null
          ]
            .filter(Boolean)
            .join(' · ')
        : t('dueDatePicker.notUnderstood')

  const moveFocus = (next: string): void => {
    setFocusDay(next)
    // After React renders the (maybe new) month.
    window.requestAnimationFrame(() =>
      gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${next}"]`)?.focus()
    )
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
      className={styles.picker}
    >
      <input
        className={styles.text}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            applyText()
          }
        }}
        placeholder={t('dueDatePicker.placeholder')}
        aria-label={t('dueDatePicker.inputLabel')}
        aria-describedby={previewId}
        spellCheck={false}
      />
      <div id={previewId} className={styles.preview} aria-live="polite">
        {preview}
      </div>

      <div className={styles.quick}>
        {QUICK_SCHEDULES.map((option) => {
          const day = quickScheduleDate(option, now, startOfWeek, schedulePrefs)
          return (
            <button
              key={option}
              type="button"
              className={styles.quickButton}
              onClick={() => applyDay(day)}
            >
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
              {date.getDate()}
            </button>
          )
        })}
      </div>

      {/* A deadline has no time (plan E42a). */}
      <div className={styles.timeRow} hidden={dayOnly}>
        <label className={styles.timeLabel}>
          {t('dueDatePicker.time')}
          <input
            type="time"
            className={styles.time}
            value={time}
            onChange={(event) => setTime(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                applyTime(time)
              }
            }}
          />
        </label>
        {due.dueDatetime ? (
          <button type="button" className={styles.removeTime} onClick={() => applyTime('')}>
            {t('dueDatePicker.removeTime')}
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
      {repeat && !dayOnly ? (
        <button
          type="button"
          className={styles.repeatButton}
          onClick={() => {
            onClose()
            repeat.onOpen()
          }}
        >
          <Repeat2 size={14} aria-hidden />
          {repeat.label}
        </button>
      ) : null}
    </Popover>
  )
}
