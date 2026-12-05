import type { Session } from 'electron'

/**
 * Network policy of the packaged app.
 *
 * The renderer (default session) never reaches the network. The only
 * exception is the opt-in updater: electron-updater issues its requests
 * through its own session partition, so the GitHub allowlist lives there and
 * nowhere else. Installing the allowlist on the default session would open
 * GitHub to the renderer without restricting the updater at all.
 */

/** Partition used by electron-updater (`NET_SESSION_NAME`). */
export const UPDATER_PARTITION = 'electron-updater'

/** Options electron-updater passes when it creates its partition. */
export const UPDATER_PARTITION_OPTIONS = { cache: false } as const

export const UPDATE_HOSTS: ReadonlySet<string> = new Set([
  'api.github.com',
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com'
])

export const NETWORK_URL_PATTERNS = ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*']

export function isAllowedUpdateRequest(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && UPDATE_HOSTS.has(url.hostname)
  } catch {
    return false
  }
}

type PolicySession = Pick<Session, 'webRequest'>

export function applyNetworkPolicy(sessions: {
  defaultSession: PolicySession
  updaterSession: PolicySession
}): void {
  sessions.defaultSession.webRequest.onBeforeRequest(
    { urls: NETWORK_URL_PATTERNS },
    (_details, callback) => callback({ cancel: true })
  )
  sessions.updaterSession.webRequest.onBeforeRequest(
    { urls: NETWORK_URL_PATTERNS },
    (details, callback) => callback({ cancel: !isAllowedUpdateRequest(details.url) })
  )
}
