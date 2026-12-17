import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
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
import { X } from 'lucide-react'
import { ChoiceField } from './ChoiceField'
import { Dialog } from './Dialog'
import styles from './RecurrenceEditor.module.css'

interface RecurrenceEditorProps {
  onClose: () => void
  rule: string | null
  mode: RecurrenceMode
  dueDate: string | null
  now: Date
  saving: boolean
  onApply: (rule: string, mode: RecurrenceMode) => void
}

const UNITS: Frequency[] = ['daily', 'weekly', 'workdays', 'monthly', 'yearly', 'hourly']
const JS_DAY: Record<Weekday, number> = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 }
function inRange(value: number, max: number): boolean {
  return Number.isInteger(value) && value > 0 && value <= max
}

/** Each opening starts a draft. A store refresh cannot reset a choice or
 * silently round an imported rule to the editor's smaller set of fields. */
export function RecurrenceEditor({
  onClose, rule, mode, dueDate, now, saving, onApply
}: RecurrenceEditorProps): React.JSX.Element {
  const t = useT()
  const [today] = useState(() => formatDateKey(now))
  const anchor = dueDate ?? today
  const group = useId()
  const first = useRef<HTMLInputElement>(null)
  const submit = useRef<HTMLButtonElement>(null)
  const pending = useRef(false)
  useLayoutEffect(() => {
    if (pending.current && !saving && document.activeElement === document.body) submit.current?.focus()
    pending.current = saving
  }, [saving])
  const [initial] = useState(() => rule ? rruleToSpec(rule) : null)
  const [spec, setSpec] = useState<RecurrenceSpec>(() => initial ?? { ...defaultSpec(dueDate, today), frequency: 'daily' })
  const unit = spec.frequency
  const [basis, setBasis] = useState(mode)
  const [edited, setEdited] = useState(false)
  const patch = (change: Partial<RecurrenceSpec>): void => {
    setEdited(true)
    setSpec(current => ({ ...current, ...change }))
  }
  const setMonthly = (monthly: MonthlyRule) => patch({ monthly })
  const changeUnit = (value: Frequency) => {
    if (value === 'weekly' && !spec.weekdays.length && unit !== value) {
      patch({ frequency: 'weekly', weekdays: [weekdayOf(anchor)] })
    } else patch({ frequency: value })
  }
  const replacing = Boolean(rule && !initial)
  const maxInterval = spec.interval === initial?.interval ? Math.max(99, initial.interval) : 99
  const maxCount = initial?.end.kind === 'count' && spec.end.kind === 'count' && initial.end.count === spec.end.count
    ? Math.max(999, initial.end.count) : 999
  const valid = inRange(spec.interval, maxInterval) &&
    (spec.end.kind !== 'count' || inRange(spec.end.count, maxCount)) &&
    (spec.end.kind !== 'until' || (/^\d{4}-\d{2}-\d{2}$/.test(spec.end.until) && spec.end.until >= anchor)) &&
    (spec.frequency !== 'monthly' || spec.monthly.kind !== 'day' || inRange(spec.monthly.day, 30))
  // Preserve the exact representation when changing only the completion mode.
  const generated = !edited && initial && rule ? rule : specToRRule(spec)
  const preview = useMemo(
    () => valid ? previewDates(generated, dueDate, now, 3, basis) : [],
    [valid, generated, dueDate, now, basis]
  )
  const dayFormat = new Intl.DateTimeFormat(t.language, { day: '2-digit', month: '2-digit' })
  const weekdayName = (day: Weekday, style: 'short' | 'long'): string =>
    new Intl.DateTimeFormat(t.language, { weekday: style })
      .format(new Date(2026, 0, 4 + JS_DAY[day]))
      .replace('.', '')
  const anchorDay = parseDateKey(anchor).getDate()
  const monthlyDay = spec.monthly.kind === 'nth' ? spec.monthly.weekday : weekdayOf(anchor)
  const masculine = monthlyDay === 'SA' || monthlyDay === 'SU'
  const canSave = !saving && preview.length > 0 && (!replacing || edited)
  const cancel = () => { if (!saving) onClose() }
  return (
    <Dialog open onClose={cancel} labelledBy={group} className={styles.editor}
      initialFocusRef={first} overlayClassName={styles.overlay}
      onSubmit={event => {
        event.preventDefault()
        event.stopPropagation()
        if (canSave) onApply(generated, basis)
      }}>
      <header>
        <h2 id={group}>{t('recurrenceEditor.title')}</h2>
        <button type="button" aria-label={t('common.close')} disabled={saving} onClick={cancel}>
          <X size={24} strokeWidth={1.5} aria-hidden />
        </button>
      </header>

      <div className={styles.body} inert={saving} aria-busy={saving}>
        {replacing && rule && (
          <p className={styles.warning}>{t('recurrenceEditor.replacesCustom', { rule })}</p>
        )}
        <fieldset className={styles.group}>
          <legend>{t('recurrenceEditor.basis')}</legend>
          <label>
            <input type="radio" name={group + 'mode'} ref={basis === 'due' ? first : undefined}
              checked={basis === 'due'} onChange={() => setBasis('due')} />
            {t('recurrenceEditor.fromDue')}
          </label>
          <label>
            <input type="radio" name={group + 'mode'} ref={basis === 'completion' ? first : undefined}
              checked={basis === 'completion'} onChange={() => setBasis('completion')} />
            {t('recurrenceEditor.fromCompletion')}
          </label>
        </fieldset>

        <fieldset className={styles.group}>
          <legend>{t('recurrenceEditor.every')}</legend>
          <div className={styles.row}>
            <input type="number" aria-label={t('recurrenceEditor.every')} min={1} max={maxInterval} className={styles.number}
              value={spec.interval || ''} onChange={event => patch({ interval: Number(event.target.value) })} />
            <ChoiceField label={t('recurrenceEditor.frequency')} value={unit} onChange={changeUnit}
              options={UNITS.map(value => ({ value, label: t(`recurrenceEditor.frequencies.${value}` as const) }))} />
            <div className={styles.summary} aria-live="polite">
              {!preview.length ? <span role="alert">{t('recurrenceEditor.invalid')}</span> : (
                <>
                  <strong title={describeSpec(spec, t)}>{describeSpec(spec, t)}</strong>
                  <span>{t('recurrenceEditor.next', {
                    dates: preview.map(day => dayFormat.format(parseDateKey(day))).join(' · ')
                  })}</span>
                </>
              )}
            </div>
          </div>
          {unit === 'weekly' ? (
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

          {unit === 'monthly' ? (
            <fieldset className={styles.group}>
              <legend>{t('recurrenceEditor.monthDay')}</legend>
              <label>
                <input
                  type="radio"
                  name={group + 'month'} checked={spec.monthly.kind === 'sameDay'}
                  onChange={() => setMonthly({ kind: 'sameDay' })}
                />
                {t('recurrenceEditor.sameDay', { day: anchorDay })}
              </label>
              <label>
                <input
                  type="radio"
                  name={group + 'month'} checked={spec.monthly.kind === 'day'}
                  onChange={() => setMonthly({ kind: 'day', day: Math.min(30, anchorDay) })}
                />
                {t('recurrenceEditor.onDay')}
                <input
                  type="number"
                  min={1}
                  max={30}
                  className={styles.number}
                  aria-label={t('recurrenceEditor.dayOfMonth')}
                  value={spec.monthly.kind === 'day' ? spec.monthly.day || '' : Math.min(30, anchorDay)}
                  onChange={(event) =>
                    setMonthly({ kind: 'day', day: Number(event.target.value) })
                  }
                />
              </label>
              <label>
                <input
                  type="radio"
                  name={group + 'month'} checked={spec.monthly.kind === 'last'}
                  onChange={() => setMonthly({ kind: 'last' })}
                />
                {t('recurrenceEditor.lastDay')}
              </label>
              <label>
                <input
                  type="radio"
                  name={group + 'month'} aria-label={t('recurrenceEditor.byPosition')}
                  checked={spec.monthly.kind === 'nth'}
                  onChange={() =>
                    setMonthly({ kind: 'nth', nth: 1, weekday: weekdayOf(anchor) })
                  }
                />
                {t(masculine ? 'recurrenceEditor.nthWeekend' : 'recurrenceEditor.nthWeekday')}
                <select
                  aria-label={t('recurrenceEditor.which')}
                  value={spec.monthly.kind === 'nth' ? spec.monthly.nth : 1}
                  onChange={(event) =>
                    setMonthly({
                      kind: 'nth',
                      nth: Number(event.target.value) as 1 | 2 | 3 | 4 | -1,
                      weekday: spec.monthly.kind === 'nth' ? spec.monthly.weekday : weekdayOf(anchor)
                    })
                  }
                >
                  {([1, 2, 3, 4, -1] as const).map((nth) => (
                    <option key={nth} value={nth}>
                      {t.dynamic(`recurrence.ordinal.${masculine ? 'm' : 'f'}${nth === -1 ? 'Last' : nth}`)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={t('recurrenceEditor.weekday')}
                  value={spec.monthly.kind === 'nth' ? spec.monthly.weekday : weekdayOf(anchor)}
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
        </fieldset>

        <fieldset className={styles.group}>
          <legend>{t('recurrenceEditor.end')}</legend>
          <label>
            <input type="radio" name={group + 'end'} checked={spec.end.kind === 'never'}
              onChange={() => patch({ end: { kind: 'never' } })} />
            {t('recurrenceEditor.never')}
          </label>
          <div className={styles.limits}>
            <label>
              <input type="radio" name={group + 'end'} checked={spec.end.kind === 'until'}
                onChange={() => patch({ end: { kind: 'until', until: preview.at(-1) ?? anchor } })} />
              {t('recurrenceEditor.until')}
            </label>
            <input type="date" aria-label={t('recurrenceEditor.until')} min={anchor} max="9999-12-31"
              value={spec.end.kind === 'until' ? spec.end.until : ''}
              onChange={event => patch({ end: { kind: 'until', until: event.target.value } })} />
            <label>
              <input type="radio" name={group + 'end'} checked={spec.end.kind === 'count'}
                onChange={() => patch({ end: { kind: 'count', count: 5 } })} />
              {t('recurrenceEditor.after')}
            </label>
            <input type="number" min={1} max={maxCount} className={styles.number} aria-label={t('recurrenceEditor.times')}
              value={spec.end.kind === 'count' ? spec.end.count || '' : 5}
              onChange={event => patch({ end: { kind: 'count', count: Number(event.target.value) } })} />
            <span>{t('recurrenceEditor.times')}</span>
          </div>
        </fieldset>
      </div>
      <footer>
        <button type="button" disabled={saving} onClick={cancel}>{t('common.cancel')}</button>
        <button ref={submit} type="submit" disabled={!canSave}>{t('common.save')}</button>
      </footer>
    </Dialog>
  )
}
