import { useSyncExternalStore } from 'react'

export const periods = ['threeDays', 'week', 'month'] as const
export type Period = (typeof periods)[number]

/** Local choices shared by the toolbar and the view menu. Keep the keys used
 * since E23 and read again on mount, including in a second window. */
const MODE = 'reado.calendarMode'
const FUTURE = 'reado.calendarFuture'
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

const save = (key: string, value: string): void => {
  globalThis.localStorage?.setItem(key, value)
  listeners.forEach(fn => fn())
}
const readPeriod = (): Period => {
  const value = globalThis.localStorage?.getItem(MODE)
  return value === 'month' || value === 'threeDays' ? value : 'week'
}
const readFuture = () => globalThis.localStorage?.getItem(FUTURE) === '1'

export function useCalendarDisplay() {
  const period = useSyncExternalStore(subscribe, readPeriod)
  const showFuture = useSyncExternalStore(subscribe, readFuture)
  return {
    period, showFuture,
    setPeriod: (value: Period) => save(MODE, value),
    setShowFuture: (value: boolean) => save(FUTURE, value ? '1' : '0')
  }
}
