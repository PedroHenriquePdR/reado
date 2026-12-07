import { startPageView } from './startPage'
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
    // The original's home view is Today unless changed (E50 brings the choice).
    case 'goBack':
      state.goBack()
      return true
    case 'goForward':
      state.goForward()
      return true
    case 'goHome':
      // The start page of the preferences (plan E50c).
      state.setActiveView(startPageView(state.settings.startPage, state.projects, state.labels, state.filters))
      return true
    case 'goFiltersLabels':
      state.setActiveView({ type: 'filtersLabels' })
      return true
    case 'goCompleted':
      state.setActiveView({ type: 'completed' })
      return true
    case 'importTemplateCsv':
      void state.importTemplateCsv()
      return true
    case 'goActivity':
      state.setActiveView({ type: 'activity' })
      return true
    case 'goProject':
      state.setGoPicker('project')
      return true
    case 'goLabel':
      state.setGoPicker('label')
      return true
    case 'goSection':
      state.setGoPicker('section')
      return true
    case 'toggleSidebar':
      state.toggleSidebar()
      return true
    case 'focusSidebar':
      focusSidebarOrView()
      return true
    case 'toggleAll':
      state.requestList('toggleAll')
      return true
    case 'addTaskBottom':
      state.requestList('addBottom')
      return true
    case 'addTaskTop':
      state.requestList('addTop')
      return true
    case 'addProject':
      if (!state.sidebarOpen) state.toggleSidebar()
      state.requestList('addProject')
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

/**
 * F6 and Shift+F6 (plan E41d): the focus goes from the view to the sidebar
 * and back, as in the original.
 */
export function focusSidebarOrView(): void {
  const sidebar = document.querySelector<HTMLElement>('[data-region="sidebar"]')
  const view = document.querySelector<HTMLElement>('[data-region="view"]')
  if (!sidebar || !view) {
    view?.querySelector<HTMLElement>('[data-row-focus][tabindex="0"], button, [tabindex="0"]')?.focus()
    return
  }
  const inSidebar = sidebar.contains(document.activeElement)
  const target = inSidebar ? view : sidebar
  const preferred = inSidebar
    ? target.querySelector<HTMLElement>('[data-row-focus][tabindex="0"]')
    : target.querySelector<HTMLElement>('[aria-current="page"]')
  ;(preferred ?? target.querySelector<HTMLElement>('button, [href], [tabindex="0"]'))?.focus()
}
