import { createContext, useContext, useLayoutEffect, useRef, useSyncExternalStore } from 'react'

type Guard = (proceed: () => void) => void

// Leaving the detail panel must not discard a composer in the list underneath it.
export const PanelDrafts = createContext(false)
const drafts = new Map<Guard, boolean>()
const listeners = new Set<() => void>()

function subscribe(change: () => void) {
  listeners.add(change)
  return () => { listeners.delete(change) }
}

const hasListDrafts = (): boolean => [...drafts.values()].some(inPanel => !inPanel)

export function useListDrafts(): boolean {
  return useSyncExternalStore(subscribe, hasListDrafts)
}

export function useInlineDraft(active: boolean, guard: Guard): void {
  const inPanel = useContext(PanelDrafts)
  const latest = useRef(guard)
  useLayoutEffect(() => { latest.current = guard })
  useLayoutEffect(() => {
    if (!active) return
    const check: Guard = (proceed) => latest.current(proceed)
    drafts.set(check, inPanel)
    if (!inPanel) listeners.forEach(change => change())
    return () => {
      drafts.delete(check)
      if (!inPanel) listeners.forEach(change => change())
    }
  }, [active, inPanel])
}

export function hasInlineDrafts(): boolean {
  return drafts.size > 0
}

// A view can have multiple editors in different sections. Ask one at a
// time, starting at the top. A canceled confirmation stops the navigation.
export function leaveDrafts(proceed: () => void, scope: 'view' | 'panel' = 'view'): void {
  const visited = new Set<Guard>()
  const next = (): void => {
    // A pending save can outlive the start of a second draft. Re-read
    // mounted guards before leaving, including those added during IPC.
    const entry = Array.from(drafts).reverse().find(([guard, panel]) =>
      !visited.has(guard) && (scope === 'view' || panel))
    if (!entry) {
      proceed()
      return
    }
    const [check] = entry
    visited.add(check)
    check(next)
  }
  next()
}
