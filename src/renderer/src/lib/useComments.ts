import { useLayoutEffect, useRef, useState } from 'react'
import type { Comment } from '@shared/types'
import { useAppStore } from '../store/appStore'
import { useT } from './useT'

/** Neither a stale read nor a delayed write response may replace the
 * latest list. Re-read the destination if another snapshot arrived. */
export function useComments(scope: 'task' | 'project', id: string | null | undefined, revision: number | null) {
  const notify = useAppStore(state => state.notify)
  const [comments, setComments] = useState<Comment[]>([])
  const [loading, setLoading] = useState(true)
  const latest = useRef(comments)
  const reading = useRef<{ stale: boolean } | null>(null)
  const replace = (items: Comment[]): void => {
    latest.current = items
    setComments(items)
  }
  const [refresh, setRefresh] = useState(0)
  const [failed, setFailed] = useState(false)
  const t = useT()
  const reload = (): void => setRefresh(value => value + 1)
  // Posting is informational and does not advance the undo pointer.
  useLayoutEffect(() => id === undefined ? undefined : window.rea.onTasksChanged(reload), [scope, id])

  useLayoutEffect(() => {
    replace([])
    setFailed(false)
    setLoading(true)
  }, [scope, id])

  useLayoutEffect(() => {
    if (id === undefined) return
    let cancelled = false
    const read = async (target: string | null): Promise<void> => {
      const request = { stale: false }
      reading.current = request
      const result = scope === 'task' && target !== null
        ? await window.rea.comments.list(target)
        : await window.rea.comments.listForProject(target)
      if (cancelled) return
      if (request.stale) return read(target)
      reading.current = null
      setLoading(false)
      setFailed(!result.ok)
      if (result.ok) replace(result.data)
      else notify(result.error)
    }
    void read(id).catch(() => {
      if (cancelled) return
      reading.current = null
      setLoading(false)
      setFailed(true)
      notify(t('errors.generic'))
    })
    return () => {
      cancelled = true
      reading.current = null
    }
  }, [scope, id, revision, refresh, notify, t])

  const change = (apply: (current: Comment[]) => Comment[]): void => {
    // A resumed post may have started on a previous visit to this task.
    // If there is already a read, wait for its reply before requesting
    // the current list. The change may otherwise reuse that stale reply.
    if (reading.current) reading.current.stale = true
    if (comments === latest.current) replace(apply(comments))
    else if (!reading.current) reload()
  }

  return { comments, loading, failed, reload, change }
}
