import { useLayoutEffect, useRef, useState } from 'react'
import type { ApiResult } from '@shared/api'
import { useAppStore } from '../store/appStore'
import { useT } from './useT'

interface ReportPage<T, Cursor> {
  items: T[]
  nextBefore: Cursor | null
}

type Source<T, Cursor> = (before: Cursor | null) => Promise<ApiResult<ReportPage<T, Cursor>>>

/** One owner per filter and revision. A late page must never append to a
 * different result set, including after returning to the same filter. */
export function useReportPage<T, Cursor>(source: Source<T, Cursor>) {
  const t = useT()
  const revision = useAppStore(state => state.history.undoSeq)
  const snapshot = useAppStore(state => state.tasks)
  const [page, setPage] = useState<ReportPage<T, Cursor>>({ items: [], nextBefore: null })
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const owner = useRef({ busy: false })
  const fallback = t('completedView.failed')

  async function read(previous?: ReportPage<T, Cursor>) {
    const token = owner.current
    if (token.busy) return
    token.busy = true
    setLoading(true)
    setError(null)
    try {
      const result = await source(previous?.nextBefore ?? null)
      if (owner.current !== token) return
      if (!result.ok && previous && result.code === 'report.staleCursor') {
        // A legacy anchor was removed or replaced. Restart from page one.
        setAttempt(count => count + 1)
        return
      }
      if (!result.ok) setError(result.error || fallback)
      else {
        const { items, nextBefore } = result.data
        setPage({ items: previous ? [...previous.items, ...items] : items, nextBefore })
      }
    } catch {
      if (owner.current === token) setError(fallback)
    } finally {
      token.busy = false
      if (owner.current === token) setLoading(false)
    }
  }

  useLayoutEffect(() => {
    setPage({ items: [], nextBefore: null })
    void read()
    return () => { owner.current = { busy: false } }
  }, [source, revision, snapshot, attempt, fallback])

  const more = () => {
    if (page.nextBefore !== null) void read(page)
    else if (error) setAttempt(count => count + 1)
  }
  return {
    ...page, error, loading, more,
    /** Capture before collecting the remaining pages for a file export. */
    guard: () => {
      const token = owner.current
      return () => token === owner.current
    }
  }
}
