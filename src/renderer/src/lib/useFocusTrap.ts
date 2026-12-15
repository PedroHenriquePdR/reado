import { useEffect, type RefObject } from 'react'

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function focusables(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) =>
      (element.tabIndex >= 0 || element === document.activeElement) &&
      !element.hasAttribute('disabled') && !element.closest('[inert]') && element.offsetParent !== null
  )
}

/**
 * Keeps keyboard focus inside a modal and restores focus to the previously
 * focused element when it closes.
 */
export function useFocusTrap(
  active: boolean,
  containerRef: RefObject<HTMLElement | null>,
  initialFocusRef?: RefObject<HTMLElement | null>
): void {
  useEffect(() => {
    if (!active) return
    const container = containerRef.current
    if (!container) return

    // Keep the trigger for the entire lifetime of the dialog. Switching
    // from a parent to a child may change only the initial field.
    const previous = document.activeElement as HTMLElement | null

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Tab') return
      const items = focusables(container)
      if (items.length === 0) return
      const firstItem = items[0]
      const lastItem = items[items.length - 1]

      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault()
        lastItem.focus()
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault()
        firstItem.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      // After React re-renders: the dialog under this one may still be inert
      // during this cleanup (lib/layers), and an inert element takes no focus.
      window.setTimeout(() => {
        // A new menu or popover may already own focus, e.g. from the palette.
        if (previous?.isConnected && document.activeElement === document.body) previous.focus()
      }, 0)
    }
  }, [active, containerRef])

  useEffect(() => {
    if (!active || !containerRef.current) return
    const first = initialFocusRef?.current ?? focusables(containerRef.current)[0]
    first?.focus()
  }, [active, containerRef, initialFocusRef])
}
