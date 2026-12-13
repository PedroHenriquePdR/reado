import { useRef, useState } from 'react'
import type { Task } from '@shared/types'
import { useAppStore } from '../store/appStore'
import { useInlineDraft } from './drafts'

const fields = ['content', 'description'] as const
type Field = typeof fields[number]
type TextValues = Partial<Pick<Task, Field>>
interface Draft {
  id: string
  original: Pick<Task, Field>
  base: TextValues
  values: TextValues
}

/** Save on blur, including the blur caused by closing the panel. Keep
 * the original value of each dirty field until the database accepts it. */
export function useDetailText(task: Task | undefined, refocus: (field: Field) => void) {
  const update = useAppStore(state => state.updateTask)
  const [draft, setDraft] = useState<Draft | null>(null)
  const current = useRef<Draft | null>(null)
  const pending = useRef<Promise<boolean> | null>(null)
  const write = (next: Draft | null): void => {
    current.current = next
    setDraft(next)
  }
  const change = (patch: TextValues): void => {
    if (!task) return
    const previous = current.current?.id === task.id ? current.current : null
    const base = { ...previous?.base }
    const values = { ...previous?.values }
    for (const key of fields) {
      if (patch[key] === undefined) continue
      base[key] ??= task[key]
      values[key] = patch[key]
    }
    write({ id: task.id, original: task, base, values })
  }

  const persist = async (sent: Draft): Promise<boolean> => {
    const expected: TextValues = {}
    const patch: TextValues = {}
    for (const key of fields) {
      const value = key === 'content' ? sent.values.content?.trim() : sent.values.description
      if (value === undefined || (key === 'content' && !value) || value === sent.base[key]) continue
      patch[key] = value
      expected[key] = sent.base[key]
    }
    if (!Object.keys(patch).length) {
      write(null)
      return true
    }
    const result = await update({ id: sent.id, ...patch, expected })
    const latest = current.current
    if (!latest || latest.id !== sent.id) return true
    if (!result) {
      refocus(patch.content !== undefined ? 'content' : 'description')
      return false
    }
    // Keystrokes received while IPC was pending belong to the next edit.
    const base = { ...latest.base }
    const values = { ...latest.values }
    for (const key of fields) {
      if (sent.values[key] === undefined) continue
      if (values[key] === sent.values[key]) {
        delete values[key]
        delete base[key]
      } else if (patch[key] !== undefined) base[key] = result[key]
    }
    write(Object.keys(values).length ? { id: sent.id, original: result, values, base } : null)
    return true
  }

  const save = async (): Promise<boolean> => {
    while (pending.current) {
      if (!await pending.current) return false
    }
    const sent = current.current
    if (!sent || sent.id !== task?.id) return true
    pending.current = persist(sent)
    try {
      return await pending.current
    } finally {
      pending.current = null
    }
  }

  const editing = Boolean(task && draft?.id === task.id)
  useInlineDraft(Boolean(draft), proceed => {
    void save().then(ok => {
      if (ok && !current.current) proceed()
    })
  })
  // The task can be removed in another window while the user is typing.
  // Keep a readable copy until the user explicitly discards it.
  const detached = !task && draft ? { ...draft.original, ...draft.values } : null
  return {
    recovery: detached ? [detached.content, detached.description].filter(Boolean).join('\n\n') : null,
    content: (editing ? draft?.values.content : undefined) ?? task?.content ?? '',
    description: (editing ? draft?.values.description : undefined) ?? task?.description ?? '',
    change, save, discard: () => write(null)
  }
}
