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
import { useLayer } from '../lib/layers'
import { computePosition, type Placement } from '../lib/popoverPosition'
import styles from './Popover.module.css'

const ROOT_ATTRIBUTE = 'data-popover-root'
const FOCUSABLE =
  'input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

interface PopoverProps {
  open: boolean
  onClose: () => void
  anchorRef: RefObject<HTMLElement | null>
  /** Quick Add can restore the title independently of the button position. */
  returnRef?: RefObject<HTMLElement | null>
  /** Accessible name (e.g. "Escolher data"). */
  label: string
  placement?: Placement
  className?: string
  children: ReactNode
}

/**
 * Non-modal box next to a trigger (plan E13 infra, e.g. the date picker):
 * portal, positioned like menus, first field focused, Esc (lib/layers) and
 * a click outside close it; Esc gives the focus back to the trigger.
 */
export function Popover({
  open,
  onClose,
  anchorRef,
  returnRef,
  label,
  placement = 'bottom-start',
  className,
  children
}: PopoverProps): React.JSX.Element | null {
  const rootId = useId()
  const boxRef = useRef<HTMLDivElement | null>(null)
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null)
  useLayer(open, 'popover', () => {
    onClose()
    const focus = returnRef ?? anchorRef
    focus.current?.focus()
  })

  useEffect(() => {
    if (!open) {
      setPosition(null)
      return
    }
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target instanceof Element ? event.target : null
      if (!target) return
      if (target.closest(`[${ROOT_ATTRIBUTE}]`)?.getAttribute(ROOT_ATTRIBUTE) === rootId) return
      if (anchorRef.current?.contains(target)) return
      onClose()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [open, onClose, anchorRef, rootId])

  useLayoutEffect(() => {
    const box = boxRef.current
    if (!open || !box) return
    const place = (): void => {
      const anchor = anchorRef.current
      const rect = anchor?.getBoundingClientRect()
      if (!rect) return
      const next = computePosition(
        { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
        { width: box.offsetWidth, height: box.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight },
        placement === 'picker' && anchor?.getAttribute('role') === 'menuitem' ? 'menu-picker' : placement
      )
      setPosition((old) => old && old.top === next.top && old.left === next.left ? old : next)
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(box)
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
    }
  }, [open, anchorRef, placement])

  // A resize must not steal focus from the current field.
  const ready = open && position !== null
  useEffect(() => {
    if (ready) boxRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
  }, [ready])

  if (!open) return null

  return createPortal(
    <div
      ref={boxRef}
      role="dialog"
      aria-label={label}
      {...{ [ROOT_ATTRIBUTE]: rootId }}
      data-menu-root={anchorRef.current?.closest<HTMLElement>('[data-menu-root]')?.dataset.menuRoot}
      className={clsx(styles.popover, className)}
      style={
        position ? { top: position.top, left: position.left } : { top: 0, left: 0, visibility: 'hidden' }
      }
    >
      {children}
    </div>,
    document.body
  )
}
