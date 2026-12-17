import { useId, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { CalendarClock, X } from 'lucide-react'
import type { NewReminder } from '@shared/api'
import { formatDateKey, pad2, parseDateKey } from '@shared/date'
import { parsePickerDue } from '@shared/parser'
import { RELATIVE_REMINDER_MINUTES, relativeRemindAt } from '@shared/reminders'
import type { Task } from '@shared/types'
import { formatRelativeReminder, formatReminder } from '../lib/reminders'
import { clockMinute, minuteText, type TimeFormat } from '../lib/timeEditor'
import { useSubmission } from '../lib/useSubmission'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { ChoiceField } from './ChoiceField'
import { Popover } from './Popover'
import { SuggestionField, type Suggestion } from './SuggestionField'
import styles from './ReminderPicker.module.css'

type ReminderTarget = Pick<Task, 'dueDate' | 'dueDatetime'> & { id?: string }
type Mode = 'at' | 'before'

interface ReminderPickerProps {
  task: ReminderTarget
  open: boolean
  existing?: (NewReminder | { remindAt: string; relativeMinutes: number | null; source: string })[]
  onClose: () => void
  anchorRef: RefObject<HTMLElement | null>
  reminderFocusRef?: RefObject<HTMLButtonElement | null>
  onAdd: (reminder: NewReminder, base: ReminderTarget) => boolean | Promise<boolean>
  children?: ReactNode
}

/** Never reuse the unconfirmed time of an earlier opening. */
export function ReminderPicker(props: ReminderPickerProps): React.JSX.Element | null {
  return props.open ? <ReminderSession key={props.task.id} {...props} /> : null
}

function ReminderSession({
  task: current, existing = [], onClose, anchorRef, reminderFocusRef, onAdd, children
}: ReminderPickerProps): React.JSX.Element {
  const t = useT()
  const settings = useAppStore(state => state.settings)
  const [task] = useState(current)
  const [now] = useState(() => new Date())
  const [draft, setDraft] = useState<{ text: string; instant?: string }>(() => defaultReminderValue(task, now))
  const value = draft.text
  const [mode, setMode] = useState<Mode>('at')
  const [minutes, setMinutes] = useState(30)
  const restore = useRef<HTMLElement | null>(null)
  const { busy: pending, run } = useSubmission(task.id, restore)
  const id = useId()
  const at = useRef<HTMLButtonElement>(null)
  const before = useRef<HTMLButtonElement>(null)
  const options = useMemo(() => alarmTimes(task.dueDate, now, settings.timeFormat), [task.dueDate, now, settings.timeFormat])
  const fixed = useMemo(() => {
    if (draft.instant) return draft.instant
    const input = value.trim()
    if (!input) return null
    if (/^\d{4}-\d{2}-\d{2}T/i.test(input)) {
      const date = new Date(input)
      return Number.isFinite(date.getTime()) && dateInputValue(date) === input ? date.toISOString() : null
    }
    const parsed = parsePickerDue(input, { now, baseDate: task.dueDate, prefs: settings })
    return parsed && !parsed.recurrence ? parsed.dueDatetime : null
  }, [value, draft.instant, now, settings, task.dueDate])
  const instant = mode === 'at' ? fixed : task.dueDatetime ? relativeRemindAt(task.dueDatetime, minutes) : null
  const missing = mode === 'before' && !task.dueDatetime
  const invalid = mode === 'at' && Boolean(value.trim()) && !instant
  const preview = instant ? formatReminder(instant, settings.timeFormat) : ''
  const duplicate = instant && existing.some(item => {
    if ('source' in item && item.source !== 'manual') return false
    return mode === 'before'
      ? 'relativeMinutes' in item && item.relativeMinutes === minutes
      : 'remindAt' in item && (!('relativeMinutes' in item) || item.relativeMinutes === null) && item.remindAt === instant
  })
  const add = (): void => {
    if (!instant || duplicate) return
    const input: NewReminder = mode === 'before' ? { relativeMinutes: minutes } : { remindAt: instant }
    restore.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    void run(async () => await onAdd(input, task) ? true : null, () => {
      setDraft(defaultReminderValue(task, new Date()))
      if (mode === 'before') restore.current = before.current
      else restore.current = (reminderFocusRef ?? at).current
    })
  }
  const close = () => {
    onClose()
    anchorRef.current?.focus()
  }
  return (
    <Popover open onClose={onClose} anchorRef={anchorRef} label={t('reminders.label')}
      placement="bottom-end" className={styles.picker}>
      <h2>{t('reminders.label')}</h2>
      <div className={styles.tabs} role="tablist" aria-label={t('reminders.modeGroup')}>
        {(['at', 'before'] as const).map(item => (
          <button key={item} type="button" role="tab" aria-selected={mode === item}
            aria-controls={id} id={id + item} tabIndex={mode === item ? 0 : -1}
            disabled={pending} ref={item === 'at' ? reminderFocusRef ?? at : before}
            onClick={() => setMode(item)}
            onKeyDown={event => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
              event.preventDefault()
              event.stopPropagation()
              const next = event.key === 'Home' || (event.key !== 'End' && mode === 'before') ? 'at' : 'before'
              setMode(next)
              const target = next === 'at' ? reminderFocusRef ?? at : before
              target.current?.focus()
            }}>
            {t(item === 'at' ? 'reminders.modeAt' : 'reminders.modeBefore')}
          </button>
        ))}
      </div>
      <div id={id} role="tabpanel" aria-labelledby={id + mode} className={styles.panel}>
        {missing ? <p>{t('reminders.needsTime')}</p> : (
          <>
            {mode === 'at' ? (
              <div className={styles.date}>
                <CalendarClock size={20} strokeWidth={1.5} aria-hidden />
                <SuggestionField label={t('reminders.dateLabel')} value={value} invalid={invalid} describedBy={id + 'preview'}
                  disabled={pending} options={options} suggestion={instant ? { value: preview, instant } : undefined}
                  onType={text => setDraft({ text })}
                  onPick={option => { if (option.instant) setDraft(alarmDraft(new Date(option.instant))) }}
                  onConfirm={add} />
              </div>
            ) : (
              <ChoiceField disabled={pending} label={t('reminders.before')} value={minutes} onChange={setMinutes}
                options={RELATIVE_REMINDER_MINUTES.map(value => ({ value, label: formatRelativeReminder(value, t) }))} />
            )}
            <p>{t(mode === 'at' ? 'reminders.hint' : 'reminders.leadHint')}</p>
            <div id={id + 'preview'} aria-live="polite" data-invalid={invalid || undefined}>
              {invalid ? t('taskPanel.invalidReminderDate') : duplicate ? t('reminders.alreadyAdded') : preview}
            </div>
          </>
        )}
      </div>
      <div className={styles.actions}>
        <button type="button" onClick={close}>{t('common.cancel')}</button>
        <button type="button" onClick={add} disabled={pending || !instant || Boolean(duplicate)}>{t('reminders.add')}</button>
      </div>
      {children}
    </Popover>
  )
}

