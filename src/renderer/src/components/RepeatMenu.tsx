import { useLayoutEffect, useRef, type RefObject } from 'react'
import { Ban, CalendarDays, Repeat2, Settings2 } from 'lucide-react'
import { parseDateKey } from '@shared/date'
import { useAnchoredBox } from '../lib/useAnchoredBox'
import { useT } from '../lib/useT'
import styles from './RecurrenceEditor.module.css'

interface Props {
  anchor: RefObject<HTMLElement | null>
  day: string
  repeating: boolean
  onChoose: (rule: string | null) => void
  onCustomize: () => void
  onDismiss: () => void
}

export function RepeatMenu({ anchor, day, repeating, onChoose, onCustomize, onDismiss }: Props): React.JSX.Element {
  const t = useT()
  const ref = useRef<HTMLDivElement>(null)
  useAnchoredBox(anchor, ref, 'bottom-start')
  useLayoutEffect(() => { ref.current?.focus({ preventScroll: true }) }, [])
  useLayoutEffect(() => {
    const outside = (event: PointerEvent) => {
      const target = event.target
      if (target instanceof Node && !ref.current?.contains(target) && !anchor.current?.contains(target)) onDismiss()
    }
    document.addEventListener('pointerdown', outside, true)
    return () => document.removeEventListener('pointerdown', outside, true)
  }, [anchor, onDismiss])
  const date = parseDateKey(day)
  const items = [
    { label: t('recurrence.describe.daily', { count: 1 }), rule: 'FREQ=DAILY' },
    { label: t('recurrence.describe.weekly', { count: 1 }), rule: 'FREQ=WEEKLY',
      hint: new Intl.DateTimeFormat(t.language, { weekday: 'long' }).format(date) },
    { label: t('recurrenceEditor.workdays'), rule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
      hint: t('recurrenceEditor.range') },
    { label: t('recurrence.describe.monthly', { count: 1 }), rule: 'FREQ=MONTHLY',
      hint: t('recurrence.describe.monthDay', { day: date.getDate() }) },
    { label: t('recurrence.describe.yearly', { count: 1 }), rule: 'FREQ=YEARLY',
      hint: new Intl.DateTimeFormat(t.language, { day: 'numeric', month: 'long' }).format(date) }
  ]
  const keyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const rows = Array.from(event.currentTarget.querySelectorAll('button'))
    const current = rows.findIndex(row => row === document.activeElement)
    const last = rows.length - 1
    let target: number
    switch (event.key) {
      case 'Home': target = 0; break
      case 'End': target = last; break
      case 'ArrowDown': target = current === last ? 0 : current + 1; break
      case 'ArrowUp': target = current <= 0 ? last : current - 1; break
      case 'Tab':
        onDismiss()
        anchor.current?.focus()
        return
      default: return
    }
    event.preventDefault()
    event.stopPropagation()
    rows[target].focus()
  }
  return (
    <div ref={ref} className={styles.menu} role="menu" aria-label={t('recurrenceEditor.field')}
      tabIndex={-1} onKeyDown={keyDown}>
      {repeating && (
        <button type="button" role="menuitem" tabIndex={-1} onClick={() => onChoose(null)}>
          <Ban size={18} aria-hidden />{t('recurrenceEditor.remove')}
        </button>
      )}
      {items.map(({ label, rule, hint }) => {
        const Icon = hint ? CalendarDays : Repeat2
        return (
          <button key={rule} type="button" role="menuitem" tabIndex={-1} onClick={() => onChoose(rule)}>
            <Icon size={18} strokeWidth={1.5} aria-hidden />
            <span>{label}{hint && <span> ({hint})</span>}</span>
          </button>
        )
      })}
      <button type="button" role="menuitem" tabIndex={-1} onClick={onCustomize}>
        <Settings2 size={18} aria-hidden />{t('recurrenceEditor.customize')}
      </button>
    </div>
  )
}
