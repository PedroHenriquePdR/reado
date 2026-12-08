import { useRef, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Circle } from 'lucide-react'
import { addDays, formatDateKey, parseDateKey } from '@shared/date'
import { weekStart as startOfWeekOf } from '@shared/goals'
import { useT } from '../lib/useT'
import { Popover } from './Popover'
import styles from './UpcomingWeekBar.module.css'

interface UpcomingWeekBarProps {
  todayKey: string
  /** The day at the top of the list: the strip's badge (plan E65). */
  selectedDay: string
  /** First day of the week shown in the strip. */
  weekStart: string
  startOfWeek: 'monday' | 'sunday'
  onWeek: (weekStart: string) => void
  /** A day chosen in the strip or the month: the list scrolls to it. */
  onDay: (day: string) => void
}

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * Above the "Em breve" list, as the original's (plan E59): the month (a
 * small calendar to jump to a day), "‹ Hoje ›" a week at a time, and the
 * seven days of the week, today with a badge.
 */
export function UpcomingWeekBar({ todayKey, selectedDay, weekStart, startOfWeek, onWeek, onDay }: UpcomingWeekBarProps): React.JSX.Element {
  const t = useT()
  const [monthOpen, setMonthOpen] = useState(false)
  const monthRef = useRef<HTMLButtonElement>(null)
  const start = parseDateKey(weekStart)
  const days = Array.from({ length: 7 }, (_, index) => formatDateKey(addDays(start, index)))
  const monthTitle = new Intl.DateTimeFormat(t.language, { month: 'long' })
  const weekdayShort = new Intl.DateTimeFormat(t.language, { weekday: 'short' })
  const currentWeek = startOfWeekOf(todayKey, startOfWeek)
  const label = `${capitalize(monthTitle.format(start))} ${start.getFullYear()}`

  const pick = (day: string): void => {
    onWeek(startOfWeekOf(day, startOfWeek))
    onDay(day)
  }

  return (
    <div className={styles.bar} data-upcoming-bar="">
      <div className={styles.row}>
        <button
          ref={monthRef}
          type="button"
          className={styles.month}
          aria-haspopup="dialog"
          aria-expanded={monthOpen}
          onClick={() => setMonthOpen((open) => !open)}
        >
          {label}
          <ChevronDown size={16} aria-hidden />
        </button>
        <div className={styles.nav} role="group" aria-label={t('upcoming.weekNav')}>
          <button
            type="button"
            className={styles.navButton}
            disabled={weekStart <= currentWeek}
            aria-label={t('upcoming.previousWeek')}
            title={t('upcoming.previousWeek')}
            onClick={() => onWeek(formatDateKey(addDays(start, -7)))}
          >
            <ChevronLeft size={16} aria-hidden />
          </button>
          <button
            type="button"
            className={styles.today}
            onClick={() => {
              onWeek(currentWeek)
              onDay(todayKey)
            }}
          >
            {t('dates.today')}
          </button>
          <button
            type="button"
            className={styles.navButton}
            aria-label={t('upcoming.nextWeek')}
            title={t('upcoming.nextWeek')}
            onClick={() => onWeek(formatDateKey(addDays(start, 7)))}
          >
            <ChevronRight size={16} aria-hidden />
          </button>
        </div>
      </div>
      <div className={styles.strip} role="group" aria-label={t('upcoming.week')}>
        {days.map((day) => {
          const date = parseDateKey(day)
          const isToday = day === todayKey
          const isSelected = day === selectedDay
          const name = capitalize(weekdayShort.format(date).replace('.', ''))
          return (
            <button
              key={day}
              type="button"
              className={styles.day}
              data-today={isToday || undefined}
              data-selected={isSelected || undefined}
              disabled={day < todayKey}
              aria-current={isToday ? 'date' : undefined}
              onClick={() => onDay(day)}
            >
              {name}
              {isSelected ? <span className={styles.badge}>{date.getDate()}</span> : <span>{date.getDate()}</span>}
            </button>
          )
        })}
      </div>
      <Popover open={monthOpen} onClose={() => setMonthOpen(false)} anchorRef={monthRef} label={t('upcoming.pickDay')} placement="bottom-start">
        <MiniMonth
          todayKey={todayKey}
          initial={weekStart}
          startOfWeek={startOfWeek}
          onPick={(day) => {
            setMonthOpen(false)
            pick(day)
          }}
        />
      </Popover>
    </div>
  )
}

/** The month picker: a month at a time, the past greyed out. */
function MiniMonth({
  todayKey,
  initial,
  startOfWeek,
  onPick
}: {
  todayKey: string
  initial: string
  startOfWeek: 'monday' | 'sunday'
  onPick: (day: string) => void
}): React.JSX.Element {
  const t = useT()
  const first = parseDateKey(initial)
  const [month, setMonth] = useState(new Date(first.getFullYear(), first.getMonth(), 1))
  const today = parseDateKey(todayKey)
  const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1)
  const title = new Intl.DateTimeFormat(t.language, { month: 'short' })
  const narrow = new Intl.DateTimeFormat(t.language, { weekday: 'narrow' })
  const gridStart = parseDateKey(startOfWeekOf(formatDateKey(month), startOfWeek))
  const cells = Array.from({ length: 42 }, (_, index) => addDays(gridStart, index))
  // As the original: weeks already gone are left out (plan E59).
  const weeks = Array.from({ length: 6 }, (_, row) => cells.slice(row * 7, row * 7 + 7)).filter(
    (week) => week.some((date) => date.getMonth() === month.getMonth()) && formatDateKey(week[6]) >= todayKey
  )
  const shift = (delta: number): void => setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1))

  return (
    <div className={styles.mini}>
      <div className={styles.miniHeader}>
        <span className={styles.miniTitle}>
          {capitalize(title.format(month).replace('.', ''))} {month.getFullYear()}
        </span>
        <button
          type="button"
          className={styles.navButton}
          disabled={month <= thisMonth}
          aria-label={t('upcoming.previousMonth')}
          onClick={() => shift(-1)}
        >
          <ChevronLeft size={16} aria-hidden />
        </button>
        <button type="button" className={styles.navButton} aria-label={t('upcoming.thisMonth')} onClick={() => setMonth(thisMonth)}>
          <Circle size={8} aria-hidden />
        </button>
        <button type="button" className={styles.navButton} aria-label={t('upcoming.nextMonth')} onClick={() => shift(1)}>
          <ChevronRight size={16} aria-hidden />
        </button>
      </div>
      <div className={styles.miniGrid} role="grid" aria-label={capitalize(title.format(month))}>
        <div role="row" className={styles.miniRow}>
          {cells.slice(0, 7).map((date) => (
            <span key={date.getDay()} role="columnheader" className={styles.miniWeekday}>
              {narrow.format(date).toUpperCase()}
            </span>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={formatDateKey(week[0])} role="row" className={styles.miniRow}>
            {week.map((date) => {
              const key = formatDateKey(date)
              const inMonth = date.getMonth() === month.getMonth()
              if (!inMonth) return <span key={key} role="gridcell" className={styles.miniEmpty} />
              const weekend = date.getDay() === 0 || date.getDay() === 6
              return (
                <span key={key} role="gridcell">
                  <button
                    type="button"
                    className={styles.miniDay}
                    data-today={key === todayKey || undefined}
                    data-weekend={weekend || undefined}
                    disabled={key < todayKey}
                    aria-label={new Intl.DateTimeFormat(t.language, { day: 'numeric', month: 'long', year: 'numeric' }).format(date)}
                    onClick={() => onPick(key)}
                  >
                    {date.getDate()}
                  </button>
                </span>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