/** Choices staged in the quick add draft can still be removed individually. */
export function PendingAlarms({ reminders, remove }: {
  reminders: NewReminder[]
  remove: (index: number) => void
}): React.JSX.Element | null {
  const t = useT()
  const timeFormat = useAppStore(state => state.settings.timeFormat)
  if (!reminders.length) return null
  return (
    <ul className={styles.staged}>
      {reminders.map((item, index) => (
        <li key={index}>
          {'relativeMinutes' in item
            ? formatRelativeReminder(item.relativeMinutes, t)
            : formatReminder(item.remindAt, timeFormat)}
          <button type="button" aria-label={t('reminders.remove')} onClick={() => remove(index)}>
            <X size={16} aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  )
}

function alarmTimes(day: string | null, now: Date, format: TimeFormat): Suggestion[] {
  const future = Boolean(day && day > formatDateKey(now))
  const start = future && day ? parseDateKey(day) : now
  const minute = future ? 0 : (Math.floor(clockMinute(start) / 15) + 1) * 15
  const options: Suggestion[] = []
  for (let index = 0; index < 50; index++) {
    const date = new Date(start)
    const target = minute + (index < 4 ? index * 15 : 60 + (index - 4) * 30)
    date.setHours(0, target, 0, 0)
    // Omit civil times in the daylight saving gap instead of listing them twice.
    if (clockMinute(date) === target % 1440) {
      options.push({ value: minuteText(clockMinute(date), format), instant: date.toISOString() })
    }
  }
  return options
}

function alarmDraft(date: Date): { text: string; instant: string } {
  // Formatting the second occurrence of a repeated hour loses its offset.
  return { text: dateInputValue(date), instant: date.toISOString() }
}

function defaultReminderValue(task: ReminderTarget, now: Date): { text: string; instant: string } {
  let candidate: Date | null = null
  if (task.dueDatetime) {
    const date = new Date(task.dueDatetime)
    if (!Number.isNaN(date.getTime())) candidate = date
  } else if (task.dueDate) {
    candidate = parseDateKey(task.dueDate)
    candidate.setHours(9, 0, 0, 0)
  }

  if (candidate && candidate > now) {
    return alarmDraft(candidate)
  }

  const date = new Date(now)
  date.setMinutes(0, 0, 0)
  date.setHours(date.getHours() + 1)
  return alarmDraft(date)
}

function dateInputValue(date: Date): string {
  return `${formatDateKey(date)}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}
