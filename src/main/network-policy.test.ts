import { describe, expect, it } from 'vitest'
import {
  applyNetworkPolicy,
  isAllowedUpdateRequest,
  NETWORK_URL_PATTERNS,
  UPDATER_PARTITION
} from './network-policy'

type Handler = (
  details: { url: string },
  callback: (response: { cancel: boolean }) => void
) => void

function fakeSession(): {
  session: Parameters<typeof applyNetworkPolicy>[0]['defaultSession']
  decide: (url: string) => boolean
  patterns: () => string[]
} {
  let handler: Handler | null = null
  let urls: string[] = []
  const session = {
    webRequest: {
      onBeforeRequest: (filter: { urls: string[] }, listener: Handler) => {
        urls = filter.urls
        handler = listener
      }
    }
  } as unknown as Parameters<typeof applyNetworkPolicy>[0]['defaultSession']
  return {
    session,
    patterns: () => urls,
    decide: (url) => {
      let cancel: boolean | null = null
      handler?.({ url }, (response) => {
        cancel = response.cancel
      })
      if (cancel === null) throw new Error('handler not installed')
      return cancel
    }
  }
}

describe('política de rede', () => {
  it('usa a mesma partition do electron-updater', () => {
    expect(UPDATER_PARTITION).toBe('electron-updater')
  })

  it('libera só https para os hosts do GitHub usados pelo updater', () => {
    expect(isAllowedUpdateRequest('https://api.github.com/repos/x/y/releases')).toBe(true)
    expect(isAllowedUpdateRequest('https://github.com/x/y/releases/download/v1/a.exe')).toBe(true)
    expect(isAllowedUpdateRequest('https://objects.githubusercontent.com/a')).toBe(true)
    expect(isAllowedUpdateRequest('https://release-assets.githubusercontent.com/a')).toBe(true)
    expect(isAllowedUpdateRequest('http://github.com/x')).toBe(false)
    expect(isAllowedUpdateRequest('https://example.com')).toBe(false)
    expect(isAllowedUpdateRequest('https://github.com.evil.com/x')).toBe(false)
    expect(isAllowedUpdateRequest('wss://github.com/socket')).toBe(false)
    expect(isAllowedUpdateRequest('não é url')).toBe(false)
  })

  it('bloqueia toda a rede da interface, inclusive o GitHub', () => {
    const defaultSession = fakeSession()
    const updaterSession = fakeSession()
    applyNetworkPolicy({
      defaultSession: defaultSession.session,
      updaterSession: updaterSession.session
    })

    expect(defaultSession.patterns()).toEqual(NETWORK_URL_PATTERNS)
    expect(defaultSession.decide('https://api.github.com/repos/x/y')).toBe(true)
    expect(defaultSession.decide('https://example.com')).toBe(true)
    expect(defaultSession.decide('wss://example.com/socket')).toBe(true)
  })

  it('aplica a allowlist só na sessão do updater', () => {
    const defaultSession = fakeSession()
    const updaterSession = fakeSession()
    applyNetworkPolicy({
      defaultSession: defaultSession.session,
      updaterSession: updaterSession.session
    })

    expect(updaterSession.patterns()).toEqual(NETWORK_URL_PATTERNS)
    expect(updaterSession.decide('https://api.github.com/repos/x/y')).toBe(false)
    expect(updaterSession.decide('https://release-assets.githubusercontent.com/a')).toBe(false)
    expect(updaterSession.decide('https://example.com')).toBe(true)
    expect(updaterSession.decide('http://github.com/x')).toBe(true)
  })
})
