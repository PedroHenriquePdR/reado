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

  autoUpdater.autoDownload = false
  // Unsigned builds: the updater cannot verify the publisher, so an update is
  // only installed when the user clicks "Instalar e reiniciar" (M8 revisits).
  autoUpdater.autoInstallOnAppQuit = false

  autoUpdater.on('checking-for-update', () => {
    setStatus({ state: 'checking', message: null, availableVersion: null, percent: null })
  })
  autoUpdater.on('update-available', (info) => {
    setStatus({
      state: 'available',
      availableVersion: info.version,
      percent: null,
      message: mainT()('system.updates.available', { version: info.version })
    })
  })
  autoUpdater.on('update-not-available', () => {
    setStatus({
      state: 'not-available',
      availableVersion: null,
      percent: null,
      message: mainT()('system.updates.upToDate')
    })
  })
  autoUpdater.on('download-progress', (progress) => {
    setStatus({
      state: 'downloading',
      percent: Math.round(progress.percent),
      message: mainT()('system.updates.downloading', { percent: Math.round(progress.percent) })
    })
  })
  autoUpdater.on('update-downloaded', (info) => {
    setStatus({
      state: 'downloaded',
      availableVersion: info.version,
      percent: 100,
      message: mainT()('system.updates.ready')
    })
  })
  autoUpdater.on('error', (error) => {
    setStatus({
      state: 'error',
      message:
        error instanceof Error && error.message
          ? error.message
          : mainT()('system.updates.checkFailed')
    })
  })
}

export async function checkForUpdates(): Promise<UpdateStatus> {
  if (!app.isPackaged) {
    return setStatus({
      state: 'disabled',
      message: mainT()('system.updates.installedOnly')
    })
  }

  autoUpdater.autoDownload = getSettings().autoDownloadUpdates
  setStatus({ state: 'checking', message: null, availableVersion: null, percent: null })
  try {
    await autoUpdater.checkForUpdates()
  } catch (error) {
    setStatus({
      state: 'error',
      message:
        error instanceof Error && error.message
          ? error.message
          : mainT()('system.updates.checkFailed')
    })
  }
  return getUpdateStatus()
}

export async function downloadUpdate(): Promise<UpdateStatus> {
  if (status.state !== 'available' && status.state !== 'downloading') {
    return getUpdateStatus()
  }
  setStatus({ state: 'downloading', percent: 0, message: mainT()('system.updates.starting') })
  try {
    await autoUpdater.downloadUpdate()
  } catch (error) {
    setStatus({
      state: 'error',
      message:
        error instanceof Error && error.message
          ? error.message
          : mainT()('system.updates.downloadFailed')
    })
  }
  return getUpdateStatus()
}

export function installUpdate(): { started: boolean } {
  if (status.state !== 'downloaded') return { started: false }
  setImmediate(() => autoUpdater.quitAndInstall(false, true))
  return { started: true }
}

export async function openLatestRelease(): Promise<{ opened: boolean }> {
  await shell.openExternal(RELEASE_PAGE)
  return { opened: true }
}

export function scheduleStartupUpdateCheck(): void {
  if (!app.isPackaged) return
  if (!getSettings().checkUpdatesOnStartup) return
  if (startupTimer) clearTimeout(startupTimer)
  startupTimer = setTimeout(() => {
    startupTimer = null
    void checkForUpdates()
  }, 10_000)
  startupTimer.unref?.()
}

export function stopUpdateChecks(): void {
  if (startupTimer) {
    clearTimeout(startupTimer)
    startupTimer = null
  }
}
