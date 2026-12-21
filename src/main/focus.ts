import { BrowserWindow, powerMonitor } from 'electron'
import type { FocusStatus } from '@shared/focus'
import { EVENTS } from '@shared/ipc'
import { getSqlite } from './db/database'
import { checkpointFocus, readFocus, recoverFocus } from './db/focus'

let timer: NodeJS.Timeout | undefined

/** A separate event updates timers without reloading an editor. Even the
 * lookup is best effort here, as the associated operation already committed. */
export function broadcastFocus(confirmed?: FocusStatus): void {
  try {
    const status = confirmed ?? readFocus()
    for (const window of BrowserWindow.getAllWindows()) {
      try {
        if (!window.isDestroyed()) window.webContents.send(EVENTS.focusChanged, status)
      } catch {
        console.warn('[focus] could not notify a window')
      }
    }
  } catch {
    console.warn('[focus] could not read the measurement')
  }
}

function checkpoint(pause = false): void {
  try {
    const status = checkpointFocus(pause)
    if (status) broadcastFocus(status)
  } catch {
    console.warn('[focus] could not save the measurement')
    broadcastFocus()
  }
}

function suspendFocus(): void {
  checkpoint(true)
}

export function startFocusClock(): void {
  if (timer) return
  recoverFocus(getSqlite())
  powerMonitor.on('suspend', suspendFocus)
  timer = setInterval(checkpoint, 15_000)
}

export function stopFocusClock(): void {
  if (!timer) return
  clearInterval(timer)
  timer = undefined
  powerMonitor.removeListener('suspend', suspendFocus)
  suspendFocus()
}
