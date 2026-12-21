import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import {
  app,
  autoUpdater as nativeUpdater,
  BrowserWindow,
  dialog,
  Menu,
  Tray,
  globalShortcut,
  nativeImage,
  screen,
  session,
  shell
} from 'electron'
import { broadcastFocus, startFocusClock, stopFocusClock } from './focus'
import { EVENTS } from '@shared/ipc'
import { parseDeepLink, type DeepLinkTarget } from '@shared/deeplink'
import {
  closeDatabase,
  initDatabase,
  isDatabaseInitialized,
  NewerSchemaError
} from './db/database'
import { mergeBackupFromFile, readBackupFromFile, writeBackupToFile } from './db/backup'
import { onBackupChanged, stopAutoBackup } from './auto-backup'
import { describeBackupIssue, recoveryNotice, type RecoveredBackup } from '@shared/backup'
import { isAppError } from '@shared/errors'
import { importTodoistFile } from './todoist-import'
import { bootT, mainLanguage, mainT } from './i18n'
import {
  describeTodoistSkipped,
  describeTodoistSummary,
  describeTodoistWarning
} from '@shared/todoist-import'
import { pruneHistory } from './db/helpers'
import { getSetting, getSettings, setSetting, updateSettings } from './db/settings'
import { registerShortcuts, sameShortcut, type ShortcutStatus } from './shortcuts'
import { composerBounds, restoreBounds, type WindowState } from './window-state'
import { buildAppMenuTemplate, nextZoomLevel, type ZoomDirection } from './app-menu'
import { buildTrayFavorites, buildTrayTemplate, priorityDotBitmap, trayMenuState, type TrayActions, type TrayMenuState } from './tray-menu'
import { AUTOSTART_FILE_NAME, autostartDesktopEntry } from './autostart'
import { listTasks } from './db/tasks'
import { listProjects } from './db/projects'
import { listLabels } from './db/labels'
import { listFilters } from './db/filters'
import { formatDateKey } from '@shared/date'
import { taskDueDateKey } from '@shared/due'
import { installFileLogger } from './logger'
import { purgeDeletedCommentAttachments } from './db/attachments'
import { parseReminderActionUrl } from './reminder-actions'
import { applyReminderAction, reminderActionTokens, showTestReminder, startReminders } from './reminder-notifications'
import type { ReminderScheduler } from './reminder-scheduler'
import { registerIpcHandlers } from './ipc'
import { initUpdates, scheduleStartupUpdateCheck, stopUpdateChecks } from './updates'
import { filesFromArgv } from './open-files'
import { stagePaths } from './attachment-staging'
import {
  applyNetworkPolicy,
  UPDATER_PARTITION,
  UPDATER_PARTITION_OPTIONS
} from './network-policy'

process.on('uncaughtException', (error) => {
  console.error('[main] uncaught exception:', error)
})
process.on('unhandledRejection', (reason) => {
  console.error('[main] unhandled rejection:', reason)
})

const PROTOCOL = 'reado'

let mainWindow: BrowserWindow | null = null
/** Started by the login item or autostart file with "--hidden" (plan E51f). */
let startHidden = process.argv.includes('--hidden')
let quickAddWindow: BrowserWindow | null = null
let tray: Tray | null = null
let reminders: ReminderScheduler | null = null
let isQuitting = false
let pendingDeepLink: string | null =
  process.argv.find((argument) => argument.startsWith(`${PROTOCOL}://`)) ?? null
// Files the system asked to open with the ReaDo (plan E19b). In development
// argv also carries the app path, after the executable.
const ARGV_SKIP = process.defaultApp ? 2 : 1
let pendingFiles: string[] = filesFromArgv(process.argv, process.cwd(), ARGV_SKIP)

/** Opens quick add in the main window with the files attached (plan E19b). */
function openFilesInQuickAdd(paths: string[]): void {
  const staged = stagePaths(paths)
  if (staged.length === 0) return
  showMainWindow()
  sendToMain(EVENTS.openFiles, staged)
}

function readWindowState(): WindowState {
  return restoreBounds(
    getSetting('windowState'), screen.getPrimaryDisplay().workArea,
    screen.getAllDisplays().map(display => display.workArea)
  )
}

function preloadPath(): string {
  return join(__dirname, '../preload/index.js')
}

function loadRenderer(window: BrowserWindow, query?: Record<string, string>): void {
  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    const url = new URL(process.env.ELECTRON_RENDERER_URL)
    for (const [key, value] of Object.entries(query ?? {})) {
      url.searchParams.set(key, value)
    }
    void window.loadURL(url.toString())
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'), {
      query
    })
  }
}

