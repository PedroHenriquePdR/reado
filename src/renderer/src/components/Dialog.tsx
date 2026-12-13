import { useRef, type FormEvent, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { isCovered, useLayer } from '../lib/layers'
import { finishEntry } from '../lib/overlayMotion'
import { useFocusTrap } from '../lib/useFocusTrap'
import styles from './Dialog.module.css'

interface DialogProps {
  open: boolean
  onClose: () => void
  /** id of the element that names the dialog (its title)… */
  labelledBy?: string
  /** …or a label when there is no visible title. */
  label?: string
  describedBy?: string
  role?: 'dialog' | 'alertdialog'
  /** Box of the dialog (size, padding, look). */
  className?: string
  overlayClassName?: string
  motion?: 'zoom' | 'fade'
  /** Clicking outside closes (default); off for dialogs with typed content. */
  closeOnOverlay?: boolean
  /** Makes the box a <form> (Enter submits). */
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void
  /** Element focused on open (default: the first focusable one). */
  initialFocusRef?: RefObject<HTMLElement | null>
  /** Esc, when it should differ from a click outside (default: onClose). */
  onEscape?: () => void
  children: ReactNode
}

/**
 * Modal dialog (plan E31): portal, aria-modal, focus kept inside and given
 * back on close, Esc through the layer stack (only the top dialog closes)
 * and everything under it inert.
 */
export function Dialog({
  open,
  onClose,
  labelledBy,
  label,
  describedBy,
  role = 'dialog',
  className,
  overlayClassName,
  motion,
  closeOnOverlay = true,
  onSubmit,
  initialFocusRef,
  onEscape,
  children
}: DialogProps): React.JSX.Element | null {
  const boxRef = useRef<HTMLElement | null>(null)
  const layerId = useLayer(open, 'modal', onEscape ?? onClose)
  const covered = isCovered(layerId)
  // Stays on while covered: switching it off would give the focus back
  // behind both dialogs. The covered one is inert, so its trap is idle.
  useFocusTrap(open, boxRef, initialFocusRef)

  if (!open) return null

  const boxProps = {
    className: className ?? styles.box,
    role,
    'aria-modal': true,
    'aria-labelledby': labelledBy,
    'aria-label': labelledBy ? undefined : label,
    'aria-describedby': describedBy,
    onMouseDown: (event: React.MouseEvent) => event.stopPropagation()
  } as const

  return createPortal(
    <div
      className={overlayClassName ?? styles.overlay}
      data-motion={motion}
      data-modal-id={motion === 'zoom' ? layerId : undefined}
      onClickCapture={motion === 'zoom' ? event => finishEntry(event.currentTarget) : undefined}
      onKeyDownCapture={motion === 'zoom' ? event => finishEntry(event.currentTarget) : undefined}
      onMouseDown={closeOnOverlay ? onClose : undefined}
      inert={covered}
    >
      {onSubmit ? (
        <form
          ref={(element) => {
            boxRef.current = element
          }}
          {...boxProps}
          onSubmit={onSubmit}
        >
          {children}
        </form>
      ) : (
        <div
          ref={(element) => {
            boxRef.current = element
          }}
          {...boxProps}
        >
          {children}
        </div>
      )}
    </div>,
    document.body
  )
}
