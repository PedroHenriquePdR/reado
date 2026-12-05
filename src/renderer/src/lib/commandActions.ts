import { useAppStore } from '../store/appStore'
import type { CommandId } from './commands'
import { quickAddDefaults } from './viewDefaults'

/**
 * What the global commands do, shared by the keyboard (useKeyboardShortcuts)
 * and the command palette (plan E15c).
 */
export function runGlobalCommand(id: CommandId): boolean {
  const state = useAppStore.getState()
  switch (id) {
    case 'quickAdd':
      state.openQuickAdd(quickAddDefaults(state.activeView, state))
      return true
    case 'search':
      state.openSearch()
      return true
    case 'palette':
      state.openCommandPalette()
      return true
    case 'preferences':
      state.openPreferences()
      return true
    case 'help':
      state.openShortcutsHelp()
      return true
    case 'goInbox':
      state.setActiveView({ type: 'inbox' })
      return true
    case 'goToday':
      state.setActiveView({ type: 'today' })
      return true
    case 'goUpcoming':
      state.setActiveView({ type: 'upcoming' })
      return true
    case 'goProductivity':
      state.setActiveView({ type: 'productivity' })
      return true
    case 'goArchive':
      state.setActiveView({ type: 'archive' })
      return true
    case 'undo':
      void state.undo()
      return true
    case 'redo':
      void state.redo()
      return true
    default:
      return false
  }
}
