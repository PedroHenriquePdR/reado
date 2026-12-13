import { createContext, useContext, useLayoutEffect, useRef } from 'react'

type Guard = (proceed: () => void) => void

// Leaving the detail panel must not discard a composer in the list underneath it.
export const PanelDrafts = createContext(false)
const drafts = new Map<Guard, boolean>()

export function useInlineDraft(active: boolean, guard: Guard): void {
  const inPanel = useContext(PanelDrafts)
  const latest = useRef(guard)
  useLayoutEffect(() => { latest.current = guard })
  useLayoutEffect(() => {
    if (!active) return
    const check: Guard = (proceed) => latest.current(proceed)
    drafts.set(check, inPanel)
    return () => { drafts.delete(check) }
  }, [active, inPanel])
}

export function hasInlineDrafts(): boolean {
  return drafts.size > 0
}

// A view can have multiple editors in different sections. Ask one at a
// time, starting at the top. A canceled confirmation stops the navigation.
export function leaveDrafts(proceed: () => void, scope: 'view' | 'panel' = 'view'): void {
  const pending = Array.from(drafts.keys())
  const next = (): void => {
    const check = pending.pop()
    if (!check) proceed()
    else if (drafts.has(check) && (scope === 'view' || drafts.get(check))) check(next)
    else next()
  }
  next()
}
