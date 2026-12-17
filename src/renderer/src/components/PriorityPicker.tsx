import { useId, useLayoutEffect, useState, type RefObject } from 'react'
import { Check, Flag } from 'lucide-react'
import type { Priority } from '@shared/types'
import { PRIORITY_COLORS } from '../lib/colors'
import { useT } from '../lib/useT'
import { Popover } from './Popover'
import styles from './PriorityPicker.module.css'

interface Props {
  open: boolean
  onClose: () => void
  anchorRef: RefObject<HTMLElement | null>
  value: Priority
  onChange: (value: Priority) => void
  returnRef?: RefObject<HTMLElement | null>
}

const levels = [1, 2, 3, 4] as const

/** Browsing changes only the highlight. Keep the check mark on the saved choice. */
export function PriorityPicker({ open, onClose, anchorRef, value, onChange, returnRef }: Props): React.JSX.Element {
  const t = useT()
  const id = useId()
  const [cursor, setCursor] = useState<Priority>()
  const active = cursor ?? value
  useLayoutEffect(() => {
    if (!open) setCursor(undefined)
  }, [open])
  const choose = (priority: Priority) => {
    onClose()
    if (priority !== value) onChange(priority)
    const focus = returnRef ?? anchorRef
    focus.current?.focus()
  }
  const label = t('taskPanel.priority')

  return (
    <Popover open={open} onClose={onClose} anchorRef={anchorRef} returnRef={returnRef}
      label={label} placement="picker" className={styles.dialog}>
      <div role="listbox" tabIndex={0} aria-label={label}
        className={styles.list} aria-activedescendant={id + active}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing || event.ctrlKey || event.altKey || event.metaKey) return
          const key = event.key
          if (key === 'Home') setCursor(1)
          else if (key === 'End') setCursor(4)
          else if (key === 'ArrowUp') setCursor(levels[(active + 2) % 4])
          else if (key === 'ArrowDown') setCursor(levels[active % 4])
          else if (key === 'Enter' || key === ' ' || /^[1-4]$/.test(key)) {
            if (!event.repeat) choose(levels[Number(key) - 1] ?? active)
          } else return
          event.preventDefault()
          event.stopPropagation()
        }}>
        {levels.map(priority => (
          <div key={priority} role="option" aria-selected={value === priority}
            data-active={priority === active || undefined} id={id + priority}
            onMouseMove={() => setCursor(priority)}
            onMouseDown={event => event.preventDefault()} onClick={() => choose(priority)}>
            <Flag size={24} strokeWidth={1.6} color={PRIORITY_COLORS[priority]}
              fill={priority < 4 ? PRIORITY_COLORS[priority] : 'none'} aria-hidden />
            {t('taskMenu.priorityItem', { priority })}
            <Check size={14} aria-hidden />
          </div>
        ))}
      </div>
    </Popover>
  )
}
