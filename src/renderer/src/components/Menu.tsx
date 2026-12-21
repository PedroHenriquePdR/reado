import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject
} from 'react'
import { createPortal } from 'react-dom'
import clsx from 'clsx'
import { ChevronRight } from 'lucide-react'
import { useLayer } from '../lib/layers'
import { moveIndex, typeaheadIndex } from '../lib/menuNavigation'
import { computePosition, type Box, type Placement } from '../lib/popoverPosition'
import { menuHint } from '../lib/menuHint'
import styles from './Menu.module.css'

export interface MenuEntry {
  id: string
  label?: string
  icon?: ReactNode
  danger?: boolean
  disabled?: boolean
  separator?: boolean
  /** Shortcut shown at the end of the item (e.g. "Ctrl+]"). */
  hint?: string
  onSelect?: () => void
  /** A picker that stays above its parent menu until dismissed. */
  dialog?: { open: boolean; show: (anchor: HTMLButtonElement) => void }
  /** Submenu. */
  items?: MenuEntry[]
  /** A group's title with its shortcut, as the original's "Data T" (plan E64). */
  heading?: boolean
  /**
   * An icon-only item; those in a row sit side by side, as the original's
   * date and priority rows (plan E64). The label is its accessible name.
   */
  compact?: boolean
  /** The current choice in a row (e.g. the task's priority). */
  current?: boolean
}

interface MenuProps {
  /** Optional style for the root menu only. */
  className?: string
  open: boolean
  /** Accessible name of the menu. */
  label: string
  items: MenuEntry[]
  onClose: () => void
  /** The trigger: the menu hangs from it and gives the focus back to it. */
  anchorRef: RefObject<HTMLElement | null>
  /** Context menu: opens at the pointer instead of under the trigger. */
  point?: { x: number; y: number } | null
  placement?: Placement
}

const ROOT_ATTRIBUTE = 'data-menu-root'

function boxOf(element: Element | null | undefined): Box {
  const rect = element?.getBoundingClientRect()
  return rect
    ? { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
    : { x: 0, y: 0, width: 0, height: 0 }
}

/**
 * Accessible menu in a portal (plan E11 infra): arrows, Home/End, typing a
 * letter, submenus with →/←, Enter/Space to choose. Esc closes the top level
 * open (lib/layers) and, like Tab, gives the focus back to the trigger.
 */
export function Menu({
  className,
  open,
  label,
  items,
  onClose,
  anchorRef,
  point = null,
  placement = 'bottom-end'
}: MenuProps): React.JSX.Element | null {
  const rootId = useId()
  const closeAndFocus = (): void => {
    onClose()
    anchorRef.current?.focus()
  }
  useLayer(open, 'popover', closeAndFocus)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target instanceof Element ? event.target : null
      if (!target) return
      if (target.closest(`[${ROOT_ATTRIBUTE}]`)?.getAttribute(ROOT_ATTRIBUTE) === rootId) return
      // The trigger toggles the menu by itself.
      if (anchorRef.current?.contains(target)) return
      onClose()
    }
    const onResize = (): void => onClose()
    document.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('resize', onResize)
    window.addEventListener('blur', onResize)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('blur', onResize)
    }
  }, [open, onClose, anchorRef, rootId])

  if (!open) return null

  return createPortal(
    <MenuList
      className={className}
      rootId={rootId}
      label={label}
      items={items}
      anchor={() =>
        point ? { x: point.x, y: point.y, width: 0, height: 0 } : boxOf(anchorRef.current)
      }
      placement={point && placement !== 'bottom-center' ? 'bottom-start' : placement}
      level={0}
      onChoose={(entry) => {
        onClose()
        // Focus first: a dialog opened by the item then gives it back here.
        anchorRef.current?.focus()
        entry.onSelect?.()
      }}
      onCancel={closeAndFocus}
    />,
    document.body
  )
}

interface MenuListProps {
  className?: string
  rootId: string
  label: string
  items: MenuEntry[]
  anchor: () => Box
  placement: Placement
  level: number
  onChoose: (entry: MenuEntry) => void
  onCancel: () => void
  /** Submenus: ← or Esc go back to the parent item. */
  onBack?: () => void
}

