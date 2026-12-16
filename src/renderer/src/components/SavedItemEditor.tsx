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
  language: string
  fallback?: HTMLElement | null
}

const Editor = createContext<Edit | null>(null)

export function useSavedItemEditor(): Edit {
  const edit = useContext(Editor)
  if (!edit) throw new Error('Missing SavedItemEditor')
  return edit
}

// Keep the base, draft and any outstanding write with the editor.
// An absent filter is an edit conflict, never an invitation to create one.
export function SavedItemEditor({ children }: { children: ReactNode }): React.JSX.Element {
  const [request, setRequest] = useState<Request | null>(null)
  const open = useCallback<Edit>((target, fallback) => {
    const trigger = document.activeElement
    const language = document.documentElement.lang
    setRequest((current) => current ?? { target, trigger, fallback, language })
  }, [])
  const close = (): void => setRequest(null)

  useEffect(() => {
    if (!request) return
    return () => {
      // E125 returns to the translated view or compact sidebar on a
      // language change, even when the original trigger survived.
      const translated = request.language !== document.documentElement.lang
      if (!translated && request.trigger?.isConnected && !request.trigger.closest('[hidden], [inert]')) return
      window.setTimeout(() => {
        if (document.activeElement !== document.body && document.activeElement !== request.trigger) return
        const main = document.querySelector<HTMLElement>('main[data-region="view"]')
        if (main?.inert) {
          document.querySelector<HTMLButtonElement>('aside[data-region="sidebar"] button[aria-keyshortcuts="M"]')?.focus()
        } else {
          const fallback = !translated && request.fallback?.isConnected ? request.fallback : main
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
