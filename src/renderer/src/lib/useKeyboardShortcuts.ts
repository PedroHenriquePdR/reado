import { useEffect } from 'react'
import { runGlobalCommand, windowTarget } from './commandActions'
import { useT } from './useT'
import { matchCommand } from './commands'
import { layers } from './layers'
import { useAppStore, type ListRequest } from '../store/appStore'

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
export function useKeyboardShortcuts(enabled = true): void {
  const t = useT()
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented) return
      // The focused editor became inert. Chromium's native undo may
      // still act on its text selection even when the body owns the key.
      if (event.target === document.body && document.querySelector('[aria-busy="true"][inert]')) {
        if ((event.ctrlKey || event.metaKey) && /^[zy]$/i.test(event.key)) event.preventDefault()
        return
      }
      if (!enabled) return
      // A dialog or menu owns the keyboard (Esc goes through lib/layers).
      if (layers.blocksShortcuts()) return
      if (isTypingTarget(event.target)) return
      const command = matchCommand(event, 'global')
      // The first key of a sequence ("g", "o") waits for the second (E41c).
      if (command === 'pending') event.preventDefault()
      else if (command && runGlobalCommand(command)) event.preventDefault()
      else if (!command && !(event.target instanceof Element && event.target.closest('[data-task-id]'))) {
        // Keys of the view, only without a focused task (plan E41e).
        const viewCommand = matchCommand(event, 'view')
        if (!viewCommand || viewCommand === 'pending') return
        if (
          (viewCommand === 'viewComments' || viewCommand === 'copyViewLink') &&
          event.target instanceof Element &&
          event.target.closest('[data-board-card], [data-table-task], [data-calendar-task]')
        ) return

        const state = useAppStore.getState()
        if (viewCommand === 'copyViewLink') {
          // Reports, Archive and Completed have deep links but no MainView.
          const target = windowTarget(state.activeView)
          if (!target) return
          event.preventDefault()
          void state.copyLink(`reado://${target}`, t('commands.viewLinkCopied'))
          return
        }
        event.preventDefault()
        state.requestList(viewCommand as ListRequest)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled, t])
}
