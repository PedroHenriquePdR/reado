import { useLayoutEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react'
import type { PickedFile } from '@shared/api'
import { LIMITS } from '@shared/limits'
import { useAppStore } from '../store/appStore'
import { useSubmission } from './useSubmission'
import { useT } from './useT'

/** Each paste/drop is a batch. A native picker is a batch without files. */
type Batch = File[] | undefined
type Prepared = { file: PickedFile; pasted: boolean }

export function useCommentFiles(
  taskId: string | undefined,
  input: RefObject<HTMLElement | null>,
  posting: () => boolean,
  pending: PickedFile[],
  setPending: Dispatch<SetStateAction<PickedFile[]>>
) {
  const t = useT()
  const notify = useAppStore(state => state.notify)
  const picking = useSubmission(taskId, input)
  const queue = useRef<Batch[] | null>(null)
  useLayoutEffect(() => () => { queue.current = null }, [taskId])

  const cancel = (): void => {
    queue.current = null
    picking.cancel()
  }

  const limit = (): void => notify(t('quickAdd.attachmentLimit', { count: LIMITS.attachments }))
  const stage = (files?: File[]): void => {
    if (posting()) return
    if (queue.current) {
      if (files && queue.current.length < LIMITS.attachments) queue.current.push(files)
      else if (files) limit()
      return
    }
    const batches = [files]
    queue.current = batches
    const current = (): boolean => queue.current === batches
    void picking.run(async () => {
      const prepared: Prepared[] = []
      const prepare = async (batch: Batch): Promise<void> => {
        const api = window.rea.attachments
        const disk = batch ? await api.stageFiles(batch) : await api.pickFiles()
        if (!current()) return
        if (!disk.ok) notify(disk.error)
        if (disk.ok && disk.data.length) {
          for (const file of disk.data) prepared.push({ file, pasted: false })
          return
        }
        // Clipboard images have bytes but no path. One unreadable image
        // must not throw away the others or the batches queued behind it.
        for (const file of batch ?? []) {
          if (!current()) return
          if (!file.type.startsWith('image/')) continue
          if (prepared.length >= LIMITS.attachments) {
            limit()
            return
          }
          try {
            const image = await api.stageImage(file)
            if (!current()) return
            if (image.ok && image.data) prepared.push({ file: image.data, pasted: true })
            else if (!image.ok) notify(image.error)
          } catch {
            if (current()) notify(t('errors.generic'))
          }
        }
      }
      try {
        while (batches.length && current()) {
          try {
            await prepare(batches.shift())
          } catch {
            if (current()) notify(t('errors.generic'))
          }
        }
        if (current() && prepared.length + pending.length > LIMITS.attachments) limit()
        return prepared
      } finally {
        if (current()) queue.current = null
      }
    }, prepared => {
      setPending(previous => {
        const next = [...previous]
        for (const { file, pasted } of prepared) {
          if (next.length >= LIMITS.attachments) break
          // The picker issues new tokens for the same file. Pasted images
          // can have equal generated names and sizes but different content.
          if (pasted || !next.some(item => item.name === file.name && item.size === file.size)) next.push(file)
        }
        return next
      })
    })
  }
  return { busy: picking.busy, locked: picking.locked, cancel, stage }
}
