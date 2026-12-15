import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { CreateFilterInput } from '@shared/api'
import type { Filter, Label } from '@shared/types'
import { EditLabelDialog } from './EditLabelDialog'
import { FilterDialog } from './FilterDialog'

type Target = Label | Filter | 'new-filter' | Required<Pick<CreateFilterInput, 'placement'>>
type Edit = (target: Target, fallback?: HTMLElement | null) => void
interface Request {
  target: Target
  trigger: Element | null
  fallback?: HTMLElement | null
}

const Editor = createContext<Edit | null>(null)

export function useSavedItemEditor(): Edit {
  const edit = useContext(Editor)
  if (!edit) throw new Error('Missing SavedItemEditor')
  return edit
}

// Keep the base, draft and any outstanding write above the language key.
// An absent filter is an edit conflict, never an invitation to create one.
export function SavedItemEditor({ children }: { children: ReactNode }): React.JSX.Element {
  const [request, setRequest] = useState<Request | null>(null)
  const open = useCallback<Edit>((target, fallback) => {
    const trigger = document.activeElement
    setRequest((current) => current ?? { target, trigger, fallback })
  }, [])
  const close = (): void => setRequest(null)

  useEffect(() => {
    if (!request) return
    return () => {
      // Dialog already restores a surviving trigger. If it disappeared,
      // focus the corresponding group or the new view after a language change.
      if (request.trigger?.isConnected && !request.trigger.closest('[hidden], [inert]')) return
      window.setTimeout(() => {
        if (document.activeElement !== document.body) return
        const main = document.querySelector<HTMLElement>('main[data-region="view"]')
        if (main?.inert) {
          document.querySelector<HTMLButtonElement>('aside[data-region="sidebar"] button[aria-keyshortcuts="M"]')?.focus()
        } else {
          const fallback = request.fallback?.isConnected ? request.fallback : main
          fallback?.focus()
        }
      }, 0)
    }
  }, [request])

  const item = request?.target
  return (
    <Editor.Provider value={open}>
      {children}
      {item === 'new-filter' || (item && 'placement' in item) ? (
        <FilterDialog placement={item === 'new-filter' ? undefined : item.placement} onCancel={close} />
      ) : item && 'query' in item ? (
        <FilterDialog filter={item} onCancel={close} />
      ) : item ? (
        <EditLabelDialog label={item} onCancel={close} />
      ) : null}
    </Editor.Provider>
  )
}
