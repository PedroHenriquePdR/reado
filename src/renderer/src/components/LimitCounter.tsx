import { limitCounter } from '@shared/limits'
import styles from './LimitCounter.module.css'

/**
 * "1800/2000" near a text limit (plan E47b), as the original's counter;
 * red past it. Polite, so a screen reader hears it without being cut off.
 */
export function LimitCounter({ length, limit }: { length: number; limit: number }): React.JSX.Element | null {
  const counter = limitCounter(length, limit)
  if (!counter) return null
  return (
    <span className={styles.counter} data-over={counter.over || undefined} aria-live="polite" data-limit-counter="">
      {counter.text}
    </span>
  )
}
