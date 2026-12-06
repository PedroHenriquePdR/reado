import type { ActiveView } from '@shared/types'

/** Back and forward between views (plan E51d), kept in memory. */
export interface ViewHistory {
  back: ActiveView[]
  forward: ActiveView[]
}

export const EMPTY_VIEW_HISTORY: ViewHistory = { back: [], forward: [] }
const LIMIT = 50

const same = (a: ActiveView, b: ActiveView): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Going from `current` to `next`: current goes back, forward is cleared. */
export function viewHistoryPush(history: ViewHistory, current: ActiveView, next: ActiveView): ViewHistory {
  if (same(current, next)) return history
  return { back: [...history.back, current].slice(-LIMIT), forward: [] }
}

export function viewHistoryBack(history: ViewHistory, current: ActiveView): { view: ActiveView; history: ViewHistory } | null {
  const view = history.back.at(-1)
  if (!view) return null
  return { view, history: { back: history.back.slice(0, -1), forward: [current, ...history.forward].slice(0, LIMIT) } }
}

export function viewHistoryForward(history: ViewHistory, current: ActiveView): { view: ActiveView; history: ViewHistory } | null {
  const view = history.forward[0]
  if (!view) return null
  return { view, history: { back: [...history.back, current].slice(-LIMIT), forward: history.forward.slice(1) } }
}
