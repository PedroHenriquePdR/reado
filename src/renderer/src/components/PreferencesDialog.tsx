import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import {
  Activity,
  AlarmClock,
  LayoutGrid,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  Inbox,
  Bell,
  PlusCircle,
  CloudUpload,
  Monitor,
  Palette,
  PanelLeft,
  RefreshCw,
  Settings,
  X,
  TrendingUp
} from 'lucide-react'
import { localTimeZone, timeZoneLabel, timeZoneOffset } from '@shared/date'
import { describeBackupIssue, recoveryNotice, type AutomaticBackupState, type BackupPreview, type RecoveryMode } from '@shared/backup'
import { SIDEBAR_VIEWS, THEME_PALETTES } from '@shared/types'
import { QUICK_ADD_ACTIONS } from '@shared/quick-add-actions'
import { PreferenceSearch, type PreferencesSection, type SearchSection } from './PreferenceSearch'
import { ThemeSettings } from './ThemeSettings'
import { QuickAddBarSettings } from './QuickAddActions'
import { describeTodoistSummary, type TodoistImportSummary } from '@shared/todoist-import'
import type { AppSettings, UpdateStatus } from '@shared/types'
import { acceleratorKeys } from '../lib/accelerator'
import type { GlobalShortcutStatus } from '@shared/api'
import { ShortcutRecorder } from './ShortcutRecorder'
import { useT } from '../lib/useT'
import { usePreferenceWrites } from '../lib/usePreferenceWrites'
import { useAppStore } from '../store/appStore'
import { BackupPreviewDialog } from './BackupPreviewDialog'
import { Dialog } from './Dialog'
import { PriorityReviewDialog } from './PriorityReviewDialog'
import { TodoistReportDialog } from './TodoistReportDialog'
import styles from './PreferencesDialog.module.css'
import { RELATIVE_REMINDER_MINUTES } from '@shared/reminders'
import { formatRelativeReminder } from '../lib/reminders'

/** The original's sections, in its order; keywords make the search find a setting. */
const PREFERENCES_SECTIONS: SearchSection[] = [
  {
    id: 'general',
    icon: <Settings size={16} aria-hidden />,
    keywords: [
      'preferences.general.language',
      'preferences.general.startPage',
      'preferences.general.dateTime',
      'preferences.general.timeZone',
      'preferencesDialog.timeFormat',
      'preferences.general.dateFormat',
      'preferencesDialog.startOfWeek',
      'preferences.general.nextWeek',
      'preferences.general.weekend',
      'preferences.smartDates',
      'preferences.general.sound',
      'preferences.resetRecurringSubtasks',
      'preferences.general.extraControls',
      'preferences.general.sidebarName'
    ]
  },
  {
    id: 'desktop',
    icon: <Monitor size={16} aria-hidden />,
    keywords: [
      'preferencesDialog.stayInTray', 'preferencesDialog.openAtLogin',
      'preferences.startMinimized', 'preferences.globalShortcut',
      'preferences.shortcuts.showApp', 'preferences.shortcuts.quickAdd'
    ]
  },
  {
    id: 'theme',
    icon: <Palette size={16} aria-hidden />,
    keywords: [
      'preferencesDialog.appearance', 'preferencesDialog.themes',
      'preferencesDialog.light', 'preferencesDialog.dark', 'preferencesDialog.system',
      ...THEME_PALETTES.map(id => `preferencesDialog.palettes.${id}` as const)
    ]
  },
  {
    id: 'sidebar',
    icon: <PanelLeft size={16} aria-hidden />,
    keywords: [
      'preferences.sidebar.show', ...SIDEBAR_VIEWS.map(view => `sidebar.${view}` as const),
      'preferences.sidebar.filtersLabels', 'preferences.sidebar.counts'
    ]
  },
  {
    id: 'quickAdd',
    icon: <PlusCircle size={16} aria-hidden />,
    keywords: [
      'quickAdd.action.customize', 'preferences.quickAdd.bar', 'preferences.quickAdd.more',
      ...QUICK_ADD_ACTIONS.map(id => `quickAdd.action.${id}` as const)
    ]
  },
  {
    id: 'productivity',
    icon: <TrendingUp size={16} aria-hidden />,
    keywords: [
      'preferences.productivity.karma',
      'preferences.productivity.dailyGoal',
      'preferences.productivity.weeklyGoal',
      'preferences.productivity.celebrations',
      'preferences.productivity.daysOff',
      'preferences.productivity.vacation'
    ]
  },
  {
    id: 'reminders',
    icon: <AlarmClock size={16} aria-hidden />,
    keywords: ['preferences.autoReminder', 'preferences.testReminderTitle', 'preferences.testReminder']
  },
  { id: 'notifications', icon: <Bell size={16} aria-hidden />, keywords: ['preferencesDialog.notifications'] },
  {
    id: 'backups',
    icon: <CloudUpload size={16} aria-hidden />,
    keywords: [
      'preferencesDialog.autoBackup', 'preferencesDialog.backupFolder', 'preferences.backups.interval',
      'preferences.backups.keep', 'preferences.backups.now', 'preferencesDialog.export',
      'preferencesDialog.import', 'preferencesDialog.merge', 'todoistImport.rowLabel',
      'priorityReview.rowLabel', 'preferences.logs'
    ]
  },
  {
    id: 'updates',
    icon: <RefreshCw size={16} aria-hidden />,
    keywords: [
      'preferencesDialog.currentVersion', 'preferencesDialog.checkNow',
      'preferencesDialog.openReleases', 'preferencesDialog.checkOnStart', 'preferencesDialog.autoDownload'
    ]
  }
]

