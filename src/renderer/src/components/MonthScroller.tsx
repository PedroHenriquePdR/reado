import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import clsx from 'clsx'
import { ChevronLeft, ChevronRight, Circle } from 'lucide-react'
import { formatDateKey, parseDateKey } from '@shared/date'
import { monthGrid, shiftDay, shiftMonth, weekdayNames } from '../lib/calendarGrid'
import { useT } from '../lib/useT'
import styles from './DueDatePicker.module.css'

interface Props {
  selected: string | null
  today: string
  startOfWeek: 'monday' | 'sunday'
  onPick: (day: string) => void
}

// Older backups can contain a syntactically valid but nonexistent date.
const available = (day: string) =>
  /^[1-9]\d{3}-\d{2}-\d{2}$/.test(day) && formatDateKey(parseDateKey(day)) === day
const monthOf = (day: string) => day.slice(0, 7) + '-01'
const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

/** Keep the middle month and two neighbours in either direction. Each day has
 * one button, including in weeks that straddle a month or year boundary. */
export function MonthScroller({ selected, today, startOfWeek, onPick }: Props): React.JSX.Element {
  const t = useT()
  const initial = selected && available(selected) ? selected : today
  const [cursor, setCursor] = useState(initial)
  const [center, setCenter] = useState(monthOf(initial))
  const [header, setHeader] = useState(center)
  const scroll = useRef<HTMLDivElement>(null)
  const jump = useRef<{ day: string; focus: boolean } | null>({ day: initial, focus: false })
  const keep = useRef<{ month: string; offset: number } | null>(null)
  const weekStart = startOfWeek === 'sunday' ? 0 : 1
  const weekdays = weekdayNames(weekStart, t.language)
  const monthLabel = useMemo(() => new Intl.DateTimeFormat(t.language, {
    month: 'long', year: 'numeric'
  }), [t.language])
  const dayLabel = useMemo(() => new Intl.DateTimeFormat(t.language, {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }), [t.language])

  const months = useMemo(() => [-2, -1, 0, 1, 2].map(delta => shiftMonth(center, delta)).filter(available).map(month => {
    const date = parseDateKey(month)
    const grid = monthGrid(date.getFullYear(), date.getMonth(), weekStart).flat()
    return {
      month,
      offset: grid.indexOf(month),
      days: grid.filter(day => monthOf(day) === month).map(day => ({
        day, label: dayLabel.format(parseDateKey(day))
      }))
    }
  }), [center, weekStart, dayLabel])

  useLayoutEffect(() => {
    const el = scroll.current!
    const origin = el.getBoundingClientRect().top
    if (jump.current) {
      const { day, focus } = jump.current
      jump.current = null
      const button = el.querySelector<HTMLButtonElement>('[data-day="' + day + '"]')
      if (!button) return
      const top = button.getBoundingClientRect().top - origin
      const month = button.parentElement!.getBoundingClientRect().top - origin
      // Start at today's week. Past weeks remain reachable by scrolling up.
      if (!focus || top < 0 || top + button.offsetHeight > el.clientHeight) {
        el.scrollTop += day === today ? top : Math.max(month, top + button.offsetHeight - el.clientHeight)
      }
      if (focus) button.focus()
    } else if (keep.current) {
      const { month, offset } = keep.current
      keep.current = null
      const grid = el.querySelector('[data-month="' + month + '"]')
      if (!grid) return
      el.scrollTop += grid.getBoundingClientRect().top - origin - offset
    }
  })

  const navigate = (day: string, focus: boolean) => {
    if (!available(day)) return
    keep.current = null
    jump.current = { day, focus }
    setCenter(monthOf(day))
    setHeader(monthOf(day))
    setCursor(day)
  }

  const onScroll = () => {
    const el = scroll.current!
    const origin = el.getBoundingClientRect().top
    const grids = Array.from(el.querySelectorAll<HTMLElement>('[data-month]'))
    const active = grids.find(grid => grid.getBoundingClientRect().bottom > origin + 1) ?? grids[grids.length - 1]
    const month = active.dataset.month!
    setHeader(month)
    if (month !== monthOf(cursor) && !el.contains(document.activeElement)) setCursor(month)
    if (month !== center && (el.scrollTop < 80 || el.scrollHeight - el.scrollTop - el.clientHeight < 80)) {
      // Preserve the visible grid's pixel offset when recycling the offscreen months.
      const buttons = Array.from(el.querySelectorAll<HTMLButtonElement>('[data-day]'))
      const visible = buttons.find(button => {
        const rect = button.getBoundingClientRect()
        return rect.top >= origin && rect.bottom <= origin + el.clientHeight
      })
      // The old focus target may be recycled. Move to a visible button
      // before replacing it, keeping the exact scroll position.
      if (el.contains(document.activeElement)) visible?.focus({ preventScroll: true })
      setCursor(visible?.dataset.day ?? month)
      keep.current = { month, offset: active.getBoundingClientRect().top - origin }
      setCenter(month)
    }
  }

  const keyDown = (event: React.KeyboardEvent) => {
    const day = event.target instanceof HTMLElement && event.target.dataset.day
    if (!day || event.altKey || event.ctrlKey || event.metaKey) return
    const { key } = event
    if (key !== 'PageUp' && key !== 'PageDown' && !steps[key]) return
    event.preventDefault()
    event.stopPropagation()
    navigate(steps[key] ? shiftDay(day, steps[key]) : shiftMonth(day, key === 'PageDown' ? 1 : -1), true)
  }

  const title = monthLabel.format(parseDateKey(header))
  const changeMonth = (delta: number) => navigate(shiftMonth(monthOf(cursor) === header ? cursor : header, delta), false)
  return (
    <>
      <div className={styles.monthHeader}>
        <span className={styles.monthTitle} aria-live="polite">{title}</span>
        <button type="button" className={styles.monthButton} onClick={() => changeMonth(-1)}
          disabled={header === '1000-01-01'} aria-label={t('dueDatePicker.previousMonth')}>
          <ChevronLeft size={16} aria-hidden />
        </button>
        <button type="button" className={styles.monthButton}
          disabled={header === monthOf(today)} onClick={() => navigate(today, true)}
          aria-label={t('dueDatePicker.currentMonth')} title={t('dueDatePicker.currentMonth')}>
          <Circle size={12} aria-hidden />
        </button>
        <button type="button" className={styles.monthButton} onClick={() => changeMonth(1)}
          disabled={header === '9999-12-01'} aria-label={t('dueDatePicker.nextMonth')}>
          <ChevronRight size={16} aria-hidden />
        </button>
      </div>
      <div className={styles.grid} aria-hidden="true">
        {weekdays.map(name => <span key={name} className={styles.weekday}>{name}</span>)}
      </div>
      <div ref={scroll} className={styles.months} data-picker-months="" role="group" aria-label={title}
        tabIndex={-1} onScroll={onScroll} onKeyDown={keyDown}>
        {months.map(({ month, offset, days }) => (
          <div key={month}>
            <div className={styles.monthCaption} aria-hidden="true">{monthLabel.format(parseDateKey(month))}</div>
            <div className={styles.grid} data-month={month}>
              {days.map(({ day, label }, index) => (
                <button
                  key={day}
                  type="button"
                  data-day={day}
                  tabIndex={day === cursor ? 0 : -1}
                  style={index ? undefined : { gridColumnStart: offset + 1 }}
                  className={clsx(styles.day, day === today && styles.today)}
                  aria-label={label}
                  aria-pressed={day === selected}
                  onFocus={() => setCursor(day)}
                  onClick={() => onPick(day)}
                >
                  <span>{Number(day.slice(-2))}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
