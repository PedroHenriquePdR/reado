import { useSyncExternalStore } from 'react'
import { localTimeZone } from '@shared/date'
import { resetDateFormatters } from './format'

/**
 * One clock for the whole renderer (plan E32.7): a single timer aligned to
 * the minute instead of one `setInterval` per component, refreshed when the
 * window comes back (after sleep, timers run late).
 */

export function msUntilNextMinute(now: Date): number {
  return 60_000 - (now.getSeconds() * 1000 + now.getMilliseconds())
}

const minuteOf = (date: Date): number => Math.floor(date.getTime() / 60_000)

export interface ClockDeps {
  now: () => Date
  zone?: () => string
  setTimer: (run: () => void, ms: number) => unknown
  clearTimer: (handle: unknown) => void
}

export interface Clock {
  get: () => Date
  subscribe: (listener: () => void) => () => void
  /** Called on focus/visibility: catches up when the minute changed meanwhile. */
  wake: () => void
}

export function createClock(deps: ClockDeps): Clock {
  let current = deps.now()
  let zone = deps.zone?.()
  const listeners = new Set<() => void>()
  let handle: unknown = null

  const refresh = (): void => {
    const next = deps.now()
    const nextZone = deps.zone?.()
    if (minuteOf(next) === minuteOf(current) && zone === nextZone) return
    if (zone !== nextZone) resetDateFormatters()
    zone = nextZone
    current = next
    for (const listener of listeners) listener()
  }
  const schedule = (): void => {
    // A little past the boundary, so the new minute has surely started.
    handle = deps.setTimer(() => {
      refresh()
      schedule()
    }, msUntilNextMinute(deps.now()) + 25)
  }

  return {
    get: () => current,
    subscribe: (listener) => {
      listeners.add(listener)
      if (listeners.size === 1) {
        refresh()
        schedule()
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0 && handle !== null) {
          deps.clearTimer(handle)
          handle = null
        }
      }
    },
    wake: refresh
  }
}

let shared: Clock | null = null

function sharedClock(): Clock {
  if (!shared) {
    const clock = createClock({
      now: () => new Date(),
      zone: localTimeZone,
      setTimer: (run, ms) => window.setTimeout(run, ms),
      clearTimer: (handle) => window.clearTimeout(handle as number)
    })
    window.addEventListener('focus', clock.wake)
    document.addEventListener('visibilitychange', clock.wake)
    shared = clock
  }
  return shared
}

/** Current time, updated once per minute for every component at once. */
export function useClock(): Date {
  const clock = sharedClock()
  return useSyncExternalStore(clock.subscribe, clock.get)
}
