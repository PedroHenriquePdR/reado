import { Fragment, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { bindingKeys, COMMANDS, type CommandId, type CommandSpec } from '../lib/commands'
import { layers } from '../lib/layers'
import { useT } from '../lib/useT'
import styles from './CommandHint.module.css'

/** No extra wrapper or event handlers on each task. */
export function hint(label: string, command?: CommandId, side: 'top' | 'bottom' | 'right' = 'top') {
  return { 'data-hint': label, 'data-hint-command': command, 'data-hint-side': side }
}

const gap = 3
const edge = 8
function position(bubble: HTMLElement, anchor: HTMLElement): void {
  const a = anchor.getBoundingClientRect()
  const { width, height } = bubble.getBoundingClientRect()
  const side = anchor.dataset.hintSide
  let x = a.left + (a.width - width) / 2
  let y = a.top - gap - height
  if (side === 'right' && a.right + gap + width <= innerWidth - edge) {
    x = a.right + gap
    y = a.top + (a.height - height) / 2
  } else if (y < edge || (side === 'bottom' && a.bottom + height + gap <= innerHeight - edge)) {
    y = a.bottom + gap
  }
  bubble.style.left = Math.round(Math.max(edge, Math.min(x, innerWidth - width - edge))) + 'px'
  bubble.style.top = Math.round(Math.max(edge, Math.min(y, innerHeight - height - edge))) + 'px'
}

function target(node: EventTarget | null): HTMLElement | null {
  return node instanceof Element ? node.closest<HTMLElement>('[data-hint]') : null
}

function available(button: HTMLElement): boolean {
  return button.isConnected && !button.closest('[inert], [hidden], [data-dropping]') &&
    button.getAttribute('aria-expanded') !== 'true' &&
    !layers.blocksShortcuts(!!button.closest('[aria-modal="true"]')) &&
    !document.querySelector('[data-task-dragging]') &&
    button.checkVisibility({ visibilityProperty: true })
}

/** A single tooltip for the window, including controls rendered in portals. */
export function CommandHint(): React.JSX.Element | null {
  const t = useT()
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)

  useLayoutEffect(() => {
    const controller = new AbortController()
    const options = { capture: true, signal: controller.signal }
    let timer: number | undefined
    let pending: HTMLElement | null = null
    let current: HTMLElement | null = null

    // A control can disappear without pointerout, for example when
    // another window changes the list. Clear the timer and target as well.
    const observer = new MutationObserver(() => {
      if (current && !available(current)) dismiss()
    })
    const dismiss = (): void => {
      observer.disconnect()
      clearTimeout(timer)
      pending = null
      current = null
      setAnchor(null)
    }
    const enter = (button: HTMLElement): void => {
      if (button === pending) return
      clearTimeout(timer)
      if (!available(button)) return dismiss()
      pending = button
      const reveal = (): void => {
        if (!available(button)) return dismiss()
        if (!current) {
          observer.observe(document.body, {
            childList: true, subtree: true, attributes: true,
            attributeFilter: ['hidden', 'inert', 'aria-expanded', 'data-dropping', 'data-task-dragging']
          })
        }
        current = button
        setAnchor(button)
      }
      if (current) reveal()
      else timer = window.setTimeout(reveal, 750)
    }
    const leave = (): void => {
      clearTimeout(timer)
      pending = null
      if (current) timer = window.setTimeout(dismiss, 100)
    }
    const onBubble = (el: EventTarget | null): boolean => el instanceof Node && !!ref.current?.contains(el)
    document.addEventListener('pointerover', event => {
      if (event.buttons || event.pointerType === 'touch') return
      if (onBubble(event.target)) {
        clearTimeout(timer)
        return
      }
      const button = target(event.target)
      if (button && button !== target(event.relatedTarget)) enter(button)
    }, options)
    document.addEventListener('pointerout', event => {
      if (onBubble(event.target)) {
        if (!onBubble(event.relatedTarget)) leave()
      } else if (pending && target(event.target) === pending && target(event.relatedTarget) !== pending) {
        leave()
      }
    }, options)
    document.addEventListener('focusin', event => {
      const button = target(event.target)
      if (button?.matches(':focus-visible')) enter(button)
      else dismiss()
    }, options)
    // Hints do not own navigation, Escape, or a drag. Layers still receive
    // the original key even if the pointer is over one of their controls.
    document.addEventListener('focusout', dismiss, options)
    document.addEventListener('pointerdown', dismiss, options)
    document.addEventListener('pointercancel', dismiss, options)
    document.addEventListener('scroll', dismiss, options)
    window.addEventListener('keydown', dismiss, options)
    window.addEventListener('resize', dismiss, options)
    window.addEventListener('blur', dismiss, options)
    const unsubscribe = layers.subscribe(dismiss)
    return () => {
      clearTimeout(timer)
      observer.disconnect()
      controller.abort()
      unsubscribe()
    }
  }, [])

  useLayoutEffect(() => {
    const bubble = ref.current
    if (!anchor || !bubble) return
    const describedBy = 'aria-describedby'
    const existing = anchor.getAttribute(describedBy)
    anchor.setAttribute(describedBy, existing ? existing + ' ' + id : id)
    position(bubble, anchor)
    return () => {
      const remaining = anchor.getAttribute(describedBy)?.split(/\s+/).filter(token => token !== id).join(' ')
      if (remaining) anchor.setAttribute(describedBy, remaining)
      else anchor.removeAttribute(describedBy)
    }
  }, [anchor, id])

  if (!anchor) return null
  const command: CommandSpec | undefined = COMMANDS.find(item => item.id === anchor.dataset.hintCommand)
  const binding = command?.bindings[0]
  return createPortal(
    <div role="tooltip" id={id} ref={ref} className={styles.hint}>
      <span>{anchor.dataset.hint}</span>
      {binding ? (
        <span className={styles.keys} data-sequence={binding.after ? true : undefined}>
          {bindingKeys(binding, t('commands.space')).map((key, index) => (
            <Fragment key={index}>
              {binding.after && index === 1 ? <span>{t('commands.then')}</span> : null}
              <kbd>{key}</kbd>
            </Fragment>
          ))}
        </span>
      ) : null}
    </div>,
    document.body
  )
}
