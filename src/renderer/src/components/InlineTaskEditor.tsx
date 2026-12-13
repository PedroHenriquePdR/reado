import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Check, X } from 'lucide-react'
import type { ReminderEdits } from '@shared/api'
import { LIMITS, splitPastedTitle } from '@shared/limits'
import type { Task } from '@shared/types'
import { useInlineDraft } from '../lib/drafts'
import { layers, useLayer } from '../lib/layers'
import { taskEdit } from '../lib/taskEdit'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { ConfirmDialog } from './ConfirmDialog'
import { LimitCounter } from './LimitCounter'
import { TaskEditActions } from './TaskEditActions'
import { placeCaret, RichField } from './RichField'
import controls from './QuickAddDialog.module.css'
import styles from './InlineTaskEditor.module.css'

interface EditorProps {
  base: Task
  slot: HTMLDivElement | null
  onFinish: (resume?: () => void) => void
}

/** Edit a single saved task. Creation syntax and bulk paste do not apply. */
export function InlineTaskEditor({ base, slot, onFinish }: EditorProps): React.JSX.Element {
  const t = useT()
  const [draft, setDraft] = useState(base)
  const [labels, setLabels] = useState<string[]>([])
  const [reminders, setReminders] = useState<ReminderEdits>({ add: [], remove: [] })
  const [describing, setDescribing] = useState(Boolean(base.description))
  const [saving, setSaving] = useState(false)
  const [refocus, setRefocus] = useState(0)
  const [confirm, setConfirm] = useState<{ resume?: () => void } | null>(null)
  const title = useRef<HTMLDivElement>(null)
  const description = useRef<HTMLDivElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const focusDescription = useRef(false)
  const edit = taskEdit(base, draft, labels, reminders)
  const update = useAppStore(state => state.updateTask)
  const notify = useAppStore(state => state.notify)
  const pending = useRef(false)
  const change = (patch: Partial<Task>): void => setDraft(current => ({ ...current, ...patch }))
  const needsTime = !draft.dueDatetime && reminders.add.some(item => 'relativeMinutes' in item)
  const valid = !needsTime && Boolean(draft.content.trim()) && draft.content.length <= LIMITS.taskContent &&
    draft.description.length <= LIMITS.taskDescription

  const leave = (resume?: () => void): void => {
    if (pending.current) return
    if (edit) setConfirm({ resume })
    else onFinish(resume)
  }
  useInlineDraft(true, leave)
  useLayer(true, 'panel', () => leave())
  useLayoutEffect(() => {
    const field = title.current
    if (!field || layers.hasModal()) return
    field.focus()
    placeCaret(field, draft.content.length)
    form.current?.scrollIntoView({ block: 'nearest' })
  }, [slot, refocus])

  const describe = (): void => {
    if (describing) description.current?.focus()
    else {
      focusDescription.current = true
      setDescribing(true)
    }
  }
  useEffect(() => {
    if (describing && focusDescription.current) description.current?.focus()
    focusDescription.current = false
  }, [describing])

  const save = async (): Promise<void> => {
    if (!valid || pending.current) return
    if (!edit) {
      onFinish()
      return
    }
    pending.current = true
    setSaving(true)
    const saved = await update(edit)
    pending.current = false
    if (saved) onFinish()
    else {
      setSaving(false)
      setRefocus(value => value + 1)
    }
  }

  const enter = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.nativeEvent.isComposing || event.defaultPrevented) return
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void save()
    }
  }

  const body = (
    <form
      ref={form}
      className={styles.editor}
      aria-label={t('taskRow.edit')}
      inert={saving}
      aria-busy={saving}
      onSubmit={event => {
        event.preventDefault()
        if (event.target === event.currentTarget) void save()
      }}
    >
      <RichField
        ref={title}
        className={styles.title}
        aria-label={t('taskPanel.content')}
        value={draft.content}
        onChange={content => change({ content })}
        onKeyDown={(event, selection) => {
          enter(event)
          if (event.key === 'ArrowDown' && !event.shiftKey && selection.atEnd) {
            event.preventDefault()
            describe()
          }
        }}
        onPaste={(event, { start, end }) => {
          const split = splitPastedTitle({
            value: draft.content, start, end,
            pasted: event.clipboardData.getData('text'), limit: LIMITS.taskContent
          })
          if (!split.overflow) return
          event.preventDefault()
          change({ content: split.title, description: draft.description + split.overflow })
          setDescribing(true)
          notify(t('quickAdd.paste.overflow'), 'success')
        }}
      />
      <LimitCounter length={draft.content.length} limit={LIMITS.taskContent} />
      {describing ? (
        <>
          <RichField
            blocks
            ref={description}
            className={styles.description}
            aria-label={t('taskPanel.description')}
            placeholder={t('quickAdd.descriptionPlaceholder')}
            value={draft.description}
            onChange={description => change({ description })}
            onKeyDown={(event, selection) => {
              enter(event)
              if (event.key === 'ArrowUp' && !event.shiftKey && selection.atStart) {
                event.preventDefault()
                title.current?.focus()
              }
            }}
          />
          <LimitCounter length={draft.description.length} limit={LIMITS.taskDescription} />
        </>
      ) : null}
      {needsTime ? <span role="alert" className={styles.warning}>{t('reminders.needsTime')}</span> : null}
      <div className={styles.footer}>
        <TaskEditActions
          base={base} task={draft} change={change} describe={describe} describing={describing}
          newLabels={labels} setNewLabels={setLabels} reminders={reminders} setReminders={setReminders}
          customize={() => leave(() => useAppStore.getState().openPreferences('quickAdd'))}
        />
        <span className={controls.controls}>
          <button type="button" className={controls.close} onClick={() => leave()} aria-label={t('common.cancel')}>
            <X size={24} strokeWidth={1.5} aria-hidden />
          </button>
          <button
            type="submit"
            className={controls.send}
            aria-label={t('taskEdit.save')}
            title={t('taskEdit.save')}
            disabled={!valid || saving}
          >
            <Check size={24} aria-hidden />
          </button>
        </span>
      </div>
    </form>
  )
  return (
    <>
      {slot ? createPortal(body, slot) : (
        <div className={styles.detached}>
          <p role="status">{t('taskEdit.detached')}</p>
          {body}
        </div>
      )}
      <ConfirmDialog
        open={confirm !== null}
        title={t('taskEdit.discard')}
        description={t('quickAddText.discardDescription')}
        confirmLabel={t('quickAddText.discard')}
        danger
        onCancel={() => {
          setConfirm(null)
          setRefocus(value => value + 1)
        }}
        onConfirm={() => onFinish(confirm?.resume)}
      />
    </>
  )
}
