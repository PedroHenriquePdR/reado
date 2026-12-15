import { app, shell } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { UpdateStatus } from '@shared/types'
import { getSettings } from './db/settings'
import { mainT } from './i18n'

export const RELEASE_PAGE =
  'https://github.com/PedroHenriquePdR/reado/releases/latest'

let status: UpdateStatus = {
  state: 'idle',
  currentVersion: app.getVersion(),
  availableVersion: null,
  percent: null,
  message: null
}
let sendStatus: (value: UpdateStatus) => void = () => {}
let initialized = false
let startupTimer: NodeJS.Timeout | null = null

function setStatus(patch: Partial<UpdateStatus>): UpdateStatus {
  status = { ...status, ...patch, currentVersion: app.getVersion() }
  sendStatus(status)
  return status
}

export function getUpdateStatus(): UpdateStatus {
  return { ...status, currentVersion: app.getVersion() }
}

export function initUpdates(sender: (value: UpdateStatus) => void): void {
  if (initialized) {
    sendStatus = sender
    return
  }
  initialized = true
  sendStatus = sender

  // The provider logs raw URLs, local paths and stacks to the console by
  // default. Keep a short diagnostic per failed stage in the local log.
  autoUpdater.logger = null
  autoUpdater.autoDownload = false
  // Unsigned builds: the updater cannot verify the publisher, so an update is
  // only installed when the user clicks "Instalar e reiniciar" (M8 revisits).
  autoUpdater.autoInstallOnAppQuit = false

  autoUpdater.on('download-progress', ({ percent }) => {
    if (status.state !== 'downloading' || !Number.isFinite(percent)) return
    const next = Math.max(status.percent ?? 0, Math.min(Math.round(percent), 100))
    if (next === status.percent) return
    setStatus({ percent: next, message: mainT()('system.updates.downloading', { percent: next }) })
  })
  autoUpdater.on('update-downloaded', (info) => {
    if (status.state === 'downloading' && status.availableVersion === info.version) {
      downloadConfirmed = true
    }
  })
  // Check and download errors also reject their promises. Installation is
  // different: a native error may arrive after quitAndInstall has returned.
  autoUpdater.on('error', () => {
    if (status.state === 'installing') failUpdate('installFailed')
  })
}

let downloadConfirmed = false

function failUpdate(reason: 'checkFailed' | 'downloadFailed' | 'installFailed'): UpdateStatus {
  console.warn('[updates]', reason)
  return setStatus({
    state: 'error',
    availableVersion: null,
    percent: null,
    message: mainT()(`system.updates.${reason}`)
  })
}

export async function checkForUpdates(): Promise<UpdateStatus> {
  // A manual request replaces the delayed startup request.
  stopUpdateChecks()
  if (['checking', 'downloading', 'downloaded', 'installing'].includes(status.state)) {
    return getUpdateStatus()
  }
  if (!app.isPackaged) {
    return setStatus({ state: 'disabled', message: mainT()('system.updates.installedOnly') })
  }

  // The library's automatic mode starts a second, separate promise. Keep
  // control of that step and recheck consent after the network round trip.
  const automatic = getSettings().autoDownloadUpdates
  setStatus({ state: 'checking', message: null, availableVersion: null, percent: null })
  try {
    const result = await autoUpdater.checkForUpdates()
    if (!result) {
      return setStatus({ state: 'disabled', message: mainT()('system.updates.unavailable') })
    }
    if (!result.isUpdateAvailable) {
      return setStatus({ state: 'not-available', message: mainT()('system.updates.upToDate') })
    }
    const version = result.updateInfo.version
    if (automatic && getSettings().autoDownloadUpdates) return startDownload(version)
    return setStatus({
      state: 'available',
      availableVersion: version,
      message: mainT()('system.updates.available', { version })
    })
  } catch {
    return failUpdate('checkFailed')
  }
}

async function startDownload(version: string): Promise<UpdateStatus> {
  downloadConfirmed = false
  setStatus({
    state: 'downloading',
    availableVersion: version,
    percent: 0,
    message: mainT()('system.updates.starting')
  })
  try {
    // The event may precede a cache failure. Require the matching event
    // and the package path returned by the completed download.
    const files = await autoUpdater.downloadUpdate()
    if (!downloadConfirmed || !files[0]?.trim()) return failUpdate('downloadFailed')
    return setStatus({ state: 'downloaded', percent: 100, message: mainT()('system.updates.ready') })
  } catch {
    return failUpdate('downloadFailed')
  }
}

export async function downloadUpdate(): Promise<UpdateStatus> {
  if (status.state !== 'available' || !status.availableVersion) return getUpdateStatus()
  return startDownload(status.availableVersion)
}

export function installUpdate(): { started: boolean } {
  if (status.state !== 'downloaded') return { started: false }
  setStatus({ state: 'installing', message: mainT()('system.updates.installing') })
  setImmediate(() => {
    if (status.state !== 'installing') return
    try {
      autoUpdater.quitAndInstall(false, true)
    } catch {
      failUpdate('installFailed')
    }
  })
  return { started: true }
}

export async function openLatestRelease(): Promise<{ opened: boolean }> {
  await shell.openExternal(RELEASE_PAGE)
  return { opened: true }
}

export function scheduleStartupUpdateCheck(): void {
  stopUpdateChecks()
  if (!app.isPackaged || !getSettings().checkUpdatesOnStartup) return
  startupTimer = setTimeout(() => {
    startupTimer = null
    if (getSettings().checkUpdatesOnStartup) void checkForUpdates()
  }, 10_000)
  startupTimer.unref?.()
}

export function stopUpdateChecks(): void {
  if (startupTimer) {
    clearTimeout(startupTimer)
    startupTimer = null
  }
}
