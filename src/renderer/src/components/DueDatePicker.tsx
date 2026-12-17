import { useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import clsx from 'clsx'
import { Ban, CalendarArrowUp, CalendarCheck, CalendarDays, Clock, Repeat2, Sofa, Sun } from 'lucide-react'
import type { TaskEditBase } from '@shared/api'
import { addDays, formatDateKey, parseDateKey } from '@shared/date'
import { normalizeDuePatch, type DuePatch } from '@shared/due'
import { parsePickerDue } from '@shared/parser'
import { firstOccurrenceOnOrAfter, pastRecurrenceEnd, type RecurrenceMode } from '@shared/recurrence'
import { QUICK_SCHEDULES, quickScheduleDate } from '@shared/schedule'
import { isCalendarDay } from '../lib/calendarGrid'
import type { DurationUnit } from '@shared/types'
import { formatDue } from '../lib/format'
import type { Schedule } from '../lib/timeEditor'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { MonthScroller } from './MonthScroller'
import { Popover } from './Popover'
import { RecurrenceEditor } from './RecurrenceEditor'
import { RepeatMenu } from './RepeatMenu'
import { TimeEditor, type TimeEditorHandle } from './TimeEditor'
import styles from './DueDatePicker.module.css'

export type DueChange = DuePatch & {
  recurrence?: string | null
  recurrenceMode?: RecurrenceMode
  durationAmount?: number | null
  durationUnit?: DurationUnit | null
}

interface DueDatePickerProps {
  className?: string
  open: boolean
  onClose: () => void
  anchorRef: RefObject<HTMLElement | null>
  due: Schedule & {
    id?: string
    recurrence?: string | null
    recurrenceMode?: RecurrenceMode
    isCompleted?: boolean
  }
  now: Date
  startOfWeek: 'monday' | 'sunday'
  timeFormat: '12' | '24'
  onApply: (change: DueChange, expected?: TaskEditBase) => void | Promise<boolean>
  /** Deadlines and bulk moves change only the day. */
  dayOnly?: boolean
  scheduleDays?: boolean
  repeatLabel?: string
}

const SCHEDULE_ICONS = {
  today: [CalendarCheck, 'var(--date-today)'],
  tomorrow: [Sun, 'var(--date-tomorrow)'],
  later: [CalendarDays, 'var(--date-next-week)'],
  weekend: [Sofa, 'var(--blue)'],
  nextWeek: [CalendarArrowUp, 'var(--date-next-week)'],
  none: [Ban, 'var(--action-icon)']
} as const

const QUICK_LABELS = {
  today: 'dueDatePicker.quick.today',
  tomorrow: 'dueDatePicker.quick.tomorrow',
  later: 'dueDatePicker.quick.later',
  weekend: 'dueDatePicker.quick.thisWeekend',
  nextWeek: 'dueDatePicker.quick.nextWeek',
  none: 'dueDatePicker.quick.none'
} as const

/** Capture the schedule that was visible when this editing session opened.
 * A refresh may replace the live task while the user still has a draft. */
export function DueDatePicker(props: DueDatePickerProps): React.JSX.Element | null {
  return props.open ? <PickerSession key={props.due.id} {...props} /> : null
}

function PickerSession({
  className, onClose, anchorRef, due: current, now, startOfWeek, timeFormat, onApply,
  dayOnly = false, scheduleDays = false, repeatLabel
}: DueDatePickerProps): React.JSX.Element {
  const [due] = useState(current)
  const [editing, setEditing] = useState(false)
  const [repeat, setRepeat] = useState<'menu' | 'custom' | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const notify = useAppStore(state => state.notify)
  const [saving, setSaving] = useState(false)
  const editor = useRef<TimeEditorHandle>(null)
  const hour = useRef<HTMLButtonElement>(null)
  const mounted = useRef(false)
  useLayoutEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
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
  const fieldRef = useRef<HTMLInputElement>(null)
  const restore = useRef(false)
  useLayoutEffect(() => {
    if (!saving && restore.current) {
      restore.current = false
      if (repeat === 'menu') trigger.current?.focus()
      else if (editor.current) editor.current.focus()
      else fieldRef.current?.focus()
    }
  }, [saving, repeat])
  const later = formatDateKey(addDays(now, 2))
  const quick: (keyof typeof QUICK_LABELS)[] = [...QUICK_SCHEDULES]
  const weekday = startOfWeek === 'monday' ? (now.getDay() + 6) % 7 : now.getDay()
  if (due.dueDate === todayKey && !dateOnly && weekday < 5) quick.splice(2, 0, 'later')

  const parsed = useMemo(
    () => text.trim() ? parsePickerDue(text, {
      now, baseDate: due.dueDate, dateOnly, deadline: dayOnly,
      prefs: { dateFormat, nextWeekDay, weekendStartDay, startOfWeek }
    }) : null,
    [text, now, due.dueDate, dateOnly, dayOnly, dateFormat, nextWeekDay, weekendStartDay, startOfWeek]
  )
  const closeEditor = () => {
    onClose()
    // Wait for the dialog below to lose its inert attribute.
    window.setTimeout(() => {
      if (document.activeElement === document.body) anchorRef.current?.focus()
    }, 0)
  }
  const apply = (change: DueChange): void => {
    if (saving) return
    // A day change keeps the time. Check the resulting instant before saving.
    if (change.recurrence === undefined && due.recurrence &&
        (change.dueDate || change.dueDatetime) &&
        pastRecurrenceEnd(due.recurrence, {
          ...normalizeDuePatch(change, due),
          dueLocalTime: change.dueDatetime === undefined ? due.dueLocalTime : null
        })) {
      setPastEnd(true)
      if (editor.current) editor.current.focus()
      else {
        fieldRef.current?.focus()
        fieldRef.current?.scrollIntoView({ block: 'start' })
      }
      return
    }
    if (!Object.keys(change).length) {
      onClose()
      anchorRef.current?.focus()
      return
    }
    // Inline edits already carry their own snapshot to the outer Save.
    const expected: TaskEditBase | undefined = !due.id ? undefined : dayOnly ? {
      isCompleted: due.isCompleted, deadline: due.dueDate
    } : {
      isCompleted: due.isCompleted,
      dueDate: due.dueDate, dueDatetime: due.dueDatetime, dueString: due.dueString,
      recurrence: due.recurrence, recurrenceMode: due.recurrenceMode,
      ...(change.durationAmount === undefined && !(change.dueDatetime && due.durationUnit === 'minute') ? {} : {
        durationAmount: due.durationAmount, durationUnit: due.durationUnit
      })
    }
    const result = onApply(change, expected)
    const finish = repeat ? closeEditor : onClose
    if (!result) return finish()
    setSaving(true)
    void result.then(ok => {
      if (!mounted.current) return
      setSaving(false)
      if (ok) finish()
      else if (repeat !== 'custom') restore.current = true
    })
  }

  const applyRule = (recurrence: string | null, recurrenceMode: RecurrenceMode = 'due') => {
    if (recurrence === due.recurrence && recurrenceMode === due.recurrenceMode) return closeEditor()
    const first = recurrence && !due.dueDate ? firstOccurrenceOnOrAfter({ rrule: recurrence, now }) : null
    if (recurrence && !due.dueDate && !first) {
      notify(t('recurrenceEditor.invalid'))
      return
    }
    apply({ recurrence, recurrenceMode, dueString: null, ...(first ? { dueDate: first.dueDate } : {}) })
  }

  if (repeat === 'custom') {
    return (
      <RecurrenceEditor
        rule={due.recurrence ?? null}
        mode={due.recurrenceMode ?? 'due'}
        dueDate={due.dueDate}
        now={now}
        saving={saving}
        onClose={closeEditor}
        onApply={applyRule}
      />
    )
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

  const applyDay = (day: string | null): void => {
    if (!day) {
      apply(dateOnly ? { dueDate: null } : { dueDate: null, recurrence: null, recurrenceMode: 'due' })
    } else if (editor.current) {
      editor.current.save(day)
    } else {
      apply({ dueDate: day })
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

  const weekdayHint = new Intl.DateTimeFormat(t.language, { weekday: 'short' })

  return (
    <Popover
      open
      onClose={onClose}
      anchorRef={anchorRef}
      label={t(dayOnly ? 'dueDatePicker.deadlineLabel' : 'dueDatePicker.label')}
      className={clsx(styles.picker, className)}
    >
      <div className={styles.body} inert={saving} aria-busy={saving} onContextMenu={event => event.stopPropagation()}>
        <input
          ref={fieldRef}
          className={styles.text}
          value={text}
          onChange={(event) => {
            setPastEnd(false)
            setText(event.target.value)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault()
              event.stopPropagation()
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
          {pastEnd && !editing ? t('dueDatePicker.afterEnd') : preview}
        </div>

        <div className={styles.quick}>
          {quick.map((option) => {
            if (option === 'none' && !due.dueDate && !scheduleDays) return null
            if (option === 'today' && due.dueDate === todayKey) return null
            const [Icon, color] = SCHEDULE_ICONS[option]
            const day = option === 'later' ? later : quickScheduleDate(option, now, startOfWeek, schedulePrefs)
            if (day && !isCalendarDay(day)) return null
            return (
              <button
                key={option}
                data-schedule-day={day}
                type="button"
                className={styles.quickButton}
                onClick={() => applyDay(day)}
              >
                <Icon size={24} strokeWidth={1.5} color={color} aria-hidden />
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

        <MonthScroller selected={due.dueDate} today={todayKey} startOfWeek={startOfWeek} onPick={applyDay} />

        {!dateOnly && (
          <div className={styles.actions}>
            <button ref={hour} type="button" className={styles.action} aria-haspopup="dialog"
              aria-expanded={editing} aria-label={t('dueDatePicker.time')}
              onClick={() => { setPastEnd(false); setEditing(!editing) }}>
              <Clock size={16} aria-hidden />
              <span>{t('dueDatePicker.time')}</span>
            </button>
            {editing && (
              <TimeEditor
                ref={editor} anchor={hour} base={due} now={now} timeFormat={timeFormat}
                onApply={apply} pastEnd={pastEnd} onEdit={() => setPastEnd(false)}
                onCancel={() => { setEditing(false); setPastEnd(false); hour.current?.focus() }}
              />
            )}
            <button ref={trigger} type="button" className={styles.action} title={repeatLabel}
              aria-haspopup="menu" aria-expanded={repeat === 'menu'}
              onClick={() => {
                setEditing(false)
                setPastEnd(false)
                setRepeat(repeat ? null : 'menu')
              }}>
              <Repeat2 size={16} aria-hidden />
              <span>{repeatLabel ?? t('recurrenceEditor.field')}</span>
            </button>
            {repeat === 'menu' && (
              <RepeatMenu anchor={trigger} day={due.dueDate ?? todayKey} repeating={Boolean(due.recurrence)}
                onChoose={applyRule} onCustomize={() => setRepeat('custom')} onDismiss={() => setRepeat(null)} />
            )}
          </div>
        )}
      </div>
    </Popover>
  )
}
