import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, formatDateKey, parseDateKey } from '@shared/date'
import { weekStart as startOfWeekOf } from '@shared/goals'
import { useT } from '../lib/useT'
import { isCalendarDay, shiftDay } from '../lib/calendarGrid'
import { MonthScroller } from './MonthScroller'
import { Popover } from './Popover'
import styles from './UpcomingWeekBar.module.css'

interface UpcomingWeekBarProps {
  compact: boolean
  todayKey: string
  /** The day at the top of the list: the strip's badge (plan E65). */
  selectedDay: string
  /** First day of the week shown in the strip. */
  weekStart: string
  startOfWeek: 'monday' | 'sunday'
  /** Previous, today, next. */
  onWeek: (direction: -1 | 0 | 1) => void
  /** A day chosen in the strip or the month: the list scrolls to it. */
  onDay: (day: string) => void
}

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * Above the "Em breve" list, as the original's (plan E59): the month (a
 * small calendar to jump to a day), "‹ Hoje ›" a week at a time, and the
 * seven days of the week, today with a badge.
 */
export function UpcomingWeekBar({ compact, todayKey, selectedDay, weekStart, startOfWeek, onWeek, onDay }: UpcomingWeekBarProps): React.JSX.Element {
  const t = useT()
  const [monthOpen, setMonthOpen] = useState(false)
  const monthRef = useRef<HTMLButtonElement>(null)
  const start = parseDateKey(weekStart)
  const days = Array.from({ length: 7 }, (_, index) => formatDateKey(addDays(start, index)))
  const monthTitle = new Intl.DateTimeFormat(t.language, { month: 'long' })
  const weekdayShort = new Intl.DateTimeFormat(t.language, { weekday: 'short' })
  const currentWeek = startOfWeekOf(todayKey, startOfWeek)
  const first = days.find(day => day >= todayKey && isCalendarDay(day)) ?? todayKey
  const active = days.includes(selectedDay) ? selectedDay : first
  const monthDate = parseDateKey(active)
  const monthName = capitalize(monthTitle.format(monthDate))
  const strip = useRef<HTMLDivElement>(null)
  const focus = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (!focus.current) return
    const next = strip.current?.querySelector<HTMLButtonElement>('[data-week-day="' + focus.current + '"]')
    if (!next) return
    focus.current = null
    next.focus({ preventScroll: true })
  })
  const choose = (day: string) => {
    if (day < todayKey || !isCalendarDay(day)) return
    focus.current = day
    setMonthOpen(false)
    onDay(day)
  }

  return (
    <>
      <div className={styles.row} data-compact={compact || undefined}>
        <button
          ref={monthRef}
          type="button"
          className={styles.month}
          aria-haspopup="dialog"
          aria-expanded={monthOpen}
          onClick={() => setMonthOpen((open) => !open)}
        >
          <span>{monthName} <span>{monthDate.getFullYear()}</span></span>
          <ChevronDown size={16} aria-hidden />
        </button>
        <div className={styles.nav} role="group" aria-label={t('upcoming.weekNav')}>
          <button
            type="button"
            className={styles.navButton}
            disabled={weekStart === currentWeek}
            aria-label={t('upcoming.previousWeek')}
            title={t('upcoming.previousWeek')}
            onClick={() => onWeek(-1)}
          >
            <ChevronLeft size={16} aria-hidden />
          </button>
          <button
            type="button"
            className={styles.today}
            onClick={() => onWeek(0)}
          >
            {t('dates.today')}
          </button>
          <button
            type="button"
            className={styles.navButton}
            disabled={!isCalendarDay(shiftDay(weekStart, 7))}
            aria-label={t('upcoming.nextWeek')}
            title={t('upcoming.nextWeek')}
            onClick={() => onWeek(1)}
          >
            <ChevronRight size={16} aria-hidden />
          </button>
        </div>
      </div>
      <div ref={strip} className={styles.strip} data-upcoming-bar="" role="grid" aria-label={t('upcoming.week')}>
        <div role="row" className={styles.dates}>
          {days.map(day => {
            if (!isCalendarDay(day)) return <div key={day} role="gridcell" aria-disabled="true" />
            const date = parseDateKey(day)
            const isToday = day === todayKey
            const isSelected = day === selectedDay
            const name = capitalize(weekdayShort.format(date).replace('.', ''))
            return (
              <div role="gridcell" key={day} aria-selected={isSelected} aria-disabled={day < todayKey}>
                <button type="button" className={styles.day} data-week-day={day}
                  data-today={isToday || undefined} data-selected={isSelected || undefined}
                  disabled={day < todayKey} tabIndex={day === active ? 0 : -1}
                  aria-current={isToday ? 'date' : undefined}
                  onClick={() => choose(day)}
                  onKeyDown={event => {
                    if (event.ctrlKey || event.metaKey || event.altKey) return
                    const step = event.shiftKey ? 7 : 1
                    let next
                    switch (event.key) {
                      case 'Home': next = first; break
                      case 'End': next = days.filter(isCalendarDay).at(-1)!; break
                      case 'ArrowLeft': next = shiftDay(day, -step); break
                      case 'ArrowRight': next = shiftDay(day, step); break
                      case 'ArrowUp': next = shiftDay(day, -7); break
                      case 'ArrowDown': next = shiftDay(day, 7); break
                      case 't': case 'T': next = todayKey; break
                      default: return
                    }
                    event.preventDefault()
                    event.stopPropagation()
                    choose(next)
                  }}>
                  {name}
                  <span className={isSelected ? styles.badge : undefined}>{date.getDate()}</span>
                </button>
              </div>
            )
          })}
        </div>
      </div>
      <Popover open={monthOpen} onClose={() => setMonthOpen(false)} anchorRef={monthRef}
        label={t('upcoming.pickDay')} placement="month" className={styles.mini}>
        <MonthScroller today={todayKey} startOfWeek={startOfWeek} upcomingDay={active}
          selected={null} onPick={choose} />
      </Popover>
    </>
  )
}