/** "2026-12-06 14:05", as the original's list of backups (local time). */
function formatBackupTime(time: number): string {
  const date = new Date(time)
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** The icons of the sidebar's fixed views, as in the sidebar. */
const SIDEBAR_ICONS: Record<(typeof SIDEBAR_VIEWS)[number], React.ReactNode> = {
  inbox: <Inbox size={16} aria-hidden />,
  today: <CalendarDays size={16} aria-hidden />,
  upcoming: <CalendarRange size={16} aria-hidden />,
  filtersLabels: <LayoutGrid size={16} aria-hidden />,
  reports: <Activity size={16} aria-hidden />
}

/** The system owns the time zone. No setting is persisted (plan E102). */
function SystemTimeZone(): React.JSX.Element {
  const t = useT()
  const id = useId()
  const zone = localTimeZone()
  const now = new Date()
  return (
    <div className={styles.row}>
      <label htmlFor={id} className={styles.rowLabel}>{t('preferences.general.timeZone')}</label>
      <select
        id={id}
        className={styles.select}
        disabled
        aria-describedby={`${id}-hint`}
        title={`${zone} (UTC${timeZoneOffset(zone, now)})`}
      >
        <option>{timeZoneLabel(zone, now)}</option>
      </select>
      <small className={styles.rowHint} id={`${id}-hint`}>{t('preferences.general.timeZoneHint')}</small>
    </div>
  )
}

type ShortcutAction = keyof GlobalShortcutStatus['errors']

interface ShortcutView {
  status?: GlobalShortcutStatus
  /** A rejected attempt belongs to this window, not to the shared registration. */
  refusal?: { kind: ShortcutAction; error: NonNullable<GlobalShortcutStatus['errors'][ShortcutAction]> }
}

const SINGLE_PANE = '(max-width: 660px)'

export function PreferencesDialog(): React.JSX.Element | null {
  const open = useAppStore((state) => state.preferencesOpen)
  const settings = useAppStore((state) => state.settings)
  const closePreferences = useAppStore((state) => state.closePreferences)
  const refresh = useAppStore((state) => state.refresh)
  const refreshArchive = useAppStore((state) => state.refreshArchive)
  const notify = useAppStore((state) => state.notify)
  const { draft, folderPending, patch } = usePreferenceWrites(settings)
  const paneId = useId()
  const focusSection = useRef(false)
  const [backupBusy, setBackupBusy] = useState(false)
  const [importingTodoist, setImportingTodoist] = useState(false)
  const [todoistReport, setTodoistReport] = useState<TodoistImportSummary | null>(null)
  const [preview, setPreview] = useState<BackupPreview | null>(null)
  const selection = useRef<{ id: string | null; trigger: HTMLButtonElement } | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  /** The global shortcuts in effect (plan E27a); undefined while loading. */
  const [{ status: shortcuts, refusal }, setShortcutView] = useState<ShortcutView>({})
  const shortcutRevision = useRef(0)
  const shortcutAttempt = useRef(0)
  /** Automatic backups of the folder, newest first (plan E27b). */
  const [backupState, setBackupState] = useState<AutomaticBackupState | null>(null)
  const currentBackups = !folderPending && backupState?.folder === settings.backupFolder ? backupState : null
  const t = useT()
  const projects = useAppStore((state) => state.projects)
  const labels = useAppStore((state) => state.labels)
  const filters = useAppStore((state) => state.filters)
  // The original's two panes: sections on the left, with a search (plan E50).
  const initialSection = useAppStore((state) => state.preferencesSection)
  const [section, setSection] = useState<PreferencesSection>(
    PREFERENCES_SECTIONS.some((item) => item.id === initialSection) ? (initialSection as PreferencesSection) : 'general'
  )
  useLayoutEffect(() => {
    if (!open || section !== 'backups') return
    return () => {
      const request = selection.current
      if (!request) return
      selection.current = null
      setPreview(null)
      setBackupBusy(false)
      void window.rea.desktop.backupCancel(request.id).catch(() => undefined)
    }
  }, [open, section])
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const paneRef = useRef<HTMLDivElement>(null)
  const requestedSetting = useRef<string | null>(null)
  const [compact, setCompact] = useState(() => window.matchMedia(SINGLE_PANE).matches)
  const [showingSections, setShowingSections] = useState(false)
  const sectionsRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const closeSectionsRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const returning = useRef(false)

  useLayoutEffect(() => {
    const media = window.matchMedia(SINGLE_PANE)
    const resize = (): void => {
      // A section already chosen stays visible. Keep the search open
      // only when the user is typing in it during the resize.
      const focused = document.activeElement
      if (media.matches) {
        returning.current = !!sectionsRef.current?.contains(focused) || focused === paneRef.current
        setShowingSections(focused === searchRef.current && !!searchRef.current?.value)
      } else {
        setShowingSections(false)
        if (focused === toggleRef.current) closeRef.current?.focus()
        if (focused === closeSectionsRef.current) {
          const nav = sectionsRef.current
          const field = searchRef.current
          const current = nav?.querySelector<HTMLElement>('[aria-current]')
          const target = field?.value ? field : current ?? field
          target?.focus()
        }
      }
      setCompact(media.matches)
    }
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [])

  useLayoutEffect(() => {
    if (compact && showingSections) {
      if (!sectionsRef.current?.contains(document.activeElement)) sectionsRef.current?.focus()
    } else if (compact && returning.current) {
      toggleRef.current?.focus()
    }
    returning.current = showingSections
  }, [compact, showingSections])

  // Reveal the matching translated label after switching panes. Never
  // click the control or change a setting when following a search result.
  useLayoutEffect(() => {
    const title = requestedSetting.current
    const pane = paneRef.current
    if (!pane || showingSections) return
    if (focusSection.current) {
      pane.focus({ preventScroll: true })
      focusSection.current = false
    }
    if (title === null) return
    requestedSetting.current = null
    const choices = pane.querySelectorAll<HTMLElement>('span, label, legend, h3, h4, button, [aria-label]')
    const element = Array.from(choices).find((node) =>
      node.getAttribute('aria-label') === title || node.textContent?.trim() === title
    )
    if (element) {
      const row = element.closest(`.${styles.row}, .${styles.toggleRow}`) ?? element
      row.scrollIntoView({ block: 'center' })
    } else {
      pane.scrollTop = 0
    }
  }, [query, section, showingSections])

  function visitSection(id: PreferencesSection, title?: string) {
    requestedSetting.current = title ?? null
    focusSection.current = !compact
    if (!compact && id === section && !title) {
      focusSection.current = false
      paneRef.current?.focus({ preventScroll: true })
    }
    setQuery('')
    setSection(id)
    if (compact) setShowingSections(false)
  }

  useEffect(() => {
    if (!open) return
    let active = true
    const revision = ++shortcutRevision.current
    const off = window.rea.desktop.onShortcutsChanged(status => {
      shortcutRevision.current++
      setShortcutView(previous => {
        // The OS may also have taken or released the other combination
        // while recording. Keep this attempt's warning on the same key.
        const last = previous.refusal
        return { status, refusal: last && previous.status?.[last.kind] === status[last.kind] ? last : undefined }
      })
    })
    void window.rea.desktop.shortcuts().then(result => {
      if (active && result.ok && revision === shortcutRevision.current) setShortcutView({ status: result.data })
    })
    return () => {
      active = false
      shortcutRevision.current++
      shortcutAttempt.current++
      off()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    let revision = 0
    const refreshBackups = async (): Promise<void> => {
      const request = ++revision
      const result = await window.rea.desktop.listAutomaticBackups()
      if (request !== revision) return
      if (!result.ok) {
        setBackupState({ folder: settings.backupFolder, files: [], unreadable: true, issue: null })
      } else if (result.data.folder === settings.backupFolder) {
        setBackupState(result.data)
      }
    }
    const off = window.rea.desktop.onBackupChanged(() => void refreshBackups())
    void refreshBackups()
    return () => {
      revision++
      off()
    }
  }, [open, settings.backupFolder])
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus | null>(null)
  const [updateBusy, setUpdateBusy] = useState(false)
  const updateRevision = useRef(0)

  useEffect(() => {
    if (!open) return
    let active = true
    // Subscribe before reading. A later event wins over a delayed snapshot.
    const revision = ++updateRevision.current
    const off = window.rea.updates.onStatus((status) => {
      updateRevision.current++
      setUpdateStatus(status)
    })
    void window.rea.updates.status().then((result) => {
      if (active && revision === updateRevision.current && result.ok) setUpdateStatus(result.data)
    })
    return () => {
      active = false
      off()
    }
  }, [open])

  if (!open) return null

  const changeShortcut = async (kind: ShortcutAction, accelerator: string | null): Promise<void> => {
    const attempt = ++shortcutAttempt.current
    const revision = ++shortcutRevision.current
    const result = await window.rea.desktop.setShortcut(kind, accelerator)
    if (attempt !== shortcutAttempt.current) return
    if (!result.ok) {
      notify(result.error)
      return
    }
    // The response can arrive before or after the registration event.
    // Never let a late reply roll back a newer registration.
    const latest = revision === shortcutRevision.current
    const error = result.data.errors[kind]
    setShortcutView(previous => {
      const status = latest ? result.data : previous.status
      return { status, refusal: error && status?.[kind] === result.data[kind] ? { kind, error } : undefined }
    })
  }

  const shortcutError = (kind: ShortcutAction): string | null => {
    const error = refusal?.kind === kind ? refusal.error : shortcuts?.errors[kind]
    if (error === 'conflict' && kind === 'quickAdd') return t('preferences.shortcuts.errors.showConflict')
    return error ? t(`preferences.shortcuts.errors.${error}` as never) : null
  }

  const backupNow = async (): Promise<void> => {
    if (folderPending || draft.backupFolder !== useAppStore.getState().settings.backupFolder) return
    if (!draft.backupFolder) {
      notify(t('preferences.backups.needFolder'))
      return
    }
    setBackupBusy(true)
    try {
      const result = await window.rea.desktop.backupNow(draft.backupFolder)
      const changed = draft.backupFolder !== useAppStore.getState().settings.backupFolder
      if (!result.ok) notify(result.error)
      else if (!result.data.path) notify(t('preferences.backups.writeFailed'))
      else if (result.data.omittedAttachments) {
        const message = t('preferences.backups.partial', { count: result.data.omittedAttachments })
        notify(changed ? message + ' ' + t('preferences.backups.savedElsewhere') : message)
      } else notify(t(changed ? 'preferences.backups.previousFolder' : 'preferences.backups.done'), 'success')
    } catch {
      notify(t('preferences.backups.writeFailed'))
    } finally {
      setBackupBusy(false)
    }
  }

  const exportData = async (): Promise<void> => {
    setBackupBusy(true)
    try {
      const result = await window.rea.desktop.exportBackup()
      if (!result.ok) notify(result.error)
      else if (result.data.path) {
        if (result.data.omittedAttachments) {
          notify(t('preferences.backups.partial', { count: result.data.omittedAttachments }))
        } else notify(t('preferencesDialog.exported'), 'success')
      }
    } catch {
      notify(t('preferences.backups.writeFailed'))
    } finally {
      setBackupBusy(false)
    }
  }

  const returnToTrigger = (trigger: HTMLButtonElement): void => {
    window.setTimeout(() => {
      if (trigger.isConnected && document.activeElement === document.body) trigger.focus()
    }, 0)
  }

  const chooseRecovery = async (mode: RecoveryMode, trigger: HTMLButtonElement): Promise<void> => {
    if (selection.current || backupBusy) return
    const request = { id: null as string | null, trigger }
    selection.current = request
    setBackupBusy(true)
    try {
      const result = await window.rea.desktop.backupPreview(mode)
      if (selection.current !== request) {
        if (result.ok && result.data) void window.rea.desktop.backupCancel(result.data.id).catch(() => undefined)
        return
      }
      if (!result.ok) notify(result.error)
      else if (result.data) {
        request.id = result.data.id
        setPreview(result.data)
      }
    } catch {
      if (selection.current === request) notify(t('preferences.backups.recoveryFailed'))
    } finally {
      if (selection.current === request) {
        setBackupBusy(false)
        if (!request.id) {
          selection.current = null
          returnToTrigger(trigger)
        }
      }
    }
  }

  const cancelRecovery = (): void => {
    const request = selection.current
    if (!request) return
    selection.current = null
    setPreview(null)
    void window.rea.desktop.backupCancel(request.id).catch(() => undefined)
    returnToTrigger(request.trigger)
  }

  const recoverData = async (): Promise<void> => {
    const request = selection.current
    if (!preview || request?.id !== preview.id) return
    selection.current = null
    setPreview(null)
    setBackupBusy(true)
    try {
      const result = await window.rea.desktop.backupApply({ id: preview.id, mode: preview.mode })
      if (!result.ok) {
        notify(result.error)
        return
      }
      // Navigate only in the window that started the recovery. The global
      // notice must survive cancellation of the old dialog and navigation.
      const notice = recoveryNotice(result.data, t)
      notify(notice.message, notice.hasWarnings ? 'error' : 'success')
    } catch {
      notify(t('preferences.backups.recoveryFailed'))
      return
    } finally {
      setBackupBusy(false)
      returnToTrigger(request.trigger)
    }
    if (request.trigger.isConnected) useAppStore.getState().setActiveView({ type: 'inbox' })
    await refresh()
    await refreshArchive()
  }

  const updateAction = async (action: 'check' | 'download'): Promise<void> => {
    const revision = updateRevision.current
    setUpdateBusy(true)
    try {
      const result = await window.rea.updates[action]()
      if (!result.ok) notify(result.error)
      else if (revision === updateRevision.current) setUpdateStatus(result.data)
    } finally {
      setUpdateBusy(false)
    }
  }

  const installUpdate = async (): Promise<void> => {
    const result = await window.rea.updates.install()
    if (!result.ok) notify(result.error)
    else if (!result.data.started && updateStatus?.state === 'downloaded') {
      const latest = await window.rea.updates.status()
      if (latest.ok && latest.data.state !== 'installing') notify(t('system.updates.installFailed'))
    }
  }

  const checkUnavailable = updateStatus && ['checking', 'downloading', 'downloaded', 'installing'].includes(updateStatus.state)

  const openRelease = async (): Promise<void> => {
    const result = await window.rea.updates.openRelease()
    if (!result.ok) notify(result.error)
  }

  const importTodoist = async (): Promise<void> => {
    setImportingTodoist(true)
    const result = await window.rea.todoistImport()
    setImportingTodoist(false)
    if (!result.ok) {
      notify(result.code ? t.dynamic(`errors.${result.code}`, undefined, result.error) : result.error)
      return
    }
    if (!result.data) return
    await refresh()
    await refreshArchive()
    const summary = result.data
    notify(t('todoistImport.done', { summary: describeTodoistSummary(summary, t) }), 'success')
    // What was left out, and why, deserves more than a toast (E35a).
    const { completed, deleted, archived } = summary.skipped
    if (summary.warnings.length > 0 || completed + deleted + archived > 0) setTodoistReport(summary)
  }

  const chooseBackupFolder = async (): Promise<void> => {
    const result = await window.rea.desktop.chooseBackupFolder()
    if (!result.ok) {
      notify(result.error)
      return
    }
    if (result.data.path) {
      patch({ backupFolder: result.data.path, autoBackup: true })
    }
  }

  return (
    <>
      <Dialog
        open={open}
        motion="fade"
        onClose={closePreferences}
        onEscape={() => {
          if (query && document.activeElement === searchRef.current) {
            setQuery('')
            return
          }
          // Resize notifications can arrive a frame after the new viewport.
          if (showingSections && window.matchMedia(SINGLE_PANE).matches) setShowingSections(false)
          else closePreferences()
        }}
        label={t('preferencesDialog.title')}
        overlayClassName={styles.overlay}
        className={styles.dialog}
      >
        <div className={styles.layout}>
          <nav
            ref={sectionsRef}
            tabIndex={-1}
            onBlur={event => {
              // Shift+Tab in the narrow layout keeps the query for the return trip.
              const next = event.relatedTarget
              if (event.target === searchRef.current && next && next !== closeSectionsRef.current) setQuery('')
            }}
            onFocus={event => {
              // Clicking the panel background dismisses suggestions without losing the caret.
              if (event.target === event.currentTarget && event.relatedTarget === searchRef.current) {
                searchRef.current?.focus()
              }
            }}
            className={styles.nav}
            aria-label={t('preferences.sections')}
            hidden={compact && !showingSections}
          >
            <div className={styles.titleRow}>
              <h2 className={styles.title}>{t('preferencesDialog.title')}</h2>
              {compact ? (
                <button
                  ref={closeSectionsRef}
                  className={styles.close}
                  onClick={() => setShowingSections(false)}
                  aria-label={t('sidebar.close')}
                >
                  <PanelLeft size={18} aria-hidden />
                </button>
              ) : null}
            </div>
            <PreferenceSearch
              field={searchRef}
              allowMinimized={draft.openAtLogin}
              query={query}
              sections={PREFERENCES_SECTIONS}
              onChange={setQuery}
              onSelect={visitSection}
            />
            <div className={styles.navItems}>
              {PREFERENCES_SECTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={styles.navItem}
                  aria-current={item.id === section ? 'page' : undefined}
                  onClick={(event) => {
                    event.currentTarget.scrollIntoView({ block: 'nearest' })
                    visitSection(item.id)
                  }}
                >
                  {item.icon}
                  <span>{t(`preferences.sectionNames.${item.id}`)}</span>
                </button>
              ))}
            </div>
          </nav>
          <div className={styles.pane} hidden={compact && showingSections}>
            <div className={styles.header}>
              {compact ? (
                <button
                  ref={toggleRef}
                  className={styles.close}
                  onClick={() => setShowingSections(true)}
                  aria-label={t('sidebar.open')}
                >
                  <ChevronLeft size={24} aria-hidden />
                </button>
              ) : null}
              <h3 id={paneId} className={styles.paneTitle}>{t(`preferences.sectionNames.${section}`)}</h3>
              <button ref={closeRef} className={styles.close} onClick={closePreferences} aria-label={t('common.close')}>
                <X size={20} aria-hidden />
              </button>
            </div>
            <div key={section} ref={paneRef} className={styles.paneBody} data-preferences-section={section}
              role="region" aria-labelledby={paneId} tabIndex={-1}>
              {section === 'general' ? (
                <>
                  {/* The original's first general setting (plan E27c2). */}
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferences.general.language')}</span>
                    <select
                      className={styles.select}
                      value={draft.language}
                      onChange={(event) => patch({ language: event.target.value as AppSettings['language'] })}
                    >
                      <option value="system">{t('preferences.general.languageSystem')}</option>
                      <option value="pt-BR">{t('languages.ptBR')}</option>
                      <option value="en">{t('languages.en')}</option>
                    </select>
                  </label>
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferences.general.startPage')}</span>
                    <select
                      className={styles.select}
                      value={draft.startPage}
                      onChange={(event) => patch({ startPage: event.target.value })}
                    >
                      <option value="inbox">{t('sidebar.inbox')}</option>
                      <option value="today">{t('sidebar.today')}</option>
                      <option value="upcoming">{t('sidebar.upcoming')}</option>
                      {projects.map((project) => (
                        <option key={project.id} value={`project:${project.id}`}>
                          # {project.name}
                        </option>
                      ))}
                      {labels.map((label) => (
                        <option key={label.id} value={`label:${label.id}`}>
                          @{label.name}
                        </option>
                      ))}
                      {filters.map((filter) => (
                        <option key={filter.id} value={`filter:${filter.id}`}>
                          {filter.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <h4 className={styles.groupTitle}>{t('preferences.general.dateTime')}</h4>
                  <SystemTimeZone />
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferencesDialog.timeFormat')}</span>
                    <select
                      className={styles.select}
                      value={draft.timeFormat}
                      onChange={(event) =>
                        patch({
                          timeFormat: event.target.value as AppSettings['timeFormat']
                        })
                      }
                    >
                      <option value="24">{t('preferencesDialog.hours24')}</option>
                      <option value="12">{t('preferencesDialog.hours12')}</option>
                    </select>
                  </label>
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferences.general.dateFormat')}</span>
                    <select
                      className={styles.select}
                      value={draft.dateFormat}
                      onChange={(event) =>
                        patch({
                          dateFormat: event.target.value as AppSettings['dateFormat']
                        })
                      }
                    >
                      <option value="dmy">{t('preferences.general.dateDmy')}</option>
                      <option value="mdy">{t('preferences.general.dateMdy')}</option>
                    </select>
                  </label>
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferencesDialog.startOfWeek')}</span>
                    <select
                      className={styles.select}
                      value={draft.startOfWeek}
                      onChange={(event) =>
                        patch({
                          startOfWeek: event.target.value as AppSettings['startOfWeek']
                        })
                      }
                    >
                      <option value="monday">{t('preferences.general.weekdays.1')}</option>
                      <option value="sunday">{t('preferences.general.weekdays.7')}</option>
                    </select>
                  </label>
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferences.general.nextWeek')}</span>
                    <select
                      className={styles.select}
                      value={draft.nextWeekDay}
                      onChange={(event) =>
                        patch({
                          nextWeekDay: Number(event.target.value) as AppSettings['nextWeekDay']
                        })
                      }
                    >
                      {([1, 2, 3, 4, 5, 6, 7] as const).map((day) => (
                        <option key={day} value={day}>
                          {t(`preferences.general.weekdays.${day}` as never)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className={styles.dataHint}>{t('preferences.general.nextWeekHint')}</p>
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferences.general.weekend')}</span>
                    <select
                      className={styles.select}
                      value={draft.weekendStartDay}
                      onChange={(event) =>
                        patch({
                          weekendStartDay: Number(event.target.value) as AppSettings['weekendStartDay']
                        })
                      }
                    >
                      {([1, 2, 3, 4, 5, 6, 7] as const).map((day) => (
                        <option key={day} value={day}>
                          {t(`preferences.general.weekdays.${day}` as never)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className={styles.dataHint}>{t('preferences.general.weekendHint')}</p>
                  <ToggleRow
                    label={t('preferences.smartDates')}
                    hint={t('preferences.smartDatesHint')}
                    checked={draft.smartDateRecognition}
                    onChange={(checked) => patch({ smartDateRecognition: checked })}
                  />
                  <ToggleRow
                    label={t('preferences.general.sound')}
                    hint={t('preferences.general.soundHint')}
                    checked={draft.completedSound}
                    onChange={(checked) => patch({ completedSound: checked })}
                  />
                  <h4 className={styles.groupTitle}>{t('preferences.general.advanced')}</h4>
                  <ToggleRow
                    label={t('preferences.resetRecurringSubtasks')}
                    hint={t('preferences.resetRecurringSubtasksHint')}
                    checked={draft.resetRecurringSubtasks}
                    onChange={(checked) => patch({ resetRecurringSubtasks: checked })}
                  />
                  {/* ReaDo's own settings, after the original's (plan E93). */}
                  {/* ReaDo's own buttons, off as the original (plan E89). */}
                  <ToggleRow
                    label={t('preferences.general.extraControls')}
                    hint={t('preferences.general.extraControlsHint')}
                    checked={draft.extraControls}
                    onChange={(checked) => patch({ extraControls: checked })}
                  />
                  {/* The name on the sidebar's top button (plan E66). */}
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferences.general.sidebarName')}</span>
                    <input
                      className={styles.select}
                      value={draft.sidebarName}
                      maxLength={40}
                      placeholder={t('preferences.general.sidebarNamePlaceholder')}
                      onChange={(event) => patch({ sidebarName: event.target.value })}
                    />
                  </label>
                </>
              ) : null}
              {section === 'desktop' ? (
                <>
                  <ToggleRow
                    label={t('preferencesDialog.stayInTray')}
                    hint={t('preferencesDialog.stayInTrayHint')}
                    checked={draft.stayInTray}
                    onChange={(checked) => patch({ stayInTray: checked })}
                  />
                  <ToggleRow
                    label={t('preferencesDialog.openAtLogin')}
                    hint={t('preferencesDialog.openAtLoginHint')}
                    checked={draft.openAtLogin}
                    onChange={(checked) => patch({ openAtLogin: checked })}
                  />
                  {draft.openAtLogin ? (
                    // As the original: open only in the tray at login (plan E51f).
                    <ToggleRow
                      label={t('preferences.startMinimized')}
                      hint={t('preferences.startMinimizedHint')}
                      checked={draft.startMinimized}
                      onChange={(checked) => patch({ startMinimized: checked })}
                    />
                  ) : null}
                  {/* As the original's Desktop section: show / hide the app (plan E27a). */}
                  <ShortcutRecorder
                    label={t('preferences.shortcuts.showApp')}
                    value={shortcuts?.showApp ?? null}
                    saved={Boolean(settings.showAppShortcut)}
                    error={shortcutError('showApp')}
                    onChange={(accelerator) => void changeShortcut('showApp', accelerator)}
                  />
                  <ShortcutRecorder
                    label={t('preferences.shortcuts.quickAdd')}
                    value={shortcuts?.quickAdd ?? null}
                    saved={Boolean(settings.quickAddShortcut)}
                    error={shortcutError('quickAdd')}
                    hint={
                      shortcuts?.quickAdd && shortcuts.fallback
                        ? t('preferences.shortcuts.fallback', {
                            keys: acceleratorKeys(shortcuts.quickAdd, t('commands.space')).join('+')
                          })
                        : t('preferences.shortcuts.quickAddHint')
                    }
                    onChange={(accelerator) => void changeShortcut('quickAdd', accelerator)}
                  />
                </>
              ) : null}
              {section === 'theme' ? <ThemeSettings /> : null}
              {section === 'sidebar' ? (
                <>
                  {/* As the original: check boxes with the views' icons. */}
                  <span className={styles.settingTitle}>{t('preferences.sidebar.show')}</span>
                  {SIDEBAR_VIEWS.map((view) => (
                    <label key={view} className={styles.checkRow}>
                      <input
                        type="checkbox"
                        checked={!draft.sidebarHidden.includes(view)}
                        onChange={event => {
                          const visible = event.target.checked
                          patch(({ sidebarHidden }) => ({
                            sidebarHidden: visible
                              ? sidebarHidden.filter(item => item !== view)
                              : [...new Set([...sidebarHidden, view])]
                          }))
                        }}
                      />
                      {SIDEBAR_ICONS[view]}
                      {t(`sidebar.${view}` as never)}
                    </label>
                  ))}
                  <div className={styles.divider} />
                  <ToggleRow
                    label={t('preferences.sidebar.filtersLabels')}
                    hint={t('preferences.sidebar.filtersLabelsHint')}
                    checked={draft.sidebarFiltersLabels}
                    onChange={(checked) => patch({ sidebarFiltersLabels: checked })}
                  />
                  <ToggleRow
                    label={t('preferences.sidebar.counts')}
                    hint=""
                    checked={draft.sidebarCounts}
                    onChange={(checked) => patch({ sidebarCounts: checked })}
                  />
                  <span className={styles.rowHint}>{t('preferences.sidebar.example')}</span>
                  <ul className={styles.countExample} aria-hidden>
                    {(['work', 'home', 'study'] as const).map((sample, index) => (
                      <li key={sample}>
                        <span className={styles.countExampleHash}>#</span>
                        {t(`preferences.sidebar.samples.${sample}` as never)}
                        {draft.sidebarCounts ? <span className={styles.countExampleNumber}>{[3, 5, 1][index]}</span> : null}
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              {section === 'quickAdd' ? (
                <QuickAddBarSettings bar={draft.quickAddBar}
                  onChange={change => patch(current => ({ quickAddBar: change(current.quickAddBar) }))} />
              ) : null}
              {section === 'productivity' ? (
                <>
                  <ToggleRow
                    label={t('preferences.productivity.karma')}
                    hint={t('preferences.productivity.karmaHint')}
                    checked={draft.karmaEnabled}
                    onChange={(checked) => patch({ karmaEnabled: checked })}
                  />
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferences.productivity.dailyGoal')}</span>
                    <input
                      className={styles.select}
                      type="number"
                      min={0}
                      max={10000}
                      value={draft.dailyGoal}
                      onChange={(event) =>
                        patch({
                          dailyGoal: Math.max(0, Math.min(10_000, Math.trunc(Number(event.target.value) || 0)))
                        })
                      }
                    />
                  </label>
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferences.productivity.weeklyGoal')}</span>
                    <input
                      className={styles.select}
                      type="number"
                      min={0}
                      max={10000}
                      value={draft.weeklyGoal}
                      onChange={(event) =>
                        patch({
                          weeklyGoal: Math.max(0, Math.min(10_000, Math.trunc(Number(event.target.value) || 0)))
                        })
                      }
                    />
                  </label>
                  <ToggleRow
                    label={t('preferences.productivity.celebrations')}
                    hint={t('preferences.productivity.celebrationsHint')}
                    checked={draft.celebrations}
                    onChange={(checked) => patch({ celebrations: checked })}
                  />
                  <fieldset className={styles.daysOff}>
                    <legend className={styles.rowLabel}>{t('preferences.productivity.daysOff')}</legend>
                    {([1, 2, 3, 4, 5, 6, 7] as const).map((day) => (
                      <label key={day} className={styles.dayOff}>
                        <input
                          type="checkbox"
                          checked={draft.daysOff.includes(day)}
                          onChange={event => {
                            const checked = event.target.checked
                            patch(({ daysOff }) => ({
                              daysOff: checked
                                ? [...new Set([...daysOff, day])].sort()
                                : daysOff.filter(item => item !== day)
                            }))
                          }}
                        />
                        {t(`preferences.productivity.weekdays.${day}` as never)}
                      </label>
                    ))}
                    <span className={styles.rowHint}>{t('preferences.productivity.daysOffHint')}</span>
                  </fieldset>
                  <ToggleRow
                    label={t('preferences.productivity.vacation')}
                    hint={t('preferences.productivity.vacationHint')}
                    checked={draft.vacationMode}
                    onChange={(checked) => patch({ vacationMode: checked })}
                  />
                </>
              ) : null}
              {section === 'reminders' ? (
                <>
                  {/* "N min before" for every task with a time (plan E21b, decision 13). */}
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferences.autoReminder')}</span>
                    <select
                      className={styles.select}
                      value={draft.autoReminderMinutes ?? 'off'}
                      onChange={(event) =>
                        patch({
                          autoReminderMinutes: event.target.value === 'off' ? null : Number(event.target.value)
                        })
                      }
                    >
                      <option value="off">{t('preferences.autoReminderOff')}</option>
                      {RELATIVE_REMINDER_MINUTES.map((minutes) => (
                        <option key={minutes} value={minutes}>
                          {formatRelativeReminder(minutes, t)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {/* As in the original: check that the system shows the notifications (E21d). */}
                  <div className={styles.divider} />
                  <span className={styles.settingTitle}>{t('preferences.testReminderTitle')}</span>
                  <span className={styles.rowHint}>{t('preferences.testReminderHint')}</span>
                  <div className={styles.row}>
                    <button
                      type="button"
                      className={styles.dataButton}
                      onClick={() =>
                        void window.rea.reminders.test().then((result) => {
                          if (!result.ok) notify(result.error)
                          else if (!result.data.shown) notify(t('preferences.testReminderUnsupported'))
                        })
                      }
                    >
                      {t('preferences.testReminder')}
                    </button>
                  </div>
                </>
              ) : null}
              {section === 'notifications' ? (
                <>
                  <ToggleRow
                    label={t('preferencesDialog.notifications')}
                    hint={t('preferencesDialog.notificationsHint')}
                    checked={draft.notifications}
                    onChange={(checked) => patch({ notifications: checked })}
                  />
                </>
              ) : null}
              {section === 'backups' ? (
                <>
                  {/* As the original's Backups section: the automatic copies first (plan E27b). */}
                  <p className={styles.backupIntro}>{t('preferences.backups.intro')}</p>
                  <ToggleRow
                    label={t('preferencesDialog.autoBackup')}
                    hint={t('preferences.backups.keepHint')}
                    checked={draft.autoBackup}
                    onChange={(checked) => patch({ autoBackup: checked })}
                  />
                  <div className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferencesDialog.backupFolder')}</span>
                    <span className={styles.folderPath} title={draft.backupFolder}>
                      {draft.backupFolder || t('preferencesDialog.noFolder')}
                    </span>
                    <button
                      className={styles.dataButton}
                      onClick={() => void chooseBackupFolder()}
                      disabled={backupBusy || folderPending}
                    >
                      {t('preferencesDialog.choose')}
                    </button>
                  </div>
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferences.backups.interval')}</span>
                    <select
                      className={styles.select}
                      value={draft.backupIntervalHours}
                      onChange={(event) =>
                        patch({ backupIntervalHours: Number(event.target.value) as AppSettings['backupIntervalHours'] })
                      }
                    >
                      <option value={6}>{t('preferences.backups.every6')}</option>
                      <option value={12}>{t('preferences.backups.every12')}</option>
                      <option value={24}>{t('preferences.backups.daily')}</option>
                    </select>
                  </label>
                  <label className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferences.backups.keep')}</span>
                    <select
                      className={styles.select}
                      value={draft.backupKeep}
                      onChange={(event) => patch({ backupKeep: Number(event.target.value) })}
                    >
                      {[...new Set([7, 14, 21, 30, 60, 90, draft.backupKeep])]
                        .sort((a, b) => a - b)
                        .map((count) => (
                          <option key={count} value={count}>
                            {count}
                          </option>
                        ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className={styles.createBackup}
                    onClick={() => void backupNow()}
                    disabled={backupBusy || folderPending}
                  >
                    <PlusCircle size={18} aria-hidden />
                    {t('preferences.backups.now')}
                  </button>
                  {draft.autoBackup && !draft.backupFolder && (
                    <p className={styles.backupWarning} role="status">{t('preferences.backups.waitingFolder')}</p>
                  )}
                  {currentBackups?.issue && (
                    <p className={styles.backupWarning}>{describeBackupIssue(currentBackups.issue, t)}</p>
                  )}
                  <ul className={styles.backupList} aria-label={t('preferences.backups.list')}>
                    {currentBackups && currentBackups.files.length === 0 ? (
                      <li className={styles.dataHint}>
                        {t(currentBackups.unreadable ? 'preferences.backups.unreadable' : 'preferences.backups.empty')}
                      </li>
                    ) : (
                      currentBackups?.files.map((backup) => (
                        <li key={backup.name} className={styles.backupItem}>
                          <span>
                            {formatBackupTime(backup.time)}
                            {backup.partial && <strong> · {t('preferences.backups.partialLabel')}</strong>}
                          </span>
                          <button
                            type="button"
                            className={styles.backupShow}
                            onClick={() =>
                              void window.rea.desktop.showBackupFile(backup.name, currentBackups.folder).then((result) => {
                                if (!result.ok) notify(result.error)
                              })
                            }
                          >
                            {t('preferences.backups.show')}
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                  <h4 className={styles.groupTitle}>{t('preferences.backups.manual')}</h4>
                  <div className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferences.backups.manual')}</span>
                    <div className={styles.dataActions}>
                      <button className={styles.dataButton} onClick={() => void exportData()} disabled={backupBusy}>
                        {t('preferencesDialog.export')}
                      </button>
                      <button
                        className={styles.dataButton}
                        onClick={event => void chooseRecovery('restore', event.currentTarget)}
                        disabled={backupBusy}
                      >
                        {t('preferencesDialog.import')}
                      </button>
                      <button className={styles.dataButton} onClick={event => void chooseRecovery('merge', event.currentTarget)} disabled={backupBusy}>
                        {t('preferencesDialog.merge')}
                      </button>
                    </div>
                  </div>
                  <div className={styles.row}>
                    <span className={styles.rowLabel}>{t('todoistImport.rowLabel')}</span>
                    <button
                      className={styles.dataButton}
                      onClick={() => void importTodoist()}
                      disabled={importingTodoist || backupBusy}
                    >
                      {importingTodoist ? t('todoistImport.importing') : t('todoistImport.button')}
                    </button>
                  </div>
                  <div className={styles.row}>
                    <span className={styles.rowLabel}>{t('priorityReview.rowLabel')}</span>
                    <button className={styles.dataButton} onClick={() => setReviewOpen(true)} disabled={backupBusy}>
                      {t('priorityReview.open')}
                    </button>
                  </div>
                  <div className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferences.logs')}</span>
                    <button
                      className={styles.dataButton}
                      onClick={() =>
                        void window.rea.desktop.openLogs().then((result) => {
                          if (!result.ok) notify(result.error)
                        })
                      }
                    >
                      {t('preferences.openLogs')}
                    </button>
                  </div>
                  <p className={styles.dataHint}>{t('preferences.logsHint')}</p>
                  <p className={styles.dataHint}>{t('preferencesDialog.backupHint')}</p>
                </>
              ) : null}
              {section === 'updates' ? (
                <>
                  <div className={styles.row}>
                    <span className={styles.rowLabel}>{t('preferencesDialog.currentVersion')}</span>
                    <span className={styles.folderPath}>v{updateStatus?.currentVersion ?? '—'}</span>
                    <div className={styles.dataActions}>
                      <button
                        className={styles.dataButton}
                        onClick={() => void updateAction('check')}
                        disabled={updateBusy || Boolean(checkUnavailable)}
                      >
                        {updateStatus?.state === 'checking' ? t('preferencesDialog.checking') : t('preferencesDialog.checkNow')}
                      </button>
                      <button className={styles.dataButton} onClick={() => void openRelease()}>
                        {t('preferencesDialog.openReleases')}
                      </button>
                      {updateStatus?.state === 'available' ? (
                        <button
                          className={styles.dataButton}
                          onClick={() => void updateAction('download')}
                          disabled={updateBusy}
                        >
                          {t('preferencesDialog.download')}
                        </button>
                      ) : null}
                      {updateStatus?.state === 'downloaded' ? (
                        <button className={styles.dataButton} onClick={() => void installUpdate()}>
                          {t('preferencesDialog.install')}
                        </button>
                      ) : null}
                    </div>
                  </div>
                  {updateStatus?.message ? <p role="status" className={styles.dataHint}>{updateStatus.message}</p> : null}
                  <ToggleRow
                    label={t('preferencesDialog.checkOnStart')}
                    hint={t('preferencesDialog.checkOnStartHint')}
                    checked={draft.checkUpdatesOnStartup}
                    onChange={(checked) => patch({ checkUpdatesOnStartup: checked })}
                  />
                  <ToggleRow
                    label={t('preferencesDialog.autoDownload')}
                    hint={t('preferencesDialog.autoDownloadHint')}
                    checked={draft.autoDownloadUpdates}
                    onChange={(checked) => patch({ autoDownloadUpdates: checked })}
                  />
                  <p className={styles.dataHint}>{t('preferences.updatesNote')}</p>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </Dialog>
      <TodoistReportDialog summary={todoistReport} onClose={() => setTodoistReport(null)} />
      <PriorityReviewDialog
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        onExportBackup={() => void exportData()}
        backupBusy={backupBusy}
      />
      {preview && (
        <BackupPreviewDialog preview={preview} onCancel={cancelRecovery} onConfirm={() => void recoverData()} />
      )}
    </>
  )
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange
}: {
  label: string
  hint: string
  checked: boolean
  onChange: (checked: boolean) => void
}): React.JSX.Element {
  const t = useT()
  // As the original: the title, then the switch on the left with
  // "Ativado"/"Desativado", then the hint.
  return (
    <div className={styles.toggleRow}>
      <span className={styles.settingTitle}>{label}</span>
      <span className={styles.toggleLine}>
        <button
          type="button"
          className={styles.toggle}
          data-checked={checked}
          onClick={() => onChange(!checked)}
          aria-pressed={checked}
          aria-label={label}
        >
          <span className={styles.toggleThumb} />
        </button>
        <span className={styles.toggleState} aria-hidden>
          {checked ? t('preferencesDialog.on') : t('preferencesDialog.off')}
        </span>
      </span>
      {hint ? <span className={styles.rowHint}>{hint}</span> : null}
    </div>
  )
}
