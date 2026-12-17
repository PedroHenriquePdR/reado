import { useId, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { X } from 'lucide-react'
import { useAnchoredBox } from '../lib/useAnchoredBox'
import styles from './TimeEditor.module.css'

export interface Suggestion {
  value: string
  hint?: string
  instant?: string
}

interface Props {
  inputRef?: RefObject<HTMLInputElement | null>
  label: string
  value: string
  invalid?: boolean
  disabled?: boolean
  onConfirm?: () => void
  describedBy?: string
  options: Suggestion[]
  suggestion?: Suggestion
  onType: (text: string) => void
  onPick: (option: Suggestion) => void
  clear?: { label: string; value: string }
}

/** Editable combobox. Keep focus on the field, including during a pointer
 * selection, so an outside-click handler cannot accept half a choice. */
export function SuggestionField({
  inputRef, label, value, invalid, disabled, describedBy, options, suggestion, onType, onPick, clear, onConfirm
}: Props): React.JSX.Element {
  const id = useId()
  const ownInput = useRef<HTMLInputElement>(null)
  const input = inputRef ?? ownInput
  const list = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<'options' | 'typed' | null>(null)
  const [index, setIndex] = useState(-1)
  const items = mode === 'typed' ? (suggestion ? [suggestion] : []) : options
  const open = mode !== null && items.length > 0
  const active = open && items[index]
  useAnchoredBox(input, list, 'bottom-start', open)

  useLayoutEffect(() => {
    if (open && index >= 0) list.current?.children[index]?.scrollIntoView({ block: 'nearest' })
  }, [open, index])

  const close = () => {
    setMode(null)
    setIndex(-1)
  }
  const pick = (option: Suggestion) => {
    input.current?.focus()
    onPick(option)
    close()
  }
  const keyDown = (event: React.KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return
    const key = event.key
    if (onConfirm && key === 'Enter' && !active) {
      event.preventDefault()
      event.stopPropagation()
      close()
      onConfirm()
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault()
      event.stopPropagation()
      const count = open ? items.length : options.length
      if (!open) setMode('options')
      setIndex(key === 'ArrowDown' ? (index + 1) % count : (index <= 0 ? count : index) - 1)
    } else if (open && (key === 'Home' || key === 'End')) {
      event.preventDefault()
      setIndex(key === 'Home' ? 0 : items.length - 1)
    } else if (open && (key === 'Tab' || (key === 'Enter' && active))) {
      event.preventDefault()
      event.stopPropagation()
      if (active) pick(active)
      else if (mode === 'typed' && suggestion) pick(suggestion)
      else close()
    }
  }

  return (
    <div className={styles.field}>
      <input
        ref={input}
        disabled={disabled}
        role="combobox"
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? describedBy : undefined}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={active ? id + '-' + index : undefined}
        value={value}
        onFocus={event => event.currentTarget.select()}
        onClick={() => { setIndex(-1); setMode('options') }}
        onChange={event => {
          setIndex(-1)
          setMode('typed')
          onType(event.target.value)
        }}
        onBlur={event => {
          // A typed end must be resolved on the date the user is clicking.
          // Tab and explicit selection have already committed a duration.
          const choosingDay = event.relatedTarget instanceof Element &&
            event.relatedTarget.closest('[data-day], [data-schedule-day]')
          if (!choosingDay && mode === 'typed' && suggestion) onPick(suggestion)
          close()
        }}
        onKeyDown={keyDown}
        autoComplete="off"
        spellCheck={false}
      />
      {clear ? (
        <button type="button" aria-label={clear.label} title={clear.label}
          onClick={() => pick({ value: clear.value })}>
          <X size={16} aria-hidden />
        </button>
      ) : null}
      {open && (
        <div ref={list} id={id} className={styles.list} role="listbox" aria-label={label}>
          {items.map((option, i) => (
            <div
              key={i}
              id={id + '-' + i}
              role="option"
              aria-selected={i === index}
              onMouseDown={event => event.preventDefault()}
              onClick={() => pick(option)}
            >
              {option.value}
              {option.hint && <span>{option.hint}</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