function secureWindow(window: BrowserWindow): void {
  window.webContents.setWindowOpenHandler(({ url }) => {
    // Links in descriptions and comments (plan E19d): http, https and mailto.
    if (url.startsWith('https://') || url.startsWith('http://') || url.startsWith('mailto:')) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  window.webContents.on('will-navigate', (event, url) => {
    const current = window.webContents.getURL()
    if (url !== current && !url.startsWith('devtools://')) {
      event.preventDefault()
      if (url.startsWith('https://') || url.startsWith('http://')) {
        void shell.openExternal(url)
      }
    }
  })
}

function createMainWindow(): BrowserWindow {
  const { maximized, ...bounds } = readWindowState()
  const window = new BrowserWindow({
    ...bounds,
    show: false,
    backgroundColor: '#fafafa',
    // The menu bar shows on Linux and Windows, as the original's (plan E51a).
    autoHideMenuBar: false,
    title: 'ReaDo',
    webPreferences: {
      preload: preloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  // maximize() also shows a hidden Electron window. Defer it until
  // the first real show, even if the app starts in the tray.
  let maximizeOnShow = maximized
  if (maximized) {
    window.once('show', () => {
      maximizeOnShow = false
      window.maximize()
    })
  }
  window.once('ready-to-show', () => {
    // Started with the system minimized (--hidden, plan E51f): only the tray,
    // and only when there is a tray to open it from.
    if (startHidden && hasTray()) {
      startHidden = false
      return
    }
    startHidden = false
    window.show()
  })
  // Zoom and keep on top, as they were left (plan E51b/e).
  const settings = getSettings()
  window.setAlwaysOnTop(settings.alwaysOnTop)
  window.webContents.on('did-finish-load', () => window.webContents.setZoomLevel(getSettings().zoomLevel))
  // Ctrl+Shift+= and the keypad + also zoom in, as Ctrl+= (plan E51b).
  window.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || !(input.control || input.meta) || input.alt) return
    if (recorders.has(window.webContents)) return
    if (input.key === '+' || input.code === 'NumpadAdd') {
      event.preventDefault()
      zoomMainWindow('in')
    } else if (input.code === 'NumpadSubtract') {
      event.preventDefault()
      zoomMainWindow('out')
    }
  })
  secureWindow(window)

  const saveState = (): void => {
    if (window.isDestroyed() || !isDatabaseInitialized()) return
    const bounds = window.getNormalBounds()
    setSetting('windowState', {
      width: bounds.width,
      height: bounds.height,
      x: bounds.x,
      y: bounds.y,
      maximized: maximizeOnShow || window.isMaximized()
    })
  }

  window.on('close', (event) => {
    saveState()
    if (!isQuitting && hasTray() && getSettings().stayInTray) {
      event.preventDefault()
      window.hide()
    }
  })

  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null
    quitIfOnlyComposer()
  })

  loadRenderer(window)
  return window
}

function showMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    mainWindow = createMainWindow()
    mainWindow.once('ready-to-show', () => {
      mainWindow?.show()
      mainWindow?.focus()
    })
    return
  }
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function sendToMain(channel: string, payload?: unknown): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  const deliver = (): void => {
    if (!mainWindow || mainWindow.isDestroyed()) return
    mainWindow.webContents.send(channel, payload)
  }
  if (mainWindow.webContents.isLoadingMainFrame()) {
    mainWindow.webContents.once('did-finish-load', deliver)
  } else {
    deliver()
  }
}

function navigateMain(target: DeepLinkTarget): void {
  showMainWindow()
  sendToMain(EVENTS.navigate, target)
}

/**
 * "Abrir em nova janela", as the original (plan E70): another window of the
 * app on a view or a task, with the same database. It closes for good (no
 * tray), and what changes in one window reloads the others.
 */
const extraWindows = new Set<BrowserWindow>()

