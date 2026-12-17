import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { ApiResult } from '@shared/api'
import { useAppStore } from '../store/appStore'
import { useT } from './useT'

/**
 * A second Enter can arrive before React commits the disabled state.
 * The request owns a single editor and a single visit to its destination.
 */
export function useSubmission(owner: string | null | undefined, field: RefObject<HTMLElement | null>) {
  const t = useT()
  const notify = useAppStore(state => state.notify)
  const active = useRef<symbol | null>(null)
  const restoreFocus = useRef(false)
  const [busy, setBusy] = useState(false)

  useLayoutEffect(() => {
    setBusy(false)
    return () => {
      active.current = null
      restoreFocus.current = false
    }
  }, [owner])

  useLayoutEffect(() => {
    if (busy || !restoreFocus.current) return
    restoreFocus.current = false
    if (document.activeElement === document.body) field.current?.focus()
  }, [busy, field])

  const run = async <T,>(request: () => Promise<T | null>, commit: (result: T) => void): Promise<void> => {
    if (active.current) return
    const ticket = Symbol()
    active.current = ticket
    setBusy(true)
    try {
      const result = await request()
      if (active.current !== ticket) return
      if (result !== null) commit(result)
    } catch {
      if (active.current === ticket) notify(t('errors.generic'))
    } finally {
      if (active.current === ticket) {
        active.current = null
        restoreFocus.current = true
        setBusy(false)
      }
    }
  }

  const invoke = <T,>(request: () => Promise<ApiResult<T>>, commit: (data: T) => void): Promise<void> =>
    run(request, result => {
      if (result.ok) commit(result.data)
      else notify(result.code ? t.dynamic(`errors.${result.code}`, undefined, result.error) : result.error)
    })

  const cancel = (): void => {
    active.current = null
    restoreFocus.current = false
    setBusy(false)
  }

  return { busy, cancel, locked: () => active.current !== null, run, invoke }
}
