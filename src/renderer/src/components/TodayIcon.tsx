import { Calendar } from 'lucide-react'
import { calendarIcon } from './iconGeometry'
import styles from './TodayIcon.module.css'

/** The day follows the same local clock as the task list, including after sleep. */
export function TodayIcon({ now }: { now: Date }): React.JSX.Element {
  return (
    <span aria-hidden="true" className={styles.icon} data-calendar-day={now.getDate()}>
      <Calendar {...calendarIcon} />
    </span>
  )
}
