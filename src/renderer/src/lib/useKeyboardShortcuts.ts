import { useEffect } from 'react'
import { useAppStore } from '../store/appStore'
import { layers } from './layers'
import { quickAddDefaults } from './viewDefaults'

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(
    target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]')
  )
}

export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const state = useAppStore.getState()

      // A dialog or menu owns the keyboard (Esc goes through lib/layers).
      if (layers.blocksShortcuts()) return
      if (isTypingTarget(event.target)) return

      // Ctrl+] indents the focused task under the one above; Ctrl+[ outdents.
      if ((event.metaKey || event.ctrlKey) && (event.key === ']' || event.key === '[')) {
        const row = document.activeElement?.closest<HTMLElement>('[data-task-id]')
        const id = row?.dataset.taskId
        if (!id) return
        event.preventDefault()
        const done = event.key === ']' ? state.indentTask(id) : state.outdentTask(id)
        void done.then(() =>
          // The row moved in the list: keep the keyboard on it.
          window.requestAnimationFrame(() =>
            document
              .querySelector<HTMLElement>(`[data-task-id="${CSS.escape(id)}"] [data-row-focus]`)
              ?.focus()
          )
        )
        return
      }

      if (event.key === '?') {
        event.preventDefault()
        state.openShortcutsHelp()
        return
      }

      if (
        (event.metaKey || event.ctrlKey) &&
        (event.key.toLowerCase() === 'z' || event.key.toLowerCase() === 'y')
      ) {
        event.preventDefault()
        if (event.key.toLowerCase() === 'y' || event.shiftKey) {
          void state.redo()
        } else {
          void state.undo()
        }
        return
      }

      if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === 'p'
      ) {
        event.preventDefault()
        state.openCommandPalette()
        return
      }

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        state.openSearch()
        return
      }

      if ((event.metaKey || event.ctrlKey) && event.key === ',') {
        event.preventDefault()
        state.openPreferences()
        return
      }

      if (event.key === '/') {
        event.preventDefault()
        state.openSearch()
        return
      }

      if (event.metaKey || event.ctrlKey || event.altKey) return

      switch (event.key.toLowerCase()) {
        case 'q':
          event.preventDefault()
          state.openQuickAdd(quickAddDefaults(state.activeView))
          break
        case 'i':
          event.preventDefault()
          state.setActiveView({ type: 'inbox' })
          break
        case 't':
          event.preventDefault()
          state.setActiveView({ type: 'today' })
          break
        case 'u':
          event.preventDefault()
          state.setActiveView({ type: 'upcoming' })
          break
        default:
          break
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
