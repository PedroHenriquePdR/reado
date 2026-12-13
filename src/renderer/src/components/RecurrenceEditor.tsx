import { useEffect, useId, useMemo, useState, type RefObject } from 'react'
import { formatDateKey, parseDateKey } from '@shared/date'
import type { RecurrenceMode } from '@shared/recurrence'
import {
  defaultSpec,
  describeSpec,
  previewDates,
  rruleToSpec,
  specToRRule,
  WEEKDAYS,
  weekdayOf,
  type Frequency,
  type MonthlyRule,
  type RecurrenceSpec,
  type Weekday
} from '@shared/recurrence-spec'
import { useT } from '../lib/useT'
import { Popover } from './Popover'
import styles from './RecurrenceEditor.module.css'

interface RecurrenceEditorProps {
  open: boolean
  onClose: () => void
  anchorRef: RefObject<HTMLElement | null>
  rule: string | null
  mode: RecurrenceMode
  dueDate: string | null
  now: Date
  onApply: (change: { recurrence: string | null; recurrenceMode: RecurrenceMode }) => void
}

const FREQUENCIES: Frequency[] = ['hourly', 'daily', 'weekly', 'monthly', 'yearly']
const JS_DAY: Record<Weekday, number> = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 }

/**
 * Recurrence fields of a task (plan E13a): frequency, interval, weekdays,
 * day of the month, end, "a partir da conclusão", and the next dates.
 */
