import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { normalizeText } from '@shared/text'
import { useAnchoredBox } from '../lib/useAnchoredBox'
import { useLayer } from '../lib/layers'
import { useT } from '../lib/useT'
import field from './ChoiceField.module.css'
import styles from './ViewMultiChoice.module.css'

interface Props<T> {
  label: string
  inputId: string
  values: readonly T[]
  items: readonly { value: T; label: string; short?: string; icon: ReactNode }[]
  onToggle: (value: T) => void
  search?: string
  clearMissing?: () => void
}

/** Multiple choices stay open while the user combines priorities or labels.
 * The selected values keep their insertion order even while searching. */
export function ViewMultiChoice<T extends string | number>({
  label, inputId, values, items, onToggle, search, clearMissing
}: Props<T>): React.JSX.Element {
  const t = useT()
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState<number | null>(null)
  const open = cursor !== null
  const needle = normalizeText(query.trim())
  const unavailable = clearMissing && values.some(value => !items.some(item => item.value === value))
  const visible = needle ? items.filter(item => normalizeText(item.label).includes(needle)) : items
  const shown = unavailable && !needle
    ? [{ value: null, label: t('viewOptions.clearMissing'), icon: null }, ...visible] : visible
  const index = Math.min(cursor ?? 0, shown.length - 1)
  const active = open && index >= 0 ? id + '-' + index : undefined
  const names = values.flatMap(value => {
    const item = items.find(entry => entry.value === value)
    return item ? [item.short ?? item.label] : []
  })
  if (unavailable) names.push(t('viewOptions.missing'))
  const summary = names.join(', ') || t('viewOptions.all')
  const close = () => {
    setQuery('')
    setCursor(null)
  }
  const restore = () => {
    close()
    trigger.current?.focus({ preventScroll: true })
    trigger.current?.scrollIntoView({ block: 'nearest' })
  }
  useLayer(open, 'popover', restore)
  useAnchoredBox(trigger, panel, 'choice', open)
  useLayoutEffect(() => {
    if (open) input.current?.focus({ preventScroll: true })
  }, [open])
  useLayoutEffect(() => {
    const node = list.current
    if (!open || !node) return
    const reveal = () => node.children[index]?.scrollIntoView({ block: 'nearest' })
    reveal()
    const observer = new ResizeObserver(reveal)
    observer.observe(node)
    return () => observer.disconnect()
  }, [open, index, query])

  const disabled = (value: T | null) => value !== null && values.length >= 100 && !values.includes(value)
  const choose = (i: number) => {
    const item = shown[i]
    if (!item || disabled(item.value)) return
    setCursor(i)
    if (item.value === null) clearMissing?.()
    else onToggle(item.value)
  }
  const keyDown = (event: React.KeyboardEvent) => {
    const { key } = event
    if (event.nativeEvent.isComposing || event.altKey || event.metaKey || event.ctrlKey) return
    const editing = event.target === input.current
    const count = shown.length
    if (key === 'Tab') {
      if (editing && event.shiftKey) {
        event.preventDefault()
        restore()
      }
      return
    }
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      const step = key === 'ArrowDown' ? 1 : -1
      setCursor(open && count ? (index + step + count) % count : 0)
    } else if (key === 'Enter' || (!editing && key === ' ')) {
      if (!event.repeat) {
        if (open) choose(index)
        else setCursor(0)
      }
    } else if ((key === 'Home' || key === 'End') && !(editing && query)) {
      setCursor(key === 'Home' ? 0 : Math.max(0, count - 1))
    } else if (key.length === 1 && !editing && search) {
      setQuery(key)
      setCursor(0)
    } else return
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div className={styles.field} data-compact="" onKeyDown={keyDown}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) close() }}>
      <button type="button" id={inputId} ref={trigger} className={field.trigger} role="combobox"
        aria-label={label} aria-expanded={open} aria-haspopup="listbox" title={summary}
        aria-controls={open ? id : undefined} aria-activedescendant={search ? undefined : active}
        onClick={() => open ? restore() : setCursor(0)}>
        <span>{summary}</span>
        <ChevronDown size={16} aria-hidden />
      </button>
      {open && (
        <div ref={panel} className={styles.panel} data-search={Boolean(search)}
          onMouseDown={event => { if (event.target !== input.current) event.preventDefault() }}>
          {search && (
            <div className={styles.search}>
              <input ref={input} value={query} placeholder={search} aria-label={search}
                role="combobox" aria-expanded="true" aria-controls={id} aria-autocomplete="list"
                aria-activedescendant={active}
                onChange={event => { setQuery(event.target.value); setCursor(0) }} />
            </div>
          )}
          <div id={id} ref={list} role="listbox" className={styles.list}
            aria-label={label} aria-multiselectable="true">
            {shown.map((item, i) => (
              <div key={item.value ?? ''} role="option" id={id + '-' + i}
                aria-selected={item.value !== null && values.includes(item.value)} aria-disabled={disabled(item.value) || undefined}
                data-active={i === index || undefined} onMouseMove={() => setCursor(i)}
                onClick={() => choose(i)}>
                <span className={styles.check}><Check size={16} aria-hidden /></span>
                {item.icon}
                <span className={styles.label} title={item.label}>{item.label}</span>
              </div>
            ))}
          </div>
          {!shown.length && <div className={styles.notice} role="status">{t('viewOptions.noMatch')}</div>}
          {search && values.length >= 100 && <div className={styles.notice} role="status">{t('viewOptions.limit')}</div>}
        </div>
      )}
    </div>
  )
}
