import { useId, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref, type RefObject } from 'react'
import { formatDateKey } from '@shared/date'
import { DURATION_CHOICES, formatDuration } from '../lib/duration'
import {
  clockMinute, durationText, durationUntil, endText, minuteText, parseDuration, parseTime, quarterHours,
  startTime, timePatch, type Schedule, type TimeFormat
} from '../lib/timeEditor'
import { useAnchoredBox } from '../lib/useAnchoredBox'
import { useT } from '../lib/useT'
import type { DueChange } from './DueDatePicker'
import { SuggestionField, type Suggestion } from './SuggestionField'
import styles from './TimeEditor.module.css'

export interface TimeEditorHandle {
  save: (day?: string) => void
  focus: () => void
}

interface Props {
  ref: Ref<TimeEditorHandle>
  anchor: RefObject<HTMLButtonElement | null>
  base: Schedule
  now: Date
  timeFormat: TimeFormat
  onApply: (change: DueChange) => void
  pastEnd: boolean
  onEdit: () => void
  onCancel: () => void
}

export function TimeEditor({
  ref, anchor, base, now, timeFormat, onApply, pastEnd, onEdit, onCancel
}: Props): React.JSX.Element {
  const t = useT()
  const root = useRef<HTMLDivElement>(null)
  const warning = useId()
  const durationInput = useRef<HTMLInputElement>(null)
  const empty = t('dueDatePicker.noDuration')
  const initialDuration = durationText(base, empty)
  const [time, setTime] = useState(() => base.dueDatetime
    ? minuteText(clockMinute(new Date(base.dueDatetime)), timeFormat) : '')
  const [duration, setDuration] = useState<string | null>(() => base.durationAmount ? initialDuration : null)
  const length = duration ?? empty
  const [end, setEnd] = useState<string | null>(null)
  const [error, setError] = useState<'time' | 'end' | 'duration' | null>(null)

  const focus = () => root.current?.querySelector('input')?.focus()
  useAnchoredBox(anchor, root, 'bottom-center', true, true)
  useLayoutEffect(() => { focus() }, [])
  useLayoutEffect(() => {
    if (error) root.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus()
  }, [error])

  const minute = parseTime(time)
  const start = minute == null ? null : startTime(base, base.dueDate ?? formatDateKey(now), minute)
  const legacyDays = base.durationUnit === 'day' && length === initialDuration
  const minutes = parseDuration(length, empty)
  const parsedEnd = end === null ? null : parseTime(end)
  const until = start && parsedEnd != null ? durationUntil(start, parsedEnd) : parsedEnd
  const clockOption = (value: number): Suggestion => ({ value: minuteText(value, timeFormat) })
  const lengthOption = (value: number | null): Suggestion => ({ value: formatDuration(value, 'minute') || empty })
  const endOption = (date: Date, value: number): Suggestion => ({
    value: endText(date, value, timeFormat), hint: formatDuration(value, 'minute')
  })

  const changeTime = (value: string) => {
    onEdit()
    setError(null)
    setTime(value)
    setEnd(null)
  }
  const changeLength = (value: string) => {
    setError(null)
    onEdit()
    setDuration(value === empty ? null : value)
    setEnd(null)
  }

  // A click on a day while the clock is being edited uses exactly the same
  // validation and single write as Save. An unchanged legacy day count is kept.
  const save = (day?: string) => {
    if (minute === undefined) return setError('time')
    if (minutes === undefined && !legacyDays) return setError('duration')
    const date = day && minute != null ? startTime(base, day, minute) : start
    const amount = date && end !== null
      ? parsedEnd == null ? parsedEnd : durationUntil(date, parsedEnd)
      : minutes
    if (amount === undefined && !legacyDays) return setError('end')
    onApply(timePatch(base, date, amount, day, minute))
  }
  useImperativeHandle(ref, () => ({ save, focus }))

  const keyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing || event.defaultPrevented) return
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      // This nested dialog also runs inside the React tree of quick add.
      event.preventDefault()
      event.stopPropagation()
      save()
    } else if (event.key === 'Tab') {
      const fields = event.currentTarget.querySelectorAll<HTMLElement>('input, button')
      const first = fields[0]
      const last = fields[fields.length - 1]
      if (event.target === (event.shiftKey ? first : last)) {
        event.preventDefault()
        const next = event.shiftKey ? last : first
        next.focus()
      }
    }
  }

  return (
    <div ref={root} role="dialog" aria-label={t('dueDatePicker.timeEditor')}
      className={styles.editor} onKeyDown={keyDown}>
      <div className={styles.fields}>
        <span>{t('dueDatePicker.time')}</span>
        <div className={styles.clocks}>
          <SuggestionField
            label={t('dueDatePicker.time')}
            value={time}
            options={quarterHours(now).map(clockOption)}
            suggestion={minute != null ? clockOption(minute) : undefined}
            onType={changeTime}
            onPick={item => changeTime(item.value)}
            invalid={error === 'time'}
            describedBy={warning}
          />
          {start && minutes ? (
            <>
              <span aria-hidden="true">–</span>
              <SuggestionField
                label={t('dueDatePicker.end')}
                value={end ?? endText(start, minutes, timeFormat)}
                options={DURATION_CHOICES.map(value => endOption(start, value))}
                suggestion={until === undefined ? undefined : until ? endOption(start, until) : { value: '' }}
                onType={value => { onEdit(); setEnd(value); setError(null) }}
                onPick={item => {
                  changeLength(item.hint ?? empty)
                  if (!item.hint) durationInput.current?.focus()
                }}
                invalid={error === 'end'}
                describedBy={warning}
              />
            </>
          ) : null}
        </div>
        <span>{t('dueDatePicker.duration')}</span>
        <SuggestionField
          inputRef={durationInput}
          label={t('dueDatePicker.duration')}
          value={length}
          options={[null, ...DURATION_CHOICES].map(lengthOption)}
          suggestion={minutes === undefined ? undefined : lengthOption(minutes)}
          onType={changeLength}
          onPick={item => changeLength(item.value)}
          clear={length && length !== empty ? { label: t('dueDatePicker.clearDuration'), value: empty } : undefined}
          invalid={error === 'duration'}
          describedBy={warning}
        />
        {start && (
          <>
            <div className={styles.divider} />
            <span className={styles.zoneLabel}>{t('dueDatePicker.zone')}</span>
            <span className={styles.zone}>{t('dueDatePicker.floating')}</span>
          </>
        )}
      </div>
      {pastEnd && <div role="alert" className={styles.warning}>{t('dueDatePicker.afterEnd')}</div>}
      {error && (
        <div role="alert" id={warning} className={styles.warning}>
          {t(error === 'duration' ? 'dueDatePicker.invalidDuration' : 'dueDatePicker.invalidTime')}
        </div>
      )}
      <div className={styles.actions}>
        <button type="button" onClick={() => save()}>{t('common.save')}</button>
        <button type="button" onClick={onCancel}>{t('common.cancel')}</button>
      </div>
    </div>
  )
}
