import { FiltersLabelsView } from './components/FiltersLabelsView'
import { drawBadge } from './lib/badgeImage'
import { setUiLanguage } from './lib/locale'
import { resolveDeepLinkTarget } from './lib/deepLinkTarget'
import { parseDeepLink } from '@shared/deeplink'
import { describeBackupIssue } from '@shared/backup'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { CheckCircle2, PanelLeft, RefreshCw } from 'lucide-react'
import { ArchiveView } from './components/ArchiveView'
import { KeyboardShortcutsDialog } from './components/KeyboardShortcutsDialog'
import { MainView } from './components/MainView'
import { PreferencesDialog } from './components/PreferencesDialog'
import { ProductivityDialog, ProductivityView } from './components/ProductivityView'
import { QuickAddDialog } from './components/QuickAddDialog'
import { QuickAddWindow } from './components/QuickAddWindow'
import { SearchDialog } from './components/SearchDialog'
import { Sidebar } from './components/Sidebar'
import { GoToDialog } from './components/GoToDialog'
import { ActivityView } from './components/ActivityView'
import { CompletedView } from './components/CompletedView'
import { SavedItemEditor } from './components/SavedItemEditor'
import { ListEdits } from './components/ListEdits'
import { TaskDetailPanel } from './components/TaskDetailPanel'
import { Toast } from './components/Toast'
import { localTimeZone } from '@shared/date'
import { useClock } from './lib/clock'
import { CommandHint, hint } from './components/CommandHint'
import { useLayer } from './lib/layers'
import { LIMITS } from '@shared/limits'
import { PanelDrafts } from './lib/drafts'
import { installLayerKeys } from './lib/layers'
import { countToday } from './lib/selectors'
import { settleOverlay } from './lib/overlayMotion'
import { useKeyboardShortcuts } from './lib/useKeyboardShortcuts'
import { useT } from './lib/useT'
import { watchFocus } from './store/focusStore'
import { useAppStore } from './store/appStore'
import styles from './App.module.css'

// Before any dialog registers its own key listener (see lib/layers).
installLayerKeys()

