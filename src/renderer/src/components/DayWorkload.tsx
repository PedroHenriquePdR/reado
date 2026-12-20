import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ChevronRight, Clock3, TriangleAlert, X } from 'lucide-react'
import { formatDateKey, parseDateKey } from '@shared/date'
import { taskDisplayContent } from '@shared/postpone'
import type { Task } from '@shared/types'
import { isCalendarDay } from '../lib/calendarGrid'
import { dayWorkload, type indexDayTasks } from '../lib/dayWorkload'
import { formatDuration } from '../lib/duration'
import { formatClock } from '../lib/format'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Dialog } from './Dialog'
import styles from './DayWorkload.module.css'

interface Props {
  index: ReturnType<typeof indexDayTasks>
  day: string
  future?: ReadonlyMap<string, readonly Task[]>
  timeFormat: '12' | '24'
}

const PAGE = 20

export function DayWorkload({ index, day, future, timeFormat }: Props): React.JSX.Element | null {
  const t = useT()
  const openTask = useAppStore(state => state.openTask)
  const [limit, setLimit] = useState(0)
  const heading = useId()
  const close = useRef<HTMLButtonElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const next = useRef<number | null>(null)
  const load = useMemo(() => dayWorkload(index, day, future), [index, day, future])
  const previous = useRef(load)
  useLayoutEffect(() => {
    const updated = previous.current !== load
    previous.current = load
    const index = next.current
    next.current = null
    if (!limit || !close.current || close.current.closest('[inert]')) return
    if (index !== null) {
      const item = list.current?.children.item(index) as HTMLElement | null
      const target = item?.querySelector('button') ?? item ?? close.current
      target.focus()
      target.scrollIntoView({ block: 'nearest' })
    } else if (updated && document.activeElement === document.body) {
      // An edit in another window removed the focused participant.
      close.current.focus()
    }
  }, [limit, load])
  if (!isCalendarDay(day)) return null

  const date = new Intl.DateTimeFormat(t.language, { day: 'numeric', month: 'short', year: 'numeric' })
  const title = t('workload.title', { date: date.format(parseDateKey(day)) })
  const duration = (ms: number) => {
    if (ms === 0) return t('workload.zero')
    const minutes = Math.floor(ms / 60_000)
    const seconds = Math.floor(ms % 60_000 / 1000)
    const whole = formatDuration(minutes, 'minute')
    if (seconds) return [whole, t('workload.seconds', { seconds })].filter(Boolean).join(' ')
    return whole || t('workload.fraction')
  }
  function clock(ms: number) {
    const instant = new Date(ms)
    const time = ms % 60_000 === 0 ? formatClock(instant, timeFormat)
      : instant.toLocaleTimeString(t.language, {
          hour12: timeFormat === '12', hour: '2-digit', minute: '2-digit', second: '2-digit',
          fractionalSecondDigits: ms % 1000 ? 3 : undefined
        })
    return formatDateKey(instant) === day ? time : t('workload.nextDay', { time })
  }
  const estimate = duration(load.estimateMs)
  const occupied = duration(load.occupiedMs)
  const overlap = duration(load.overlapMs)
  const warning = load.overlapMs > 0
  const label = t('workload.summary', { title, estimate, occupied, overlap })
  const dismiss = () => setLimit(0)
  function reveal(id: string) {
    // Give the detail dialog a persistent trigger for its return path.
    flushSync(dismiss)
    trigger.current?.focus({ preventScroll: true })
    openTask(id)
  }
  const metrics = [
    [t('workload.estimate'), estimate],
    [t('workload.occupied'), occupied],
    [t('workload.overlap'), overlap]
  ]

  return (
    <>
      <button ref={trigger} type="button" className={styles.trigger} aria-label={label} title={label}
        aria-haspopup="dialog" aria-expanded={limit > 0} data-workload={day}
        data-conflict={warning || undefined} onClick={() => setLimit(PAGE)}>
        {warning ? <TriangleAlert size={15} aria-hidden /> : <Clock3 size={15} aria-hidden />}
        <span className={styles.amount}>
          {estimate}
          <span className={styles.detail}>
            {' '}{t('workload.short')}{warning && ' ' + t('workload.alert', { overlap })}
          </span>
        </span>
      </button>
      {limit > 0 && (
        <Dialog open onClose={dismiss} className={styles.dialog} labelledBy={heading} initialFocusRef={close}>
          <header className={styles.header}>
            <h2 id={heading}>{title}</h2>
            <button type="button" ref={close} aria-label={t('common.close')} onClick={dismiss}><X size={17} aria-hidden /></button>
          </header>
          <div className={styles.body} role="region" tabIndex={0} aria-label={t('workload.details')}>
            <dl className={styles.metrics} aria-live="polite" aria-atomic="true">
              {metrics.map(([name, value]) => (
                <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
              ))}
            </dl>
            <p>{t('workload.rule')}</p>
            <dl className={styles.counts}>
              <div><dt>{t('workload.starts')}</dt><dd>{load.starts}</dd></div>
              <div><dt>{t('workload.withoutTime')}</dt><dd>{load.withoutTime}</dd></div>
              <div><dt>{t('workload.withoutEstimate')}</dt><dd>{load.withoutEstimate}</dd></div>
              {load.inDays > 0 && <div><dt>{t('workload.inDays')}</dt><dd>{t('workload.days', { count: load.inDays, days: load.days })}</dd></div>}
              {load.continued > 0 && <div><dt>{t('workload.continued')}</dt><dd>{load.continued}</dd></div>}
              {load.overdue > 0 && <div><dt>{t('workload.overdue')}</dt><dd>{load.overdue}</dd></div>}
              {load.projected > 0 && <div><dt>{t('workload.projected')}</dt><dd>{load.projected}</dd></div>}
              {load.hourly > 0 && <div><dt>{t('workload.hourly')}</dt><dd>{load.hourly}</dd></div>}
            </dl>
            {warning && (
              <>
                <h3>{t('workload.conflicts', { count: load.conflicts.length })}</h3>
                <ul className={styles.conflicts} aria-label={t('workload.list')} ref={list}
                  onKeyDown={event => {
                    if (event.key !== 'Tab' || event.shiftKey || limit < load.conflicts.length) return
                    // A passive projection at the end has no interactive child.
                    if (event.target === event.currentTarget.lastElementChild) {
                      event.preventDefault()
                      close.current?.focus()
                    }
                  }}>
                  {load.conflicts.slice(0, limit).map(block => {
                    const text = taskDisplayContent(block.task.content)
                    const row = (
                      <span className={styles.row}>
                        <span className={styles.time}>{clock(block.start)}–{clock(block.end)}</span>
                        <span>{text}</span>
                        {block.date !== day && <small>{t('workload.from', { date: date.format(parseDateKey(block.date)) })}</small>}
                        {block.projected && <small>{t('workload.passive')}</small>}
                      </span>
                    )
                    return (
                      <li key={JSON.stringify([block.task.id, block.date])} tabIndex={block.projected ? -1 : undefined}>
                        {block.projected ? row : (
                          <button type="button" onClick={() => reveal(block.task.id)}>
                            {row}<ChevronRight size={15} aria-hidden />
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ul>
                {load.conflicts.length > limit && (
                  <button className={styles.more} type="button" onClick={() => {
                    next.current = limit
                    setLimit(limit + PAGE)
                  }}>
                    {t('workload.more', { count: load.conflicts.length - limit })}
                  </button>
                )}
              </>
            )}
          </div>
        </Dialog>
      )}
    </>
  )
}
