import { useLayoutEffect, useRef, useState } from 'react'
import type { Comment } from '@shared/types'
import { useAppStore } from '../store/appStore'

/** A read that started before a successful edit cannot replace that edit.
 * Read again to keep older items as well as the most recent mutation. */
export function useComments(scope: 'task' | 'project', id: string | null | undefined, revision: number | null) {
  const notify = useAppStore(state => state.notify)
  const [comments, setComments] = useState<Comment[]>([])
  const [loading, setLoading] = useState(true)
  const version = useRef(0)

  useLayoutEffect(() => {
    setComments([])
    setLoading(true)
  }, [scope, id])

  useLayoutEffect(() => {
    if (id === undefined) return
    let cancelled = false
    const read = async (target: string | null): Promise<void> => {
      const started = version.current
      const result = scope === 'task' && target !== null
        ? await window.rea.comments.list(target)
        : await window.rea.comments.listForProject(target)
      if (cancelled) return
      if (started !== version.current) return read(target)
      setLoading(false)
      if (result.ok) setComments(result.data)
      else notify(result.error)
    }
    void read(id)
    return () => { cancelled = true }
  }, [scope, id, revision, notify])

  const change = (apply: (current: Comment[]) => Comment[]): void => {
    version.current++
    setComments(apply)
  }

  return { comments, loading, change }
}
