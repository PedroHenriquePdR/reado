import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Task } from '@shared/types'
import { leaveDrafts } from '../lib/drafts'
import { taskTarget } from '../lib/taskKeys'
import { useAppStore } from '../store/appStore'
import { InlineTaskEditor } from './InlineTaskEditor'

interface ListEdit {
  id?: string
  edit: (id: string) => void
  setSlot: (element: HTMLDivElement | null) => void
}

const ListEditContext = createContext<ListEdit | null>(null)

/** Hold the draft above the paged list. Another window can hide its row. */
export function ListEdits({ children }: { children: ReactNode }): React.JSX.Element {
  const [base, setBase] = useState<Task | null>(null)
  const [slot, setSlot] = useState<HTMLDivElement | null>(null)
  const edit = useCallback((id: string) => {
    leaveDrafts(() => {
      const state = useAppStore.getState()
      const task = state.tasks.find(item => item.id === id)
      const row = taskTarget(id, document.querySelector('[data-region="view"]') ?? document)
      if (!task) return
      if (!row?.closest('[data-flat]')) {
        state.openTask(id, { focus: 'title' })
        return
      }
      setBase(task)
    })
  }, [])
  const context = useMemo(() => ({ id: base?.id, edit, setSlot }), [base, edit])
  // Wait for React to commit the replacement row. A frame requested
  // inside the IPC promise may still find the old form in its place.
  const restore = useRef<string | null>(null)
  useLayoutEffect(() => {
    const id = restore.current
    restore.current = null
    if (!id || base || useAppStore.getState().selectedTaskId) return
    const view = document.querySelector<HTMLElement>('[data-region="view"]')
    if (!view) return
    const target = taskTarget(id, view) ?? view.querySelector<HTMLElement>('[data-row-focus]') ?? view
    target.focus()
  }, [base])

  const finish = (resume?: () => void): void => {
    restore.current = resume ? null : base?.id ?? null
    setBase(null)
    resume?.()
  }
  return (
    <ListEditContext.Provider value={context}>
      {children}
      {base ? <InlineTaskEditor key={base.id} base={base} slot={slot} onFinish={finish} /> : null}
    </ListEditContext.Provider>
  )
}

export function useListEdit(flat: boolean): ListEdit | null {
  const list = useContext(ListEditContext)
  return flat ? list : null
}
