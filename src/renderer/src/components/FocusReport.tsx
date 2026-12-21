import { useEffect, useRef, useState } from 'react'
import { addDays, formatDateKey, parseDateKey } from '@shared/date'
import type { FocusReport as Report } from '@shared/focus'
import { taskDisplayContent } from '@shared/postpone'
import { formatDuration } from '../lib/duration'
import { useT } from '../lib/useT'
import { useFocusStore } from '../store/focusStore'
import { focusTime } from './FocusControls'
import styles from './FocusReport.module.css'

const periods = { today: 1, week: 7, month: 30, all: 0 }
type Period = keyof typeof periods
const pageSize = 20

export function FocusReport({ today }: { today: string }) {
  const t = useT()
  // The recorded civil day survives a change of time zone. Avoid the
  // local Date constructor, including its offset for years before 0100.
  const formatter = new Intl.DateTimeFormat(t.language, {
    timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'
  })
  const date = (key: string) => {
    const day = new Date(key + 'T00:00:00Z')
    return Number.isFinite(day.valueOf()) && day.toISOString().slice(0, 10) === key
      ? formatter.format(day).replace(/\./g, '') : '—'
  }
  const serial = useFocusStore(state => state.status?.serial)
  const [period, setPeriod] = useState<Period>('today')
  const [attempt, retry] = useState(0)
  const [result, setResult] = useState<{ key: string; report: Report | null }>()
  const [limit, setLimit] = useState(pageSize)
  const select = useRef<HTMLSelectElement>(null)
  const days = periods[period]
  const until = days ? today : null
  const since = days ? formatDateKey(addDays(parseDateKey(today), 1 - days)) : null
  const key = period + ':' + until
  const current = result?.key === key ? result.report : undefined
  useEffect(() => {
    // Keep the page in place while refreshing a measurement. Never render
    // a response belonging to a previous request, range or civil day.
    let live = true
    void window.rea.focus.report({ since, until }).then(reply => {
      if (live) setResult({ key, report: reply.ok ? reply.data : null })
    }, () => {
      if (live) setResult({ key, report: null })
    })
    return () => { live = false }
  }, [key, since, until, serial, attempt])
  const firstNew = useRef<HTMLLIElement>(null)
  const next = useRef<number | null>(null)
  useEffect(() => {
    if (next.current !== null) {
      (firstNew.current ?? select.current)?.focus()
      next.current = null
    }
  }, [limit])

  const estimate = current && [
    formatDuration(current.days, 'day'), formatDuration(current.minutes, 'minute')
  ].filter(Boolean).join(' + ')
  return (
    <section aria-label={t('focusTime.report')} className={styles.report}>
      <h2>{t('focusTime.report')}</h2>
      <label className={styles.period}>
        {t('focusTime.period')}
        <select ref={select} value={period} onChange={event => {
          setPeriod(event.target.value as Period)
          setLimit(pageSize)
        }}>
          {(Object.keys(periods) as Period[]).map(p =>
            <option key={p} value={p}>{t(`focusTime.${p}`)}</option>
          )}
        </select>
      </label>
      {current === undefined ? <p role="status">{t('focusTime.loading')}</p>
        : current === null ? <div role="alert">
          <p>{t('focusTime.error')}</p>
          <button type="button" className={styles.link} onClick={() => {
            select.current?.focus()
            retry(value => value + 1)
          }}>{t('focusTime.retry')}</button>
        </div>
          : current.entries.length === 0 ? <p role="status">{t('focusTime.noData')}</p> : <>
            <dl className={styles.summary}>
              <div><dt>{t('focusTime.expected')}</dt><dd>{estimate || t('focusTime.noEstimate')}</dd></div>
              <div><dt>{t('focusTime.actual')}</dt><dd>{focusTime(current.elapsedMs)}</dd></div>
              <div><dt>{t('focusTime.unestimated')}</dt><dd>{t('focusTime.unknownTime', {
                count: current.unestimated, time: focusTime(current.unestimatedMs)
              })}</dd></div>
            </dl>
            <p className={styles.note}>{t('focusTime.note')}</p>
            <ol aria-label={t('focusTime.list')} className={styles.list}>
              {current.entries.slice(0, limit).map((entry, i) => (
                <li key={JSON.stringify([entry.taskId, entry.occurrence])} tabIndex={-1}
                  ref={i === next.current ? firstNew : undefined}>
                  <h3>{taskDisplayContent(entry.content)}</h3>
                  <p>
                    {t('focusTime.startDay', { date: date(entry.firstDay) })}
                    {entry.dueDate && ' · ' + t('focusTime.day', { date: date(entry.dueDate) })}
                    {entry.completedDay && ' · ' + t('focusTime.completed', { date: date(entry.completedDay) })}
                  </p>
                  <div className={styles.values}>
                    <span>{t('focusTime.expected')} <strong>{
                      formatDuration(entry.estimateAmount, entry.estimateUnit) || t('focusTime.noEstimate')
                    }</strong></span>
                    <span>{t('focusTime.actual')} <strong>{focusTime(entry.elapsedMs)}</strong></span>
                  </div>
                  {entry.completedDay && <p>{t('focusTime.linked', { time: focusTime(entry.linkedMs) })}</p>}
                </li>
              ))}
            </ol>
            {limit < current.entries.length && <button type="button" className={styles.link} onClick={() => {
              next.current = limit
              setLimit(limit + pageSize)
            }}>{t('focusTime.more', { count: current.entries.length - limit })}</button>}
          </>}
    </section>
  )
}