function openExtraWindow(target: string): void {
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
  const { maximized: _maximized, ...bounds } = restoreBounds('{"width":980,"height":760}', area, [])
  const window = new BrowserWindow({
    ...bounds,
    show: false,
    backgroundColor: '#fafafa',
    autoHideMenuBar: false,
    title: 'ReaDo',
    webPreferences: {
      preload: preloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  extraWindows.add(window)
  window.once('ready-to-show', () => window.show())
  window.webContents.on('did-finish-load', () => window.webContents.setZoomLevel(getSettings().zoomLevel))
  window.on('closed', () => {
    extraWindows.delete(window)
    quitIfOnlyComposer()
  })
  secureWindow(window)
  loadRenderer(window, { target })
}

/** A write in one window reloads the others, when there are others (plan E70). */
function notifyOtherWindows(sender?: Electron.WebContents): void {
  broadcastFocus()
  // A hidden global composer keeps its draft, including the destination and labels.
  for (const window of [mainWindow, ...extraWindows, quickAddWindow]) {
    if (!window || window.isDestroyed() || window.webContents === sender) continue
    try {
      window.webContents.send(EVENTS.tasksChanged)
    } catch {
      // A committed write is still successful if a window is going away.
      console.warn('[windows] could not notify a window')
    }
  }
}

function broadcastTasksChanged(): void {
  try {
    refreshTray()
  } catch {
    console.warn('[windows] could not refresh the tray')
  }
  notifyOtherWindows()
}

function hasTray(): boolean {
  return !!tray && !tray.isDestroyed()
}

/** A hidden global composer prevents Electron from emitting window-all-closed.
 * Keep a visible one usable until it finishes or is dismissed. */
function wouldQuitWithComposer(): boolean {
  if (isQuitting || process.platform === 'darwin' || mainWindow || extraWindows.size) return false
  return !hasTray() || !getSettings().stayInTray
}

function quitIfOnlyComposer(): void {
  if (!quickAddWindow || quickAddWindow.isDestroyed() || quickAddWindow.isVisible()) return
  if (wouldQuitWithComposer()) app.quit()
}

function quickAddPosition(): Electron.Rectangle {
  return composerBounds(screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea)
}

function createQuickAddWindow(): BrowserWindow {
  if (quickAddWindow && !quickAddWindow.isDestroyed()) return quickAddWindow

  const window = new BrowserWindow({
    ...quickAddPosition(),
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    hasShadow: true,
    title: 'ReaDo — ' + mainT()('preferences.sectionNames.quickAdd'),
    webPreferences: {
      preload: preloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  window.setAlwaysOnTop(true, 'floating')
  window.on('blur', () => {
    if (!window.webContents.isDevToolsOpened()) {
      setTimeout(() => {
        // A quick reopen before the timeout must not hide the new draft.
        // A switch to another app must never quit the last editor.
        if (!window.isDestroyed() && !window.isFocused() && !wouldQuitWithComposer()) window.hide()
      }, 150)
    }
  })
  window.on('hide', () => setImmediate(quitIfOnlyComposer))
  window.on('closed', () => {
    quickAddWindow = null
  })
  window.once('ready-to-show', () => {
    window.show()
    window.focus()
  })
  secureWindow(window)
  loadRenderer(window, { window: 'quick-add' })
  quickAddWindow = window
  return window
}

function showQuickAdd(): void {
  const window = createQuickAddWindow()
  window.setBounds(quickAddPosition())
  window.show()
  window.focus()
}

function hideQuickAdd(): void {
  if (quickAddWindow && !quickAddWindow.isDestroyed()) quickAddWindow.hide()
}

function quickAddDone(): void {
  hideQuickAdd()
  broadcastTasksChanged()
}

function iconPath(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'icon.png')
    : join(app.getAppPath(), 'build/icon.png')
}

const PRIORITY_COLORS: Record<1 | 2 | 3 | 4, [number, number, number]> = {
  1: [209, 69, 59],
  2: [235, 137, 9],
  3: [36, 111, 224],
  4: [150, 150, 150]
}
const priorityIcons = new Map<number, Electron.NativeImage>()

/** ReaDo's own priority dots for the tray (plan E51g). */
function priorityIcon(priority: 1 | 2 | 3 | 4): Electron.NativeImage {
  let icon = priorityIcons.get(priority)
  if (!icon) {
    icon = nativeImage.createFromBitmap(priorityDotBitmap(16, PRIORITY_COLORS[priority]), { width: 16, height: 16 })
    priorityIcons.set(priority, icon)
  }
  return icon
}

let installedTray: TrayMenuState | null = null
let installedFavorites: (Pick<TrayMenuState, 'language' | 'favorites'> & { submenu: Menu }) | null = null
let trayTimer: NodeJS.Timeout | null = null
let trayDay = ''

const trayActions: TrayActions = {
  open: () => showMainWindow(),
  quickAdd: () => showQuickAdd(),
  openTask: (id) => navigateMain({ type: 'task', id }),
  navigate: (view) => navigateMain({ type: view }),
  openFavorite: (kind, id) => navigateMain({ type: kind, id }),
  preferences: () => {
    showMainWindow()
    sendToMain(EVENTS.openPreferences)
  },
  toggleStayInTray: () => {
    // Electron already flipped the native checkbox. A second change before
    // the debounce can restore the old preference without restoring the UI.
    installedTray = null
    try {
      updateSettings({ stayInTray: !getSettings().stayInTray })
    } finally {
      broadcastTasksChanged()
    }
  },
  quit: () => {
    isQuitting = true
    app.quit()
  }
}

/** The tray menu from the data (plan E51g). */
function currentTrayMenu(todayKey: string): TrayMenuState {
  const settings = getSettings()
  const open = listTasks()
    .filter((task) => !task.isCompleted)
    .map((task) => ({ task, key: taskDueDateKey(task) }))
    .filter((entry): entry is { task: (typeof entry)['task']; key: string } => entry.key !== null && entry.key <= todayKey)
    .sort((a, b) => a.task.priority - b.task.priority || a.key.localeCompare(b.key))
  const favorites = [
    ...listProjects().filter((item) => item.isFavorite).map((item) => ({ kind: 'project' as const, id: item.id, name: item.name })),
    ...listLabels().filter((item) => item.isFavorite).map((item) => ({ kind: 'label' as const, id: item.id, name: `@${item.name}` })),
    ...listFilters().filter((item) => item.isFavorite).map((item) => ({ kind: 'filter' as const, id: item.id, name: item.name }))
  ]
  return trayMenuState({
    language: mainLanguage(),
    overdue: open.filter(entry => entry.key < todayKey).map(entry => entry.task),
    today: open.filter(entry => entry.key === todayKey).map(entry => entry.task),
    sidebarHidden: settings.sidebarHidden,
    favorites,
    stayInTray: settings.stayInTray,
    showAppAccelerator: shortcutStatus.showApp,
    quickAddAccelerator: shortcutStatus.quickAdd
  })
}

// On Linux, replacing a submenu can keep the previous native menu alive.
// Share only the child. Its parent item belongs to a new root each time.
function linuxTrayFavorites({ language, favorites }: TrayMenuState) {
  if (installedFavorites?.language === language && isDeepStrictEqual(installedFavorites.favorites, favorites)) {
    return installedFavorites
  }
  const submenu = Menu.buildFromTemplate(buildTrayFavorites({ language, favorites }, trayActions))
  return { language, favorites, submenu }
}

function updateTrayMenu(target: Tray): void {
  const todayKey = formatDateKey(new Date())
  const next = currentTrayMenu(todayKey)
  if (!isDeepStrictEqual(installedTray, next)) {
    const favorites = process.platform === 'linux' ? linuxTrayFavorites(next) : null
    const template = buildTrayTemplate(next, trayActions, priorityIcon, favorites?.submenu)
    target.setContextMenu(Menu.buildFromTemplate(template))
    installedFavorites = favorites
    installedTray = next
  }
  trayDay = todayKey
}

/** Check once after a burst of writes. Rebuild only if menu items changed. */
function refreshTray(): void {
  if (!hasTray()) return
  if (trayTimer) clearTimeout(trayTimer)
  trayTimer = setTimeout(() => {
    trayTimer = null
    if (!tray || tray.isDestroyed() || !isDatabaseInitialized()) return
    try {
      updateTrayMenu(tray)
    } catch (error) {
      console.warn('[main] could not build the tray menu:', error)
    }
  }, 300)
}

/**
 * Start with the system (plan E51f). macOS and Windows: the login item, with
 * "--hidden" when minimized. Linux: a .desktop file in the autostart folder
 * (XDG_CONFIG_HOME respected), written or removed only here, when the
 * setting changes or, if on, at start (so a moved AppImage still starts).
 */
function applyLoginItem({ atStart = false }: { atStart?: boolean } = {}): void {
  const settings = getSettings()
  if (process.platform !== 'linux') {
    if (atStart && !settings.openAtLogin) return
    // As the original: macOS takes only the switch; Windows passes --hidden.
    app.setLoginItemSettings(
      process.platform === 'darwin'
        ? { openAtLogin: settings.openAtLogin }
        : { openAtLogin: settings.openAtLogin, args: settings.startMinimized ? ['--hidden'] : [] }
    )
    return
  }
  const folder = join(process.env.XDG_CONFIG_HOME || join(app.getPath('home'), '.config'), 'autostart')
  const file = join(folder, AUTOSTART_FILE_NAME)
  try {
    if (settings.openAtLogin) {
      mkdirSync(folder, { recursive: true })
      const exec = process.env.APPIMAGE || process.execPath
      writeFileSync(file, autostartDesktopEntry({ exec, hidden: settings.startMinimized }), 'utf8')
    } else if (!atStart) {
      rmSync(file, { force: true })
    }
  } catch (error) {
    console.warn('[main] could not update the autostart file:', error)
  }
}

function createTray(): void {
  try {
    const image = nativeImage.createFromPath(iconPath())
    if (image.isEmpty()) {
      console.warn('[main] tray icon not found at', iconPath())
      return
    }
    tray = new Tray(image.resize({ width: 18, height: 18 }))
    tray.setToolTip('ReaDo')
    installedTray = null
    installedFavorites = null
    updateTrayMenu(tray)
    // At midnight "today" changes: build the menu again (plan E51g).
    setInterval(() => {
      if (formatDateKey(new Date()) !== trayDay) refreshTray()
    }, 60_000).unref()
    tray.on('click', () => showMainWindow())
    tray.on('double-click', () => showMainWindow())
    console.info('[main] tray ready')
  } catch (error) {
    if (tray && !tray.isDestroyed()) tray.destroy()
    tray = null
    console.error('[main] failed to create tray:', error)
  }
}

function setBadge(count: number, overlay: string | null): void {
  app.setBadgeCount(count)
  const t = mainT()
  if (tray && !tray.isDestroyed()) {
    tray.setToolTip(count > 0 ? t('badge.tooltip', { count }) : 'ReaDo')
  }
  // Windows has no badge count: an overlay on the taskbar icon, with the
  // original's tip ("N tarefas para hoje") (plan E28a).
  if (process.platform === 'win32' && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setOverlayIcon(
      overlay && count > 0 ? nativeImage.createFromDataURL(overlay) : null,
      count > 0 ? t('badge.overlay', { count }) : ''
    )
  }
}

/** The global shortcuts really registered (plan E27a). */
let shortcutStatus: ShortcutStatus = { quickAdd: null, showApp: null, errors: {} }

/** "Mostrar / Ocultar" as the original: hide when in front, else show. */
function toggleMainWindow(): void {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && mainWindow.isFocused()) {
    mainWindow.hide()
    return
  }
  showMainWindow()
}

// A recorder owns its pause. Closing or reloading its window may skip
// the cleanup effect in the renderer, including in a secondary window.
const recorders = new Map<Electron.WebContents, () => void>()

function pauseShortcuts(paused: boolean, sender: Electron.WebContents): boolean {
  if (!paused) {
    recorders.get(sender)?.()
    return false
  }
  if (recorders.has(sender)) return true
  if (sender.isDestroyed()) return false
  const owner = BrowserWindow.fromWebContents(sender)
  if (!owner || !owner.isVisible() || owner.isMinimized()) return false
  const resume = (): void => {
    if (!recorders.delete(sender)) return
    sender.removeListener('destroyed', resume)
    sender.removeListener('did-start-loading', resume)
    sender.removeListener('render-process-gone', resume)
    owner.removeListener('hide', cancel)
    owner.removeListener('minimize', cancel)
    if (!recorders.size && !isQuitting && isDatabaseInitialized()) updateShortcutStatus(registerGlobalShortcuts)
  }
  // Hiding to the tray can leave the focused button and the document's
  // visibility unchanged. End the pause even if the page is suspended.
  const cancel = (): void => {
    resume()
    if (!sender.isDestroyed()) sender.send(EVENTS.cancelShortcutRecording)
  }
  recorders.set(sender, resume)
  sender.once('destroyed', resume)
  sender.once('did-start-loading', resume)
  sender.once('render-process-gone', resume)
  owner.once('hide', cancel)
  owner.once('minimize', cancel)
  globalShortcut.unregisterAll()
  return true
}

/** The OS can claim a shortcut while a recorder is open. Publish the
 * final registration, never an intermediate attempt that gets rolled back. */
function updateShortcutStatus(change: () => ShortcutStatus): ShortcutStatus {
  const previous = shortcutStatus
  try {
    return change()
  } finally {
    if (!isDeepStrictEqual(previous, shortcutStatus)) {
      for (const window of [mainWindow, ...extraWindows]) {
        if (!window || window.isDestroyed() || window.webContents.isDestroyed()) continue
        window.webContents.send(EVENTS.shortcutsChanged, shortcutStatus)
      }
    }
  }
}

function registerGlobalShortcuts(settings = getSettings()): ShortcutStatus {
  globalShortcut.unregisterAll()
  shortcutStatus = registerShortcuts(
    { quickAdd: settings.quickAddShortcut, showApp: settings.showAppShortcut },
    (accelerator, handler) => globalShortcut.register(accelerator, handler),
    { quickAdd: () => showQuickAdd(), showApp: () => toggleMainWindow() }
  )
  // Testing an assignment must not end a recording in another window.
  if (recorders.size) globalShortcut.unregisterAll()
  refreshTray()
  console.info('[main] global shortcuts:', JSON.stringify(shortcutStatus))
  return shortcutStatus
}

/**
 * Changes a global shortcut (plan E27a): saved only when it registers; a
 * taken, invalid or repeated one keeps the previous and says why.
 */
function setGlobalShortcut(kind: 'quickAdd' | 'showApp', accelerator: string | null): ShortcutStatus {
  const key = kind === 'quickAdd' ? 'quickAddShortcut' : 'showAppShortcut'
  const settings = getSettings()
  const other = kind === 'quickAdd' ? 'showApp' : 'quickAdd'
  const reserved = other === 'quickAdd' ? settings.quickAddShortcut : settings.showAppShortcut
  if (sameShortcut(accelerator, reserved) || sameShortcut(accelerator, shortcutStatus[other])) {
    return { ...shortcutStatus, errors: { ...shortcutStatus.errors, [kind]: 'conflict' } }
  }
  const status = registerGlobalShortcuts({ ...settings, [key]: accelerator })
  if (accelerator && (status[kind] === null || status.errors[kind])) {
    const restored = registerGlobalShortcuts(settings)
    return { ...restored, errors: { ...restored.errors, [kind]: status.errors[kind] ?? 'taken' } }
  }
  try {
    updateSettings({ [key]: accelerator })
  } catch (error) {
    registerGlobalShortcuts(settings)
    throw error
  }
  return status
}

function handleDeepLink(url: string): void {
  if (!url.startsWith(`${PROTOCOL}://`)) return
  // A button of a reminder notification on Windows (plan E21c): its own token.
  if (url.startsWith(`${PROTOCOL}://reminder-action`)) {
    const parsed = parseReminderActionUrl(url)
    const target = parsed ? reminderActionTokens.consume(parsed.token) : null
    if (parsed && target) applyReminderAction(target, parsed.action)
    else console.warn('[main] reminder action ignored (unknown or used token)')
    return
  }
  // Every other destination, as the original's todoist:// ones (plan E28b).
  const link = parseDeepLink(url)
  if (!link) {
    console.warn('[main] unknown deep link:', url.slice(0, 200))
    showMainWindow()
    sendToMain(EVENTS.deepLinkInvalid)
    return
  }
  switch (link.kind) {
    case 'navigate':
      navigateMain(link.target)
      return
    case 'search':
      showMainWindow()
      sendToMain(EVENTS.openSearch, link.query)
      return
    case 'preferences':
      showMainWindow()
      sendToMain(EVENTS.openPreferences)
      return
    case 'quickAdd':
      // Filled in: the main window's quick add, as files opened with the
      // ReaDo (E19b); empty: the quick add window, as the global shortcut.
      if (link.prefill) {
        showMainWindow()
        sendToMain(EVENTS.openQuickAdd, link.prefill)
      } else {
        showQuickAdd()
      }
  }
}

const BACKUP_ARGUMENTS = ['--export-backup=', '--import-backup=', '--merge-backup=']
const CLI_ARGUMENTS = [...BACKUP_ARGUMENTS, '--import-todoist=']

function hasBackupCommand(args: string[]): boolean {
  return args.some(argument => BACKUP_ARGUMENTS.some(prefix => argument.startsWith(prefix)))
}

/** No renderer or preferences are available if opening the data fails. */
function refuseDatabase(error: unknown): void {
  isQuitting = true
  const newer = error instanceof NewerSchemaError
  const isCli = process.argv.some((argument) =>
    CLI_ARGUMENTS.some((prefix) => argument.startsWith(prefix))
  )
  const t = bootT()
  const message = newer ? t('system.newerDatabase.message') : t('system.databaseFailed.message')
  console.error('[db]', newer ? error.message : message)
  if (!isCli) {
    const folder = app.getPath('userData')
    const choice = dialog.showMessageBoxSync({
      type: 'error',
      title: 'ReaDo',
      message,
      detail: newer
        ? t('system.newerDatabase.detail', { folder })
        : t('system.databaseFailed.detail', { folder }),
      buttons: [t('system.newerDatabase.openFolder'), t('system.newerDatabase.quit')],
      defaultId: 1,
      cancelId: 1
    })
    if (choice === 0) void shell.openPath(folder)
  }
  app.exit(newer ? 3 : 1)
}

function logRecovery(result: RecoveredBackup): void {
  const { message, hasWarnings } = recoveryNotice(result, mainT())
  if (hasWarnings) console.warn('[backup]', message)
  else console.info('[backup]', message)
}

function runCliBackup(): boolean {
  const exportArg = process.argv.find((argument) => argument.startsWith('--export-backup='))
  const importArg = process.argv.find((argument) => argument.startsWith('--import-backup='))
  const mergeArg = process.argv.find((argument) => argument.startsWith('--merge-backup='))
  if (!exportArg && !importArg && !mergeArg) return false

  let failed = false
  try {
    if (exportArg) {
      const path = exportArg.slice('--export-backup='.length)
      const result = writeBackupToFile(path)
      if (result.omittedAttachments) {
        console.warn('[backup]', describeBackupIssue({ kind: 'partial', count: result.omittedAttachments }, mainT()))
      } else {
        console.info(`[backup] exported ${result.tables} tables`)
      }
    }
    if (importArg) {
      const path = importArg.slice('--import-backup='.length)
      logRecovery(readBackupFromFile(path))
    }
    if (mergeArg) {
      const path = mergeArg.slice('--merge-backup='.length)
      logRecovery(mergeBackupFromFile(path))
    }
  } catch (error) {
    console.error('[backup] command failed', isAppError(error) ? error.message : '')
    failed = true
  } finally {
    isQuitting = true
    if (failed) app.exit(1)
    else app.quit()
  }
  return true
}

function runCliTodoistImport(): boolean {
  const argument = process.argv.find((value) =>
    value.startsWith('--import-todoist=')
  )
  if (!argument) return false

  let failed = false
  try {
    const path = argument.slice('--import-todoist='.length)
    const summary = importTodoistFile(path)
    const t = mainT()
    console.info(`[todoist-import] ${describeTodoistSummary(summary, t)}`)
    for (const line of describeTodoistSkipped(summary.skipped, t)) {
      console.info(`[todoist-import] ${line}`)
    }
    for (const warning of summary.warnings) {
      console.warn(`[todoist-import] ${describeTodoistWarning(warning, t)}`)
    }
  } catch (error) {
    console.error('[todoist-import] command failed:', error)
    failed = true
  } finally {
    isQuitting = true
    if (failed) app.exit(1)
    else app.quit()
  }
  return true
}

function enforceOfflineMode(): void {
  if (!app.isPackaged) return
  // Must run before initUpdates(): the updater session is created here with
  // the same partition and options electron-updater uses.
  applyNetworkPolicy({
    defaultSession: session.defaultSession,
    updaterSession: session.fromPartition(UPDATER_PARTITION, UPDATER_PARTITION_OPTIONS)
  })
}

/**
 * The application menu on every system, as the original (plan E51a); built
 * again when its state (keep on top) or the language changes.
 */
function installApplicationMenu(): void {
  const template = buildAppMenuTemplate({
    platform: process.platform,
    t: mainT(),
    alwaysOnTop: getSettings().alwaysOnTop,
    appName: app.name,
    actions: {
      back: () => sendToMain(EVENTS.viewHistory, 'back'),
      forward: () => sendToMain(EVENTS.viewHistory, 'forward'),
      zoom: (direction) => zoomMainWindow(direction),
      toggleOnTop: () => setAlwaysOnTop(!getSettings().alwaysOnTop),
      preferences: () => {
        showMainWindow()
        sendToMain(EVENTS.openPreferences)
      },
      shortcuts: () => {
        showMainWindow()
        sendToMain(EVENTS.openShortcutsHelp)
      },
      logs: () => void shell.openPath(logsFolder()),
      print: () => printMainWindow()
    }
  })
  // Back and forward are keys of the renderer (testable, never twice):
  // the menu shows them without registering them (plan E51d).
  for (const menu of template) {
    if (!Array.isArray(menu.submenu)) continue
    for (const item of menu.submenu) {
      if (item.click === undefined || !item.accelerator) continue
      if (/^(Alt\+(Left|Right)|Cmd\+[[\]])$/.test(String(item.accelerator))) item.registerAccelerator = false
    }
  }
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

/** Zoom of the main window, saved for the next start (plan E51b). */
function zoomMainWindow(direction: ZoomDirection): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  const level = nextZoomLevel(mainWindow.webContents.getZoomLevel(), direction)
  mainWindow.webContents.setZoomLevel(level)
  updateSettings({ zoomLevel: level })
}

/** Keep the window on top (Ctrl+F11), saved (plan E51e). */
function setAlwaysOnTop(on: boolean): void {
  updateSettings({ alwaysOnTop: on })
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setAlwaysOnTop(on)
  installApplicationMenu()
}

/** Prints the current view (plan E51c), with the print style sheet. */
function printMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  showMainWindow()
  mainWindow.webContents.print({ printBackground: false }, (success, reason) => {
    if (!success && reason !== 'cancelled') console.warn('[main] print failed:', reason)
  })
}

function configureProtocol(): void {
  if (process.defaultApp && process.argv[1]) {
    app.setAsDefaultProtocolClient(PROTOCOL, process.execPath, [join(process.argv[1])])
  } else {
    app.setAsDefaultProtocolClient(PROTOCOL)
  }
}

// macOS: a file dropped on the Dock icon or opened with the ReaDo (plan E19b).
app.on('open-file', (event, path) => {
  event.preventDefault()
  if (app.isReady() && mainWindow) openFilesInQuickAdd([path])
  else pendingFiles.push(path)
})

app.on('open-url', (event, url) => {
  event.preventDefault()
  if (app.isReady()) handleDeepLink(url)
  else pendingDeepLink = url
})

process.on('SIGTERM', () => {
  isQuitting = true
  app.quit()
})

function logsFolder(): string {
  return join(app.getPath('userData'), 'logs')
}

const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  if (hasBackupCommand(process.argv)) {
    // A second instance cannot touch the live database. A zero exit status
    // would tell a caller the backup ran even though no file was opened.
    void app.whenReady().then(() => {
      console.error('[backup]', bootT()('preferences.backups.profileBusy'))
      app.exit(1)
    })
  } else app.quit()
} else {
  // The console and uncaught errors also go to userData/logs/main.log (E2d).
  installFileLogger(logsFolder())
  app.on('second-instance', (_event, argv, workingDirectory) => {
    if (hasBackupCommand(argv)) return
    const deepLink = argv.find((argument) => argument.startsWith(`${PROTOCOL}://`))
    const files = deepLink ? [] : filesFromArgv(argv, workingDirectory, ARGV_SKIP)
    if (deepLink) handleDeepLink(deepLink)
    else if (files.length > 0) openFilesInQuickAdd(files)
    else showMainWindow()
  })

  app.whenReady().then(() => {
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.rea.todoist')
    }

    try {
      const databasePath = join(app.getPath('userData'), 'reado.db')
      const newInstall = !existsSync(databasePath)
      initDatabase(databasePath)
      // Decision 7 (plan E27c2): a new installation follows the system's
      // language; an existing one keeps pt-BR, its language until now.
      if (newInstall) setSetting('language', 'system')
    } catch (error) {
      refuseDatabase(error)
      return
    }
    configureProtocol()

    if (runCliBackup()) return
    if (runCliTodoistImport()) return

    try {
      startFocusClock()
    } catch (error) {
      refuseDatabase(error)
      return
    }

    try {
      pruneHistory()
      purgeDeletedCommentAttachments()
    } catch (error) {
      console.warn('[history] could not finish journal and attachment cleanup:', error)
    }

    enforceOfflineMode()

    applyLoginItem({ atStart: true })

    registerIpcHandlers({
      setBadge,
      showMainWindow,
      hideQuickAdd,
      quickAddDone,
      backupImported: broadcastTasksChanged,
      focusChanged: broadcastFocus,
      // A reminder set for now (or the past) goes off at once, not up to 30 s later.
      remindersEdited: () => setTimeout(() => reminders?.check(), 0),
      testReminder: () => showTestReminder(),
      quickAddShortcut: () => shortcutStatus.quickAdd,
      shortcuts: () => shortcutStatus,
      setShortcut: (kind, accelerator) => updateShortcutStatus(() => setGlobalShortcut(kind, accelerator)),
      showBackupFile: (path) => shell.showItemInFolder(path),
      applyLoginItem: () => applyLoginItem(),
      // Menus and tray in the new language (plan E27c2).
      languageChanged: () => {
        installApplicationMenu()
        refreshTray()
      },
      dataChanged: (sender) => {
        refreshTray()
        notifyOtherWindows(sender)
      },
      openWindow: (target) => openExtraWindow(target),
      pauseShortcuts,
      openLogs: () => shell.openPath(logsFolder())
    })
    onBackupChanged((issue) => {
      for (const window of [mainWindow, ...extraWindows]) {
        if (!window || window.isDestroyed()) continue
        try {
          window.webContents.send(EVENTS.backupChanged, issue)
        } catch {
          console.warn('[backup] could not notify a window')
        }
      }
    })
    initUpdates((status) => {
      for (const window of [mainWindow, ...extraWindows]) {
        if (window && !window.isDestroyed()) window.webContents.send(EVENTS.updateStatus, status)
      }
    })
    installApplicationMenu()

    mainWindow = createMainWindow()
    registerGlobalShortcuts()
    createTray()
    reminders = startReminders(navigateMain)
    scheduleStartupUpdateCheck()

    if (pendingDeepLink) {
      const url = pendingDeepLink
      pendingDeepLink = null
      setTimeout(() => handleDeepLink(url), 600)
    } else if (pendingFiles.length > 0) {
      const files = pendingFiles
      pendingFiles = []
      openFilesInQuickAdd(files)
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createMainWindow()
      } else {
        showMainWindow()
      }
    })
  })

  // An updater can close the windows before app emits before-quit.
  // A failed installation must still leave ordinary tray behaviour intact.
  const allowClose = (): void => { isQuitting = true }
  app.on('before-quit', allowClose)
  nativeUpdater.on('before-quit-for-update', allowClose)

  app.on('window-all-closed', () => {
    if (process.platform === 'darwin') return
    if (!isQuitting && (!hasTray() || !getSettings().stayInTray)) app.quit()
  })

  app.on('will-quit', () => {
    stopFocusClock()
    globalShortcut.unregisterAll()
    stopUpdateChecks()
    stopAutoBackup()
    reminders?.stop()
    reminders = null
  })

  app.on('quit', () => {
    closeDatabase()
  })
}
