import type { ActiveView } from '@shared/types'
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
    case 'openTheme':
      state.openPreferences('theme')
      return true
    case 'openResources':
    case 'openProfile':
      if (!state.sidebarOpen) state.toggleSidebar()
      state.requestList(id)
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
    case 'openNewWindow': {
      const target = state.selectedTaskId ? `task/${state.selectedTaskId}` : windowTarget(state.activeView)
      if (target) void window.rea.desktop.openWindow(target)
      return true
    }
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
  if (!sidebar || !view) return
  const state = useAppStore.getState()
  const toView = sidebar.contains(document.activeElement)
  const target = toView ? view : sidebar
  function focus(): void {
    if (!target.isConnected || target.hidden || target.inert) return
    const preferred = toView
      ? target.querySelector<HTMLElement>('[data-row-focus][tabindex="0"], [data-task-focus]')
      : target.querySelector<HTMLElement>('[aria-current="page"]')
    const fallback = target.querySelector<HTMLElement>('button:not([disabled]), [href], [tabindex="0"]')
    ;(preferred ?? fallback)?.focus()
  }
  if (!state.sidebarOpen || (toView && state.sidebarCompact)) {
    state.toggleSidebar()
    requestAnimationFrame(focus)
  } else focus()
}

/** The deep link path of a view, for "Abrir em nova janela" (plan E70). */
export function windowTarget(view: ActiveView): string | null {
  switch (view.type) {
    case 'inbox':
    case 'today':
    case 'upcoming':
    case 'completed':
    case 'archive':
      return view.type
    case 'project':
    case 'label':
    case 'filter':
      return `${view.type}/${view.id}`
    case 'activity':
      return activityTarget(view.projectId)
    case 'filtersLabels':
      return 'filters-labels'
    default:
      return null
  }
}

export function activityTarget(projectId?: string): string {
  return projectId && projectId !== 'inbox' ? `activity/${projectId}` : 'activity'
}