export function RecurrenceEditor({
  open,
  onClose,
  anchorRef,
  rule,
  mode,
  dueDate,
  now,
  onApply
}: RecurrenceEditorProps): React.JSX.Element | null {
  const t = useT()
  const todayKey = formatDateKey(now)
  const ids = { frequency: useId(), interval: useId(), endCount: useId(), endUntil: useId() }
  const initial = useMemo(() => (rule ? rruleToSpec(rule) : null), [rule])
  const [spec, setSpec] = useState<RecurrenceSpec>(() => initial ?? defaultSpec(dueDate, todayKey))
  const [completionMode, setCompletionMode] = useState(mode === 'completion')

  useEffect(() => {
    if (!open) return
    setSpec(initial ?? defaultSpec(dueDate, todayKey))
    setCompletionMode(mode === 'completion')
  }, [open, initial, dueDate, todayKey, mode])

  const patch = (change: Partial<RecurrenceSpec>): void => setSpec((current) => ({ ...current, ...change }))
  const setMonthly = (monthly: MonthlyRule): void => patch({ monthly })
  const generated = specToRRule(spec)
  const endBeforeStart = spec.end.kind === 'until' && spec.end.until < (dueDate ?? todayKey)
  const preview = useMemo(
    () => endBeforeStart ? [] : previewDates(generated, dueDate, now),
    [endBeforeStart, generated, dueDate, now]
  )
  const dayFormat = new Intl.DateTimeFormat(t.language, { weekday: 'short', day: 'numeric', month: 'short' })
  const weekdayName = (day: Weekday, style: 'short' | 'long'): string =>
    new Intl.DateTimeFormat(t.language, { weekday: style })
      .format(new Date(2026, 0, 4 + JS_DAY[day]))
      .replace('.', '')
  const anchorDay = parseDateKey(dueDate ?? todayKey).getDate()

  const apply = (recurrence: string | null): void => {
    onApply({ recurrence, recurrenceMode: recurrence && completionMode ? 'completion' : 'due' })
    onClose()
  }

  return (
    <Popover
      open={open}
      onClose={onClose}
      anchorRef={anchorRef}
      label={t('recurrenceEditor.title')}
      className={styles.editor}
    >
      {rule && !initial ? (
        <p className={styles.warning}>{t('recurrenceEditor.replacesCustom', { rule })}</p>
      ) : null}

      <div className={styles.row}>
        <label htmlFor={ids.frequency}>{t('recurrenceEditor.frequency')}</label>
        <select
          id={ids.frequency}
          value={spec.frequency}
          onChange={(event) => patch({ frequency: event.target.value as Frequency })}
        >
          {FREQUENCIES.map((frequency) => (
            <option key={frequency} value={frequency}>
              {t(`recurrenceEditor.frequencies.${frequency}` as const)}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.row}>
        <label htmlFor={ids.interval}>{t('recurrenceEditor.every')}</label>
        <input
          id={ids.interval}
          type="number"
          min={1}
          max={99}
          className={styles.number}
          value={spec.interval}
          onChange={(event) => patch({ interval: Math.max(1, Number(event.target.value) || 1) })}
        />
        <span>{t(`recurrenceEditor.units.${spec.frequency}` as const, { count: spec.interval })}</span>
      </div>

      {spec.frequency === 'weekly' ? (
        <div className={styles.weekdays} role="group" aria-label={t('recurrenceEditor.weekdays')}>
          {WEEKDAYS.map((day) => {
            const pressed = spec.weekdays.includes(day)
            return (
              <button
                key={day}
                type="button"
                className={styles.weekday}
                aria-pressed={pressed}
                aria-label={weekdayName(day, 'long')}
                onClick={() =>
                  patch({
                    weekdays: pressed ? spec.weekdays.filter((item) => item !== day) : [...spec.weekdays, day]
                  })
                }
              >
                {weekdayName(day, 'short').slice(0, 3)}
              </button>
            )
          })}
        </div>
      ) : null}

      {spec.frequency === 'monthly' ? (
        <fieldset className={styles.group}>
          <legend>{t('recurrenceEditor.monthDay')}</legend>
          <label>
            <input
              type="radio"
              checked={spec.monthly.kind === 'sameDay'}
              onChange={() => setMonthly({ kind: 'sameDay' })}
            />
            {t('recurrenceEditor.sameDay', { day: anchorDay })}
          </label>
          <label>
            <input
              type="radio"
              checked={spec.monthly.kind === 'day'}
              onChange={() => setMonthly({ kind: 'day', day: anchorDay })}
            />
            {t('recurrenceEditor.onDay')}
            <input
              type="number"
              min={1}
              max={30}
              className={styles.number}
              aria-label={t('recurrenceEditor.dayOfMonth')}
              value={spec.monthly.kind === 'day' ? spec.monthly.day : anchorDay}
              onChange={(event) =>
                setMonthly({ kind: 'day', day: Math.min(30, Math.max(1, Number(event.target.value) || 1)) })
              }
            />
          </label>
          <label>
            <input
              type="radio"
              checked={spec.monthly.kind === 'last'}
              onChange={() => setMonthly({ kind: 'last' })}
            />
            {t('recurrenceEditor.lastDay')}
          </label>
          <label>
            <input
              type="radio"
              checked={spec.monthly.kind === 'nth'}
              onChange={() =>
                setMonthly({ kind: 'nth', nth: 1, weekday: weekdayOf(dueDate ?? todayKey) })
              }
            />
            {t('recurrenceEditor.nthWeekday')}
            <select
              aria-label={t('recurrenceEditor.which')}
              value={spec.monthly.kind === 'nth' ? spec.monthly.nth : 1}
              onChange={(event) =>
                setMonthly({
                  kind: 'nth',
                  nth: Number(event.target.value) as 1 | 2 | 3 | 4 | -1,
                  weekday: spec.monthly.kind === 'nth' ? spec.monthly.weekday : weekdayOf(dueDate ?? todayKey)
                })
              }
            >
              {([1, 2, 3, 4, -1] as const).map((nth) => (
                <option key={nth} value={nth}>
                  {t.dynamic(`recurrence.ordinal.f${nth === -1 ? 'Last' : nth}`)}
                </option>
              ))}
            </select>
            <select
              aria-label={t('recurrenceEditor.weekday')}
              value={spec.monthly.kind === 'nth' ? spec.monthly.weekday : weekdayOf(dueDate ?? todayKey)}
              onChange={(event) =>
                setMonthly({
                  kind: 'nth',
                  nth: spec.monthly.kind === 'nth' ? spec.monthly.nth : 1,
                  weekday: event.target.value as Weekday
                })
              }
            >
              {WEEKDAYS.map((day) => (
                <option key={day} value={day}>
                  {weekdayName(day, 'long')}
                </option>
              ))}
            </select>
          </label>
        </fieldset>
      ) : null}

      <fieldset className={styles.group}>
        <legend>{t('recurrenceEditor.end')}</legend>
        <label>
          <input type="radio" checked={spec.end.kind === 'never'} onChange={() => patch({ end: { kind: 'never' } })} />
          {t('recurrenceEditor.never')}
        </label>
        <label htmlFor={ids.endCount}>
          <input
            type="radio"
            checked={spec.end.kind === 'count'}
            onChange={() => patch({ end: { kind: 'count', count: 5 } })}
          />
          {t('recurrenceEditor.after')}
          <input
            id={ids.endCount}
            type="number"
            min={1}
            max={999}
            className={styles.number}
            value={spec.end.kind === 'count' ? spec.end.count : 5}
            onChange={(event) =>
              patch({ end: { kind: 'count', count: Math.max(1, Number(event.target.value) || 1) } })
            }
          />
          {t('recurrenceEditor.times')}
        </label>
        <label htmlFor={ids.endUntil}>
          <input
            type="radio"
            checked={spec.end.kind === 'until'}
            onChange={() => patch({ end: { kind: 'until', until: preview.at(-1) ?? todayKey } })}
          />
          {t('recurrenceEditor.until')}
          <input
            id={ids.endUntil}
            type="date"
            value={spec.end.kind === 'until' ? spec.end.until : ''}
            onChange={(event) =>
              event.target.value ? patch({ end: { kind: 'until', until: event.target.value } }) : undefined
            }
          />
        </label>
      </fieldset>

      <label className={styles.mode}>
        <input
          type="checkbox"
          checked={completionMode}
          onChange={(event) => setCompletionMode(event.target.checked)}
        />
        {t('recurrenceEditor.fromCompletion')}
      </label>

      <div className={styles.summary} aria-live="polite">
        <strong>{describeSpec(spec, t)}</strong>
        {preview.length === 0 ? <span role="alert">{t('recurrenceEditor.invalid')}</span> : (
          <span>
            {t('recurrenceEditor.next', {
              dates: preview.map((day) => dayFormat.format(parseDateKey(day)).replace('.', '')).join(' · ')
            })}
          </span>
        )}
      </div>

      <div className={styles.actions}>
        {rule ? (
          <button type="button" className={styles.remove} onClick={() => apply(null)}>
            {t('recurrenceEditor.remove')}
          </button>
        ) : null}
        <span className={styles.spacer} />
        <button type="button" className={styles.cancel} onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button type="button" className={styles.confirm} disabled={preview.length === 0} onClick={() => apply(generated)}>
          {t('recurrenceEditor.apply')}
        </button>
      </div>
    </Popover>
  )
}
