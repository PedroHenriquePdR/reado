import { Fragment, useId, useLayoutEffect, useRef, useState } from 'react'
import { Hash, Inbox, Plus, Rows3, Tag, UserRound } from 'lucide-react'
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
  /** Close the list for the current token, without choosing an option. */
  dismiss: () => void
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
  const list = useRef<HTMLUListElement>(null)
  const projects = useAppStore((store) => store.projects)
  const sections = useAppStore((store) => store.sections)
  const labels = useAppStore((store) => store.labels)
  const [caret, setCaret] = useState<number | null>(null)
  const [active, remember] = useState<{ query: string; option: string }>()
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
    ? triggerOptions(trigger, state.value.slice(0, trigger.start), {
        projects, sections, labels, inbox: t('sidebar.inbox'), selectedProjectId: state.parsed.projectId,
        explicitProject: state.parsed.destinationSelected
      }, state.parsed.destinationSelected ? state.parsed.projectId : defaultProjectId)
    : []
  const key = trigger ? `${trigger.start}:${state.value}` : null
  const open = trigger !== null && options.length > 0 && dismissedAt !== key
  const identity = (option: TriggerOption) => option.inbox ? 'inbox' : option.kind + ':' + (option.id ?? option.name)
  // Remember the initial highlight too. A refresh can replace the first
  // result by a homonym or by "Create" before the user presses any key.
  const first = options.length ? identity(options[0]) : null
  useLayoutEffect(() => {
    if (open && key && first && key !== active?.query) remember({ query: key, option: first })
  }, [open, key, first, active])
  const current = active && key === active.query ? options.findIndex(item => identity(item) === active.option) : 0
  const setActive = (index: number) => {
    if (key && options[index]) remember({ query: key, option: identity(options[index]) })
  }
  const advance = (step: number) => {
    const from = current < 0 && step < 0 ? 0 : current
    setActive((from + step + options.length) % options.length)
  }

  const dismiss = () => setDismissedAt(key)
  useLayer(open, 'popover', dismiss)
  // Position in the existing form (including a short, scrolled board
  // column). The popup must not push the form's actions below the fold.
  useLayoutEffect(() => {
    const node = list.current
    const input = inputRef.current
    if (!open || !node || !input) return
    const form = input.closest('form')
    const row = form?.firstElementChild ?? input
    const zoom = row.closest('[data-motion="zoom"]')
    let visibleHeight = 0
    const place = () => {
      const rect = row.getBoundingClientRect()
      // The reference overlaps the lower edge of a single row of actions.
      // When chips wrap, the send button itself moves down. Keep its hit area
      // clear, including when a resize moves it while the list stays open.
      const defaultTop = rect.bottom + (zoom ? 29 : 5)
      const submit = form?.querySelector('button[type="submit"]')
      const button = submit?.getBoundingClientRect()
      const belowButton = button && button.top + button.height / 2 >= defaultTop ? button.bottom + 1 : defaultTop
      const available = window.innerHeight - 8
      const top = available - belowButton >= 33 ? belowButton : defaultTop
      const below = available - top
      const above = rect.top - 13
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8))
      // With a multiline description in the 210px global window, there may
      // be less than one full option below the buttons. Leave them on the right.
      const controls = submit?.previousElementSibling?.getBoundingClientRect() ?? button
      const right = controls && top < belowButton ? controls.left - 8 : window.innerWidth - 8
      const width = Math.min(rect.width, Math.max(120, right - left), window.innerWidth - 16)
      // In the 210px global window, scroll the suggestions without covering the editor.
      const under = below >= Math.min(160, node.scrollHeight) || below >= above
      node.style.maxHeight = Math.max(32, Math.min(160, under ? below : above)) + 'px'
      const y = under ? top : rect.top - node.offsetHeight - 5
      Object.assign(node.style, {
        width: width + 'px',
        left: left + 'px',
        top: Math.max(8, y) + 'px'
      })
      // Preserve the keyboard highlight on resize without fighting wheel scrolling.
      if (visibleHeight !== node.clientHeight) {
        visibleHeight = node.clientHeight
        node.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
      }
    }
    const observer = new ResizeObserver(place)
    observer.observe(row)
    if (form) observer.observe(form)
    observer.observe(node)
    place()
    // ResizeObserver does not fire when the entrance transform ends.
    zoom?.addEventListener('animationend', place)
    zoom?.addEventListener('animationcancel', place)
    window.addEventListener('resize', place)
    document.addEventListener('scroll', place, true)
    return () => {
      observer.disconnect()
      zoom?.removeEventListener('animationend', place)
      zoom?.removeEventListener('animationcancel', place)
      window.removeEventListener('resize', place)
      document.removeEventListener('scroll', place, true)
    }
  }, [open, inputRef])
  useLayoutEffect(() => {
    if (open) list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [open, current, key])

  const choose = (option: TriggerOption): void => {
    if (!trigger) return
    const next = option.inbox
      ? { value: state.value.slice(0, trigger.start) + state.value.slice(trigger.end), caret: trigger.start }
      : applyTriggerChoice(state.value, trigger, option.name, projects)
    if (option.inbox) state.chooseProject({ projectId: null, sectionId: null })
    else if (trigger.sigil === '@' || trigger.sigil === '%') state.chooseLabelToken(option.id ?? null, option.name)
    else if (option.id) state.chooseToken(trigger.sigil, option.id)
    state.setValue(next.value)
    setCaret(next.caret)
    remember(undefined)
    pendingCaret.current = next.caret
  }

  const firstProject = trigger?.sigil === '#' ? options.findIndex(item => item.id) : -1
  const optionId = (index: number): string => `${listId}-${index}`
  const Icon = trigger?.sigil === '#' ? Hash : trigger?.sigil === '/' ? Rows3 : Tag

  return {
    inputProps: {
      'aria-autocomplete': 'list',
      ...(open ? { 'aria-controls': listId, 'aria-activedescendant': current < 0 ? undefined : optionId(current) } : {})
    },
    dismiss,
    syncCaret: (value) => {
      if (value !== caret) remember(undefined)
      setCaret(value)
    },
    handleKey: (event) => {
      if (event.nativeEvent.isComposing) return false
      // The first keydown may have closed the list. Do not submit on its repeat.
      if (event.key === 'Enter' && event.repeat) {
        event.preventDefault()
        return true
      }
      if (!open) return false
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        advance(event.key === 'ArrowDown' ? 1 : -1)
        return true
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault()
        if (current >= 0 && !event.repeat) choose(options[current])
        return true
      }
      return false
    },
    list: open ? (
      <ul ref={list} id={listId} role="listbox" tabIndex={0} aria-activedescendant={current < 0 ? undefined : optionId(current)}
        className={styles.picker} aria-label={t('quickAdd.picker.label')}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            advance(event.key === 'ArrowDown' ? 1 : -1)
          } else if (event.key === 'Enter') {
            if (current >= 0 && !event.repeat) choose(options[current])
          } else return
          event.preventDefault()
        }}>
        {options.map((option, index) => {
          const Symbol = option.kind === 'create' ? Plus : option.inbox ? Inbox : Icon
          return (
            <Fragment key={identity(option)}>
              {index === firstProject && (
                <li role="presentation" className={styles.group}>
                  <UserRound size={18} aria-hidden />{t('sidebar.projects')}
                </li>
              )}
              <li id={optionId(index)} role="option" aria-selected={index === current}
                className={styles.pickerOption}
                style={{ paddingLeft: option.depth === undefined ? 8 : 20 + option.depth * 12 }}
                onMouseDown={event => event.preventDefault()}
                onMouseMove={() => setActive(index)} onClick={() => choose(option)}>
                <Symbol size={24} aria-hidden />
                <span>{option.kind === 'create' ? t('quickAdd.picker.create', { name: option.name })
                  : option.display ?? option.name}</span>
                {option.context && <span className={styles.context}>{option.context}</span>}
              </li>
            </Fragment>
          )
        })}
      </ul>
    ) : null
  }
}
