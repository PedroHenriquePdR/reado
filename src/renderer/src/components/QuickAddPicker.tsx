import { useId, useLayoutEffect, useRef, useState } from 'react'
import { Hash, Plus, Rows3, Tag } from 'lucide-react'
import { placeCaret } from './RichField'
import { useLayer } from '../lib/layers'
import { activeTrigger, applyTriggerChoice, triggerOptions, type TriggerOption } from '../lib/quickAddTrigger'
import type { QuickAddState } from '../lib/useQuickAdd'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import styles from './QuickAddPreview.module.css'

export interface TriggerPicker {
  /**
   * Attributes of the title field. It stays a textbox (every place and test
   * finds it so); aria-activedescendant names the option in use.
   */
  inputProps: {
    'aria-controls'?: string
    'aria-autocomplete': 'list'
    'aria-activedescendant'?: string
  }
  /** Call with the field's cursor after every change, click or selection. */
  syncCaret: (caret: number | null) => void
  /** Arrows, Enter and Tab while the list is open; true when used. */
  handleKey: (event: React.KeyboardEvent<HTMLDivElement>) => boolean
  list: React.JSX.Element | null
}

/**
 * The picker of "Adicionar tarefa" (plan E20a): `#`, `/`, `@` or `%` at the
 * start of a word lists projects, sections or labels, with "Criar …" for a
 * new name. Esc closes only the list (it is a popover layer).
 */
export function useTriggerPicker(
  state: QuickAddState,
  inputRef: React.RefObject<HTMLDivElement | null>,
  defaultProjectId: string | null = null
): TriggerPicker {
  const t = useT()
  const listId = useId()
  const projects = useAppStore((store) => store.projects)
  const sections = useAppStore((store) => store.sections)
  const labels = useAppStore((store) => store.labels)
  const [caret, setCaret] = useState<number | null>(null)
  const [active, setActive] = useState(0)
  const [dismissedAt, setDismissedAt] = useState<string | null>(null)
  // Where the cursor goes after a choice: applied right after React writes
  // the new value, before the next key (a requestAnimationFrame came late
  // when typing fast and moved the cursor back).
  const pendingCaret = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (pendingCaret.current === null) return
    placeCaret(inputRef.current, pendingCaret.current)
    pendingCaret.current = null
  })

  const activeToken = caret === null ? null : activeTrigger(state.value, caret)
  const trigger = state.fixedProject && (activeToken?.sigil === '#' || activeToken?.sigil === '/') ? null : activeToken
  const options = trigger
    ? triggerOptions(trigger, state.value.slice(0, trigger.start), { projects, sections, labels }, defaultProjectId)
    : []
  const key = trigger ? `${trigger.start}:${state.value}` : null
  const open = trigger !== null && options.length > 0 && dismissedAt !== key
  const current = Math.min(active, Math.max(options.length - 1, 0))

  useLayer(open, 'popover', () => setDismissedAt(key))

  const choose = (option: TriggerOption): void => {
    if (!trigger) return
    const next = applyTriggerChoice(state.value, trigger, option.name, projects)
    state.setValue(next.value)
    setCaret(next.caret)
    setActive(0)
    pendingCaret.current = next.caret
  }

  const optionId = (index: number): string => `${listId}-${index}`
  const Icon = trigger?.sigil === '#' ? Hash : trigger?.sigil === '/' ? Rows3 : Tag

  return {
    inputProps: {
      'aria-autocomplete': 'list',
      ...(open ? { 'aria-controls': listId, 'aria-activedescendant': optionId(current) } : {})
    },
    syncCaret: (value) => {
      setCaret(value)
      setActive(0)
    },
    handleKey: (event) => {
      if (!open) return false
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const step = event.key === 'ArrowDown' ? 1 : -1
        setActive((current + step + options.length) % options.length)
        return true
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault()
        choose(options[current])
        return true
      }
      return false
    },
    list: open ? (
      <ul id={listId} role="listbox" className={styles.picker} aria-label={t('quickAdd.picker.label')}>
        {options.map((option, index) => (
          <li
            key={`${option.kind}:${option.name}`}
            id={optionId(index)}
            role="option"
            aria-selected={index === current}
            className={styles.pickerOption}
            // Keep the focus in the title field.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(option)}
          >
            {option.kind === 'create' ? <Plus size={13} aria-hidden="true" /> : <Icon size={13} aria-hidden="true" />}
            {option.kind === 'create' ? t('quickAdd.picker.create', { name: option.name }) : option.name}
          </li>
        ))}
      </ul>
    ) : null
  }
}