function MenuList({
  className,
  rootId,
  label,
  items,
  anchor,
  placement,
  level,
  onChoose,
  onCancel,
  onBack
}: MenuListProps): React.JSX.Element {
  const listRef = useRef<HTMLDivElement | null>(null)
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([])
  const [active, setActive] = useState(() => moveIndex(items, -1, 'ArrowDown'))
  const [submenu, setSubmenu] = useState<number | null>(null)
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null)
  const suspended = items.some(item => item.dialog?.open)
  const typed = useRef({ text: '', at: 0 })
  useLayer(level > 0, 'popover', onBack)

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const place = () => {
      const next = computePosition(
        anchor(),
        { width: list.offsetWidth, height: list.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight },
        placement
      )
      setPosition(old => old && old.left === next.left && old.top === next.top ? old : next)
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(list)
    // The submenu is a sibling in the portal. A scrolled parent moves the
    // anchor without resizing it. Do not recalculate on the child's scroll.
    const scroll = (event: Event) => {
      if (level > 0 && event.target !== list) place()
    }
    document.addEventListener('scroll', scroll, true)
    return () => {
      observer.disconnect()
      document.removeEventListener('scroll', scroll, true)
    }
  }, [level, placement, anchor])

  const ready = position !== null
  // Commit focus with tabIndex. A deferred hover effect could otherwise
  // take focus back after onChoose returned it to the dialog's trigger.
  useLayoutEffect(() => {
    if (!ready || suspended || submenu !== null) return
    // Even an all-disabled submenu needs a keyboard target for Left and Esc.
    if (active < 0) listRef.current?.focus()
    else itemRefs.current[active]?.focus()
  }, [active, ready, submenu, suspended])

  const choose = (index: number): void => {
    if (suspended) return
    const entry = items[index]
    if (!entry || entry.disabled || entry.separator) return
    if (entry.dialog) {
      const button = itemRefs.current[index]
      if (button) {
        setActive(index)
        setSubmenu(null)
        entry.dialog.show(button)
      }
      return
    }
    if (entry.items) {
      setActive(index)
      setSubmenu(index)
      return
    }
    onChoose(entry)
  }

  const onKeyDown = (event: React.KeyboardEvent): void => {
    if (suspended) return
    const { key } = event
    const handled = (): void => {
      event.preventDefault()
      event.stopPropagation()
    }
    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
      handled()
      setActive((current) => moveIndex(items, current, key))
    } else if (key === 'Enter' || key === ' ') {
      handled()
      choose(active)
    } else if ((key === 'ArrowLeft' || key === 'ArrowRight') && items[active]?.compact) {
      const next = active + (key === 'ArrowRight' ? 1 : -1)
      if (items[next]?.compact && !items[next].disabled) {
        handled()
        setActive(next)
      }
    } else if (key === 'ArrowRight') {
      if (items[active]?.items) {
        handled()
        setSubmenu(active)
      }
    } else if (key === 'ArrowLeft') {
      if (onBack) {
        handled()
        onBack()
      }
    } else if (key === 'Tab') {
      handled()
      onCancel()
    } else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      handled()
      const now = Date.now()
      const text = now - typed.current.at < 600 ? typed.current.text + key : key
      typed.current = { text, at: now }
      setActive((current) => typeaheadIndex(items, current, text))
    }
  }

  const sub = submenu !== null ? items[submenu] : undefined

  return (
    <>
      <div
        ref={listRef}
        role="menu"
        tabIndex={-1}
        aria-label={label}
        {...{ [ROOT_ATTRIBUTE]: rootId }}
        className={clsx(styles.menu, className)}
        style={
          position
            ? { top: position.top, left: position.left }
            : { top: 0, left: 0, visibility: 'hidden' }
        }
        onKeyDown={onKeyDown}
      >
        {items.map((entry, index) =>
          entry.separator ? (
            <div key={entry.id} role="separator" className={styles.divider} />
          ) : entry.heading ? (
            <div key={entry.id} role="presentation" className={styles.heading}>
              <span>{entry.label}</span>
              {entry.hint ? <span className={styles.hint}>{menuHint(entry.hint)}</span> : null}
            </div>
          ) : entry.compact ? (
            // Consecutive compact items share one row (wrapped by CSS grid flow).
            <button
              key={entry.id}
              ref={(element) => {
                itemRefs.current[index] = element
              }}
              type="button"
              role="menuitem"
              tabIndex={!suspended && index === active ? 0 : -1}
              aria-label={entry.label}
              title={entry.label}
              aria-current={entry.current || undefined}
              className={clsx(styles.compact, entry.current && styles.compactCurrent)}
              onMouseMove={() => {
                if (suspended) return
                if (active !== index) {
                  setActive(index)
                  setSubmenu(null)
                }
              }}
              onClick={() => choose(index)}
            >
              {entry.icon}
            </button>
          ) : (
            <button
              key={entry.id}
              ref={(element) => {
                itemRefs.current[index] = element
              }}
              type="button"
              role="menuitem"
              tabIndex={!suspended && index === active ? 0 : -1}
              aria-disabled={entry.disabled || undefined}
              aria-haspopup={entry.items ? 'menu' : entry.dialog ? 'dialog' : undefined}
              aria-expanded={entry.items ? submenu === index : entry.dialog?.open}
              className={clsx(styles.item, entry.danger && styles.danger)}
              // Hover may have already focused the submenu. A primary click
              // on its trigger must not take that keyboard target back.
              onMouseDown={event => {
                if (event.button === 0 && submenu === index) event.preventDefault()
              }}
              // Only a real move: a menu opened by a key under a resting
              // pointer must keep the keyboard's item and open no submenu.
              onMouseMove={() => {
                if (suspended || entry.separator || entry.disabled) return
                if (active === index && submenu === (entry.items ? index : null)) return
                setActive(index)
                setSubmenu(entry.items ? index : null)
              }}
              onClick={() => choose(index)}
            >
              {entry.icon ? (
                <span className={styles.icon} aria-hidden="true">
                  {entry.icon}
                </span>
              ) : null}
              <span className={styles.label}>{entry.label}</span>
              {entry.hint ? <span className={styles.hint}>{menuHint(entry.hint)}</span> : null}
              {entry.items ? (
                <ChevronRight size={13} className={styles.chevron} aria-hidden="true" />
              ) : null}
            </button>
          )
        )}
      </div>
      {sub?.items ? (
        <MenuList
          key={sub.id}
          rootId={rootId}
          label={sub.label ?? label}
          items={sub.items}
          anchor={() => boxOf(itemRefs.current[submenu ?? -1])}
          placement="right-start"
          level={level + 1}
          onChoose={onChoose}
          onCancel={onCancel}
          onBack={() => {
            const parent = submenu
            setSubmenu(null)
            if (parent !== null) itemRefs.current[parent]?.focus()
          }}
        />
      ) : null}
    </>
  )
}
