import { useLayoutEffect, useRef, useState } from 'react'
import type { Task } from '@shared/types'
import { useAppStore } from '../store/appStore'
import { useInlineDraft } from './drafts'
import { isTypingTarget } from './useKeyboardShortcuts'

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
function useDetailText(task: Task | undefined, refocus: (field: Field) => void) {
  const update = useAppStore(state => state.updateTask)
  const [saving, setSaving] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const current = useRef<Draft | null>(null)
  const pending = useRef<Promise<boolean> | null>(null)
  const inputRevision = useRef(0)
  const write = (next: Draft | null): void => {
    current.current = next
    setDraft(next)
  }
  const change = (patch: TextValues): void => {
    if (!task) return
    inputRevision.current++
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
    if (sent.values.content !== undefined && !sent.values.content.trim()) {
      refocus('content')
      return false
    }
    const expected: TextValues = {}
    const patch: TextValues = {}
    for (const key of fields) {
      const value = key === 'content' ? sent.values.content?.trim() : sent.values.description
      if (value === undefined || value === sent.base[key]) continue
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

  const save = async (stillCurrent?: () => boolean): Promise<boolean> => {
    while (pending.current) {
      if (!await pending.current) return false
      // A blur waiting for an earlier write must not submit the next
      // draft if the user has already returned to the editor.
      if (stillCurrent && !stillCurrent()) return false
    }
    const sent = current.current
    if (!sent || sent.id !== task?.id) return true
    setSaving(true)
    pending.current = persist(sent)
    try {
      return await pending.current
    } finally {
      pending.current = null
      setSaving(false)
    }
  }

  const editing = Boolean(task && draft?.id === task.id)
  useInlineDraft(Boolean(draft), proceed => {
    // A new edit cancels the earlier request to leave. Changes made
    // before that request still belong to it, even during a pending save.
    const version = inputRevision.current
    const unchanged = () => version === inputRevision.current
    void save(unchanged).then(ok => {
      if (ok && unchanged() && !current.current) proceed()
    })
  })
  // The task can be removed in another window while the user is typing.
  // Keep a readable copy until the user explicitly discards it.
  const detached = !task && draft ? { ...draft.original, ...draft.values } : null
  return {
    recovery: detached ? [detached.content, detached.description].filter(Boolean).join('\n\n') : null,
    content: (editing ? draft?.values.content : undefined) ?? task?.content ?? '',
    description: (editing ? draft?.values.description : undefined) ?? task?.description ?? '',
    change, save, saving, discard: () => write(null)
  }
}

/** Title, description and actions are one edit, including the field's
 * formatting popovers. Only leaving the whole group commits on blur. */
export function useDetailEditor(task: Task | undefined) {
  const [editing, setEditing] = useState(false)
  const [focus, setFocus] = useState<Field | null>(null)
  const actions = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLDivElement>(null)
  const note = useRef<HTMLDivElement>(null)
  const returning = useRef(false)
  const revision = useRef(0)
  const pressed = useRef(false)
  const afterClick = useRef<(() => void) | null>(null)
  const edit = (field: Field): void => {
    setEditing(true)
    setFocus(field)
  }
  const text = useDetailText(task, field => {
    // Validation or a failed write may finish while the user is already
    // typing in another field, including a new comment.
    if (!isTypingTarget(document.activeElement)) edit(field)
  })

  useLayoutEffect(() => {
    revision.current++
    setEditing(false)
    setFocus(null)
  }, [task?.id])
  useLayoutEffect(() => {
    if (!focus) return
    const ref = focus === 'content' ? title : note
    ref.current?.focus()
    setFocus(null)
  }, [focus])

  // Keep the button under the pointer until its click lands. Collapsing
  // the action bar on mousedown can move a subtask out of the way.
  useLayoutEffect(() => {
    if (!editing) return
    let timer: number | undefined
    const down = (): void => { pressed.current = true }
    const release = (): void => {
      pressed.current = false
      timer = window.setTimeout(() => {
        afterClick.current?.()
        afterClick.current = null
      }, 0)
    }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointerup', release, true)
    window.addEventListener('pointercancel', release, true)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointerup', release, true)
      window.removeEventListener('pointercancel', release, true)
      window.clearTimeout(timer)
      pressed.current = false
      afterClick.current = null
    }
  }, [editing])

  const begin = (): void => {
    if (returning.current) return
    revision.current++
    setEditing(true)
  }
  const finish = (restore: boolean): void => {
    revision.current++
    setEditing(false)
    if (restore) {
      returning.current = true
      title.current?.focus()
      returning.current = false
    }
  }
  const commit = (restore: boolean): void => {
    const token = ++revision.current
    void text.save(() => token === revision.current).then(ok => {
      if (!ok || token !== revision.current) return
      const hide = (): void => {
        if (token === revision.current) finish(restore)
      }
      if (!restore && pressed.current) afterClick.current = hide
      else hide()
    })
  }
  const inside = (target: EventTarget | null): boolean =>
    target instanceof Node && [title, note, actions].some(ref => ref.current?.contains(target))
  const leave = (target: EventTarget | null): void => {
    if (!editing || inside(target)) return
    if (target) {
      commit(false)
      return
    }
    // An explicit blur before focus (including moving the selection to
    // the next editable field) can omit relatedTarget. Resolve it once.
    const token = revision.current
    queueMicrotask(() => {
      if (token === revision.current && !inside(document.activeElement)) commit(false)
    })
  }
  const cancel = (): void => {
    if (text.saving) return
    text.discard()
    finish(true)
  }
  const escape = (): boolean => {
    if (!editing || !inside(document.activeElement)) return false
    cancel()
    return true
  }
  const change = (patch: TextValues): void => {
    begin()
    text.change(patch)
  }
  return { ...text, change, actions, title, note, editing, begin, edit, leave, cancel, escape, submit: () => !text.saving && commit(true) }
}
