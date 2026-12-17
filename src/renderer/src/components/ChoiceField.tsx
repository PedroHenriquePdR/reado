import { useId, useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { useAnchoredBox } from '../lib/useAnchoredBox'
import { useLayer } from '../lib/layers'
import styles from './ChoiceField.module.css'

interface Choice<T> {
  value: T
  label: string
}

interface Props<T> {
  label: string
  value: T
  options: readonly Choice<T>[]
  onChange: (value: T) => void
  className?: string
  disabled?: boolean
  inputId?: string
  compact?: boolean
}

/** A select-only combobox. Browse without changing the saved value.
 * Keeping the focus on the trigger also keeps the surrounding dialog's
 * Tab order intact when the list opens above it. */
export function ChoiceField<T extends string | number>({
  label, value, options, onChange, className, disabled, inputId, compact
}: Props<T>): React.JSX.Element {
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [cursor, setValue] = useState<T | null>(null)
  const setCursor = (index: number | null) => setValue(index === null ? null : options[index]?.value ?? null)
  const selected = options.findIndex(item => item.value === value)
  const open = cursor !== null && !disabled && options.length > 0
  // The hovered or focused option can be removed while the list is open.
  const index = options.findIndex(item => item.value === cursor)
  const close = () => setCursor(null)
  useLayer(open, 'popover', close)
  useAnchoredBox(button, list, compact ? 'choice' : 'bottom-start', open)
  useLayoutEffect(() => {
    if (open) list.current?.children[index]?.scrollIntoView({ block: 'nearest' })
  }, [open, index])
  const choose = (item: Choice<T>) => {
    close()
    onChange(item.value)
  }
  const keyDown = (event: React.KeyboardEvent) => {
    const count = options.length
    const key = event.key
    if (!count || event.nativeEvent.isComposing) return
    if (key === 'Tab') return close()
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      const delta = key === 'ArrowDown' ? 1 : -1
      const from = index < 0 && delta < 0 ? 0 : index
      setCursor(open ? (from + delta + count) % count : Math.max(0, selected))
    } else if (key === 'Home' || key === 'End') {
      setCursor(key === 'Home' ? 0 : count - 1)
    } else if (key === 'Enter' || key === ' ') {
      if (!event.repeat) {
        if (!open) setCursor(Math.max(0, selected))
        else if (index >= 0) choose(options[index])
      }
    } else if (key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
      const start = open ? index : selected
      for (let i = 1; i <= count; i++) {
        const next = (start + i) % count
        if (options[next].label.toLowerCase().startsWith(key.toLowerCase())) {
          setCursor(next)
          break
        }
      }
    } else return
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div className={className} data-compact={compact || undefined}>
      <button type="button" id={inputId} ref={button} className={styles.trigger} role="combobox"
        aria-label={label} aria-expanded={open} aria-haspopup="listbox"
        aria-controls={open ? id : undefined} aria-activedescendant={open && index >= 0 ? id + '-' + index : undefined}
        disabled={disabled || !options.length} onKeyDown={keyDown} onBlur={close}
        onClick={() => setCursor(open ? null : Math.max(0, selected))}>
        <span>{options[selected]?.label}</span>
        <ChevronDown size={16} aria-hidden />
      </button>
      {open && (
        <div ref={list} id={id} className={styles.list} role="listbox" aria-label={label}
          onMouseDown={event => event.preventDefault()}>
          {options.map((item, i) => (
            <div key={item.value} id={id + '-' + i} role="option" aria-selected={i === selected}
              data-active={i === index || undefined} onMouseMove={() => setCursor(i)}
              onClick={() => choose(item)}>
              <Check size={16} aria-hidden />
              <span title={item.label}>{item.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