/** Scrolls to a section of the project once it is on screen (plan E28b). */
function scrollToSection(id: string): void {
  let tries = 0
  const look = (): void => {
    const element = document.querySelector<HTMLElement>(`[data-section-id="${CSS.escape(id)}"]`)
    if (element) {
      element.scrollIntoView({ block: 'start' })
      return
    }
    if (++tries < 20) requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
}

export default function App(): React.JSX.Element {
  const loaded = useAppStore((state) => state.loaded)
  const error = useAppStore((state) => state.error)
  const initialize = useAppStore((state) => state.initialize)
  const theme = useAppStore((state) => state.settings.theme)
  const themePalette = useAppStore((state) => state.settings.themePalette)
  const activeView = useAppStore((state) => state.activeView)
  const quickAddOpen = useAppStore((state) => state.quickAddOpen)
  const sidebarOpen = useAppStore((state) => state.sidebarOpen)
  const toggleSidebar = useAppStore((state) => state.toggleSidebar)
  const compact = useAppStore((state) => state.sidebarCompact)
  const overlay = compact && sidebarOpen
  const opener = useRef<HTMLButtonElement>(null)
  const previousOverlay = useRef(false)
  useLayoutEffect(() => {
    const width = window.matchMedia('(max-width: 750px)')
    const sync = (): void => useAppStore.getState().setSidebarCompact(width.matches)
    sync()
    width.addEventListener('change', sync)
    return () => width.removeEventListener('change', sync)
  }, [])
  useEffect(() => {
    const restore = previousOverlay.current && !overlay
    previousOverlay.current = overlay
    if (!restore) return
    // The browser blurs the newly hidden button at the next layout. Let a
    // pending F6 or a draft confirmation take focus first.
    const frame = requestAnimationFrame(() => {
      if (document.activeElement === document.body || document.activeElement?.closest('aside[hidden]')) {
        opener.current?.focus()
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [overlay])
  const searchOpen = useAppStore((state) => state.searchOpen)
  const searchRequest = useAppStore((state) => state.searchRequest)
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
  const targeted = useRef(false)
  const isQuickAddWindow = useMemo(
    () => new URLSearchParams(window.location.search).get('window') === 'quick-add',
    []
  )
  // Register the compact sidebar once so it stays below existing modals.
  useLayer(loaded && !error && !isQuickAddWindow && overlay, 'drawer')
  const now = useClock()
  // A focus event after travel can arrive in the very same UTC minute.
  const zone = useMemo(() => localTimeZone(), [now])
  const previousZone = useRef(zone)
  useEffect(() => {
    if (zone === previousZone.current) return
    previousZone.current = zone
    void refresh()
  }, [zone, refresh])
  const badgeCount = useMemo(
    () => (isQuickAddWindow ? 0 : countToday(tasks, now)),
    [isQuickAddWindow, tasks, now]
  )

  const t = useT()
  // Formatters and selectors outside React follow the interface language
  // (plan E27c2); set before the children render.
  setUiLanguage(t.language)

  useKeyboardShortcuts(!isQuickAddWindow)
  useEffect(() => isQuickAddWindow ? undefined : watchFocus(), [])

  useEffect(() => {
    document.documentElement.lang = t.language
  }, [t.language])

  /** Resolves once the first snapshot is in the store. */
  const waitUntilLoaded = (): Promise<void> =>
    new Promise((resolve) => {
      const check = (): void => {
        if (useAppStore.getState().loaded) resolve()
        else setTimeout(check, 30)
      }
      check()
    })

  useEffect(() => {
    if (started.current) return
    started.current = true
    void initialize()
  }, [initialize])

  useEffect(() => {
    if (isQuickAddWindow) return
    const offNavigate = window.rea.onNavigate((target) => goTo(target))
    function goTo(target: Parameters<Parameters<typeof window.rea.onNavigate>[0]>[0]): void {
      // A link to something deleted says so instead of failing quietly (E28b).
      const state = useAppStore.getState()
      const place = resolveDeepLinkTarget(target, {
        ...state,
        archivedSections: state.archiveSnapshot.sections
      })
      if (!place) {
        state.notify(t('deepLink.notFound'))
        return
      }
      if (place.view) {
        setActiveView(place.view, () => {
          if (place.sectionId) scrollToSection(place.sectionId)
        })
      }
      if (place.taskId) openTask(place.taskId)
    }
    // A window opened with "Abrir em nova janela" starts on its target (plan E70).
    const startTarget = new URLSearchParams(window.location.search).get('target')
    if (startTarget && !targeted.current) {
      // Language changes reattach the event handlers, not the initial visit.
      targeted.current = true
      const link = parseDeepLink(`reado://${startTarget}`)
      if (link?.kind === 'navigate') {
        void waitUntilLoaded().then(() => goTo(link.target))
      }
    }
    const offHistoryMove = window.rea.onViewHistory((direction) =>
      direction === 'back' ? useAppStore.getState().goBack() : useAppStore.getState().goForward()
    )
    const offShortcutsHelp = window.rea.onOpenShortcutsHelp(() => useAppStore.getState().openShortcutsHelp())
    const offSearch = window.rea.onOpenSearch((query) => {
      settleOverlay()
      useAppStore.getState().openSearch(query)
    })
    const offQuickAdd = window.rea.onOpenQuickAdd((prefill) => {
      settleOverlay()
      useAppStore.getState().openQuickAdd(prefill)
    })
    const offInvalid = window.rea.onDeepLinkInvalid(() => useAppStore.getState().notify(t('deepLink.invalid')))
    const offBackups = window.rea.desktop.onBackupChanged(issue => {
      if (issue) useAppStore.getState().notify(describeBackupIssue(issue, t))
    })
    const offPreferences = window.rea.onOpenPreferences(() => openPreferences())
    // A file opened with the ReaDo: quick add with it attached (plan E19b).
    const offFiles = window.rea.onOpenFiles((files) => {
      settleOverlay()
      const state = useAppStore.getState()
      const defaults = state.quickAddOpen ? state.quickAddDefaults : {}
      const attachments = [...(defaults.attachments ?? []), ...files]
      if (attachments.length > LIMITS.attachments) {
        state.notify(t('quickAdd.attachmentLimit', { count: LIMITS.attachments }))
      }
      state.openQuickAdd({ ...defaults, attachments: attachments.slice(0, LIMITS.attachments) })
    })
    const offHistory = window.rea.onHistoryChanged((status) => setHistoryStatus(status))
    return () => {
      offNavigate()
      offHistoryMove()
      offShortcutsHelp()
      offSearch()
      offQuickAdd()
      offInvalid()
      offBackups()
      offPreferences()
      offFiles()
      offHistory()
    }
  }, [isQuickAddWindow, openTask, setActiveView, openPreferences, setHistoryStatus, t])

  useEffect(() => window.rea.onTasksChanged(() => { void refresh() }), [refresh])

  useEffect(() => {
    if (isQuickAddWindow) return
    void window.rea.desktop.setBadge(badgeCount, drawBadge(badgeCount))
  }, [badgeCount, isQuickAddWindow])

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.palette = themePalette
    const media = window.matchMedia('(prefers-color-scheme: dark)')

    const apply = (): void => {
      const resolved = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
      root.dataset.theme = resolved
    }

    apply()
    if (theme !== 'system') return
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme, themePalette])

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
        <div className={styles.splashText}>{t('app.loading')}</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={styles.splash}>
        <div className={styles.errorIcon}>!</div>
        <div className={styles.splashTitle}>{t('app.openFailed')}</div>
        <div className={styles.splashText}>{error}</div>
        <button className={styles.retryButton} onClick={() => window.location.reload()}>
          <RefreshCw size={14} />
          {t('app.retry')}
        </button>
      </div>
    )
  }

  return (
    <SavedItemEditor><ListEdits>
      {/* Update translated values in place. Remounting this shell on a
          language change loses pending drafts in the other window. */}
      <div className={styles.shell}>
        <CommandHint />
        <Sidebar />
        {overlay ? <div className={styles.sidebarBackdrop} aria-hidden="true" onClick={toggleSidebar} /> : null}
        <main className={styles.main} tabIndex={-1} data-region="view" inert={overlay}>
          {!sidebarOpen || compact ? (
            <button
              ref={opener}
              data-sidebar-opener=""
              type="button"
              className={styles.openSidebar}
              onClick={toggleSidebar}
              aria-label={t('sidebar.open')}
              {...hint(t('commands.toggleSidebar'), 'toggleSidebar', 'bottom')}
              aria-keyshortcuts="M"
            >
              <PanelLeft size={18} />
            </button>
          ) : null}
          <ProductivityDialog />
          {activeView.type === 'productivity' ? (
            <ProductivityView />
          ) : activeView.type === 'archive' ? (
            <ArchiveView />
          ) : activeView.type === 'activity' ? (
            <ActivityView projectId={activeView.projectId} />
          ) : activeView.type === 'completed' ? (
            <CompletedView />
          ) : activeView.type === 'filtersLabels' ? (
            <FiltersLabelsView />
          ) : (
            <MainView />
          )}
        </main>
        {selectedTaskId ? <PanelDrafts value><TaskDetailPanel /></PanelDrafts> : null}
        {quickAddOpen ? <QuickAddDialog /> : null}
        {searchOpen ? <SearchDialog key={searchRequest} /> : null}
        {preferencesOpen ? <PreferencesDialog /> : null}
        {shortcutsHelpOpen ? <KeyboardShortcutsDialog /> : null}
        <GoToDialog />
        <Toast />
      </div>
    </ListEdits></SavedItemEditor>
  )
}
