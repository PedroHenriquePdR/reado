import { useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { isCovered, useLayer } from '../lib/layers'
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
  /** Clicking outside closes (default); off for dialogs with typed content. */
  closeOnOverlay?: boolean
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
  closeOnOverlay = true,
  children
}: DialogProps): React.JSX.Element | null {
  const boxRef = useRef<HTMLDivElement | null>(null)
  const layerId = useLayer(open, 'modal', onClose)
  const covered = isCovered(layerId)
  // Stays on while covered: switching it off would give the focus back
  // behind both dialogs. The covered one is inert, so its trap is idle.
  useFocusTrap(open, boxRef)

  if (!open) return null

  return createPortal(
    <div
      className={overlayClassName ?? styles.overlay}
      onMouseDown={closeOnOverlay ? onClose : undefined}
      inert={covered}
    >
      <div
        ref={boxRef}
        className={className ?? styles.box}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={labelledBy ? undefined : label}
        aria-describedby={describedBy}
        onMouseDown={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    document.body
  )
}
