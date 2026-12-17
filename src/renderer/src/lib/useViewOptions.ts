import { useCallback, useLayoutEffect, useMemo, useState } from 'react'
import type { ActiveView } from '@shared/types'
import {
  DEFAULT_VIEW_OPTIONS,
  isDefaultViewOptions,
  normalizeViewOptions,
  viewOptionsKey,
  type ListViewType,
  type ViewLayout,
  type ViewOptions
} from '@shared/view-options'
import { useAppStore } from '../store/appStore'
import { useListDrafts } from './drafts'

interface Display {
  options: ViewOptions
  layout: ViewLayout
}

export type ChangeView = (
  edit: (current: ViewOptions) => ViewOptions,
  layout?: ViewLayout,
  action?: 'reset' | 'undo'
) => Promise<Display | null>

// One queue per renderer, including visits that unmount MainView.
let tail = Promise.resolve()
interface Gesture {
  action?: 'reset' | 'undo'
  after?: { viewOptions: ViewOptions; projectStyle?: ViewLayout }
}
const pending = new Map<string, Gesture>()
export const hasPendingViewEdit = () => pending.has(viewOptionsKey(useAppStore.getState().activeView) ?? '')

export function useViewOptions(active: ActiveView) {
  const key = viewOptionsKey(active)
  const listType = key ? active.type as ListViewType : null
  const saved = useAppStore(state => key ? state.settings.viewOptions[key] : undefined)
  const projectStyle = useAppStore(state =>
    active.type === 'project' ? state.projects.find(item => item.id === active.id)?.viewStyle : undefined)
  const live = useMemo(() => {
    const viewOptions = normalizeViewOptions(saved, listType ?? undefined)
    return { key, projectStyle, viewOptions, layout: viewOptions.layout ?? projectStyle ?? 'list' }
  }, [key, listType, saved, projectStyle])

  // A late reply, also from another window, must not unmount an editor
  // that opened in the meantime. Show the new layout when it closes.
  const editing = useListDrafts()
  const [visible, setVisible] = useState(live)
  const keep = editing && visible.key === key
  useLayoutEffect(() => {
    if (!keep && visible !== live) setVisible(live)
  }, [keep, live, visible])

  const shown = keep ? visible : live
  const changeViewOptions = useCallback<ChangeView>((edit, layout, action) => {
    if (!key || !listType) return Promise.resolve(null)
    const previous = pending.get(key)
    if (action === 'reset' && previous?.action === 'reset') return Promise.resolve(null)
    const gesture: Gesture = { action }
    const save = async (): Promise<Display | null> => {
      const { projects, updateSettings } = useAppStore.getState()
      const project = listType === 'project' ? projects.find(item => 'project:' + item.id === key) : undefined
      if (listType === 'project' && !project) return null
      // The first gesture uses what the user saw, even after a discard
      // prompt. Repeat gestures start at the last confirmed local edit.
      // Undo is valid only against the defaults produced by that reset.
      const base = previous?.after ?? shown
      const current = action === 'undo' ? DEFAULT_VIEW_OPTIONS : base.viewOptions
      const from = action === 'undo' ? 'list' : base.projectStyle ?? 'list'
      const before = { options: current, layout: current.layout ?? from }
      if (action === 'reset' && before.layout === 'list' && isDefaultViewOptions(current)) {
        gesture.after = base
        return null
      }
      const next = edit(current)
      // A project stores its mode in view_style, including when removing
      // a legacy override. A reset commits both or neither.
      const options = layout ? { ...next, layout: project || layout === 'list' ? undefined : layout } : next
      const ok = await updateSettings({ viewOptions: { [key]: options } }, {
        key, before: current, replace: action !== undefined,
        project: project && layout ? { from, to: layout } : undefined
      })
      // Never treat an intervening change from another window as the user's
      // intent for an already queued gesture.
      gesture.after = ok ? {
        viewOptions: normalizeViewOptions(options, listType),
        projectStyle: project ? layout ?? from : undefined
      } : base
      return ok ? before : null
    }
    const result = tail.then(save).finally(() => {
      if (pending.get(key) === gesture) pending.delete(key)
    })
    pending.set(key, gesture)
    tail = result.then(() => undefined, () => undefined)
    return result
  }, [key, listType, shown])

  return { listType, viewOptions: shown.viewOptions, layout: shown.layout, changeViewOptions }
}
