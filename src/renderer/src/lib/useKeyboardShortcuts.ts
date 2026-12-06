import { useEffect } from 'react'
import { runGlobalCommand } from './commandActions'
import { matchCommand } from './commands'
import { layers } from './layers'

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(
    target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]')
  )
}

/**
 * Global shortcuts from the command registry (plan E15c). Task and list keys
 * are handled by the rows first; what they handle arrives here prevented.
 */
export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented) return
      // A dialog or menu owns the keyboard (Esc goes through lib/layers).
      if (layers.blocksShortcuts()) return
      if (isTypingTarget(event.target)) return
      const command = matchCommand(event, 'global')
      // The first key of a sequence ("g", "o") waits for the second (E41c).
      if (command === 'pending') event.preventDefault()
      else if (command && runGlobalCommand(command)) event.preventDefault()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
