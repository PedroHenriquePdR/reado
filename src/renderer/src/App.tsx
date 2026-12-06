import { useEffect, useMemo, useRef } from 'react'
import { CheckCircle2, PanelLeft, RefreshCw } from 'lucide-react'
import { ArchiveView } from './components/ArchiveView'
import { CommandPalette } from './components/CommandPalette'
import { KeyboardShortcutsDialog } from './components/KeyboardShortcutsDialog'
import { MainView } from './components/MainView'
import { PreferencesDialog } from './components/PreferencesDialog'
import { ProductivityView } from './components/ProductivityView'
import { QuickAddDialog } from './components/QuickAddDialog'
import { QuickAddWindow } from './components/QuickAddWindow'
import { SearchDialog } from './components/SearchDialog'
import { Sidebar } from './components/Sidebar'
import { GoToDialog } from './components/GoToDialog'
import { CompletedView } from './components/CompletedView'
import { TaskDetailPanel } from './components/TaskDetailPanel'
import { Toast } from './components/Toast'
import { useClock } from './lib/clock'
import { installLayerKeys } from './lib/layers'
import { countToday } from './lib/selectors'
import { useKeyboardShortcuts } from './lib/useKeyboardShortcuts'
import { useT } from './lib/useT'
import { useAppStore } from './store/appStore'
import styles from './App.module.css'

// Before any dialog registers its own key listener (see lib/layers).
installLayerKeys()

export default function App(): React.JSX.Element {
  const loaded = useAppStore((state) => state.loaded)
  const error = useAppStore((state) => state.error)
  const initialize = useAppStore((state) => state.initialize)
  const theme = useAppStore((state) => state.settings.theme)
  const activeView = useAppStore((state) => state.activeView)
  const quickAddOpen = useAppStore((state) => state.quickAddOpen)
  const sidebarOpen = useAppStore((state) => state.sidebarOpen)
  const toggleSidebar = useAppStore((state) => state.toggleSidebar)
  const searchOpen = useAppStore((state) => state.searchOpen)
  const commandOpen = useAppStore((state) => state.commandOpen)
  const preferencesOpen = useAppStore((state) => state.preferencesOpen)
  const shortcutsHelpOpen = useAppStore((state) => state.shortcutsHelpOpen)
  const selectedTaskId = useAppStore((state) => state.selectedTaskId)
  const tasks = useAppStore((state) => state.tasks)
  const openTask = useAppStore((state) => state.openTask)
  const setActiveView = useAppStore((state) => state.setActiveView)
  const openPreferences = useAppStore((state) => state.openPreferences)
  const refresh = useAppStore((state) => state.refresh)
  const setHistoryStatus = useAppStore((state) => state.setHistoryStatus)
  const started = useRef(false)
  const isQuickAddWindow = useMemo(
    () => new URLSearchParams(window.location.search).get('window') === 'quick-add',
    []
  )
  const now = useClock()
  const badgeCount = useMemo(
    () => (isQuickAddWindow ? 0 : countToday(tasks, now)),
    [isQuickAddWindow, tasks, now]
  )

  const t = useT()

  useKeyboardShortcuts()

  useEffect(() => {
    document.documentElement.lang = t.language
  }, [t.language])

  useEffect(() => {
    if (started.current) return
    started.current = true
    void initialize()
  }, [initialize])

  useEffect(() => {
    if (isQuickAddWindow) return
    const offNavigate = window.rea.onNavigate((target) => {
      if (target.type === 'task') openTask(target.id)
      else setActiveView(target)
    })
    const offPreferences = window.rea.onOpenPreferences(() => openPreferences())
    // A file opened with the ReaDo: quick add with it attached (plan E19b).
    const offFiles = window.rea.onOpenFiles((files) => useAppStore.getState().openQuickAdd({ attachments: files }))
    const offTasksChanged = window.rea.onTasksChanged(() => {
      void refresh()
    })
    const offHistory = window.rea.onHistoryChanged((status) => setHistoryStatus(status))
    return () => {
      offNavigate()
      offPreferences()
      offFiles()
      offTasksChanged()
      offHistory()
    }
  }, [isQuickAddWindow, openTask, setActiveView, openPreferences, refresh, setHistoryStatus])

  useEffect(() => {
    if (isQuickAddWindow) return
    void window.rea.desktop.setBadge(badgeCount)
  }, [badgeCount, isQuickAddWindow])

  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia('(prefers-color-scheme: dark)')

    const apply = (): void => {
      const resolved = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
      root.dataset.theme = resolved
    }

    apply()
    if (theme !== 'system') return
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])

  if (isQuickAddWindow) {
    if (!loaded || error) return <div className={styles.quickAddPlaceholder} />
    return <QuickAddWindow />
  }

  if (!loaded) {
    return (
      <div className={styles.splash}>
        <div className={styles.brandMark}>
          <CheckCircle2 size={28} strokeWidth={2.4} />
        </div>
        <div className={styles.splashTitle}>ReaDo</div>
        <div className={styles.splashText}>Carregando suas tarefas…</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={styles.splash}>
        <div className={styles.errorIcon}>!</div>
        <div className={styles.splashTitle}>Não foi possível abrir o aplicativo</div>
        <div className={styles.splashText}>{error}</div>
        <button className={styles.retryButton} onClick={() => window.location.reload()}>
          <RefreshCw size={14} />
          Tentar novamente
        </button>
      </div>
    )
  }

  return (
    <div className={styles.shell}>
      <Sidebar />
      <main className={styles.main} data-region="view">
        {!sidebarOpen ? (
          <button
            type="button"
            className={styles.openSidebar}
            onClick={toggleSidebar}
            aria-label={t('sidebar.open')}
            title={t('sidebar.toggleTitle')}
            aria-keyshortcuts="M"
          >
            <PanelLeft size={18} />
          </button>
        ) : null}
        {activeView.type === 'productivity' ? (
          <ProductivityView />
        ) : activeView.type === 'archive' ? (
          <ArchiveView />
        ) : activeView.type === 'completed' ? (
          <CompletedView />
        ) : (
          <MainView />
        )}
      </main>
      {selectedTaskId ? <TaskDetailPanel /> : null}
      {quickAddOpen ? <QuickAddDialog /> : null}
      {searchOpen ? <SearchDialog /> : null}
      {commandOpen ? <CommandPalette /> : null}
      {preferencesOpen ? <PreferencesDialog /> : null}
      {shortcutsHelpOpen ? <KeyboardShortcutsDialog /> : null}
      <GoToDialog />
      <Toast />
    </div>
  )
}
