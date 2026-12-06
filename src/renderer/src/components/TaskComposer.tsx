import { LIMITS } from '@shared/limits'
import { LimitCounter } from './LimitCounter'
import { useState } from 'react'
import type { Task } from '@shared/types'
import { useClock } from '../lib/clock'
import { useAutoFocus } from '../lib/hooks'
import { useQuickAdd } from '../lib/useQuickAdd'
import { useTaskCreation, useTasksCreation } from '../lib/useTaskCreation'
import { orderNextTo } from '../lib/taskTree'
import { useAppStore, type QuickAddDefaults } from '../store/appStore'
import { QuickAddDescription, titleKeyHandler } from './QuickAddDescription'
import { usePasteLines } from './QuickAddPaste'
import { useTriggerPicker } from './QuickAddPicker'
import { useT } from '../lib/useT'
import { QuickAddPreview } from './QuickAddPreview'
import styles from './TaskComposer.module.css'

interface TaskComposerProps {
  defaults?: QuickAddDefaults
  parentId?: string | null
  placeholder?: string
  autoFocus?: boolean
  keepOpen?: boolean
  /** Position among the siblings (E11e). */
  childOrder?: number
  onCancel?: () => void
  onCreated?: (task: Task) => void
}

export function TaskComposer({
  defaults = {},
  parentId = null,
  placeholder,
  autoFocus = false,
  keepOpen = true,
  childOrder,
  onCancel,
  onCreated
}: TaskComposerProps): React.JSX.Element {
  const t = useT()
  const quickAdd = useQuickAdd(defaults)
  const { value, parsed, project } = quickAdd
  const [busy, setBusy] = useState(false)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const now = useClock()
  const createTaskFromParsed = useTaskCreation()
  const inputRef = useAutoFocus<HTMLInputElement>(autoFocus)
  const picker = useTriggerPicker(quickAdd, inputRef, defaults.projectId ?? null)
  const createMany = useTasksCreation()
  const paste = usePasteLines(quickAdd, (parsedList) => {
    void createMany(parsedList, defaults, { parentId }).then((tasks) => {
      if (!tasks) return
      quickAdd.reset()
      if (!keepOpen) onCancel?.()
      else inputRef.current?.focus()
    })
  })

  // Where the next task goes (plan E20i, as in the original): Enter and
  // Shift+Enter right below the one just saved, Ctrl+Enter right above it.
  // An append composer (no position) keeps appending on Enter.
  const [nextOrder, setNextOrder] = useState<number | undefined>(childOrder)
  const submit = async (place: 'next' | 'below' | 'above' = 'next'): Promise<void> => {
    if (busy || !parsed.content.trim()) return
    setBusy(true)
    const task = await createTaskFromParsed(parsed, defaults, {
      parentId,
      childOrder: nextOrder,
      description: quickAdd.description ?? undefined
    })
    setBusy(false)
    if (!task) return
    quickAdd.reset()
    onCreated?.(task)
    const tasks = useAppStore.getState().tasks
    if (place === 'above') setNextOrder(orderNextTo(tasks, task, 'above'))
    else if (place === 'below' || nextOrder !== undefined) setNextOrder(orderNextTo(tasks, task, 'below'))
    if (!keepOpen) onCancel?.()
    else inputRef.current?.focus()
  }

  return (
    <form
      className={styles.composer}
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <div className={styles.inputRow}>
        <span className={styles.plus} aria-hidden="true">
          +
        </span>
        <input
          ref={inputRef}
          className={styles.input}
          value={value}
          onChange={(event) => {
            quickAdd.setValue(event.target.value)
            picker.syncCaret(event.target.selectionStart)
          }}
          onSelect={(event) => picker.syncCaret(event.currentTarget.selectionStart)}
          onPaste={paste.onPaste}
          {...picker.inputProps}
          onKeyDown={(event) => {
            if (picker.handleKey(event)) return
            if (event.key === 'Escape') {
              event.preventDefault()
              if (value || quickAdd.description !== null) quickAdd.reset()
              else onCancel?.()
              return
            }
            if (event.key === 'Enter' && (event.shiftKey || event.ctrlKey || event.metaKey)) {
              event.preventDefault()
              void submit(event.shiftKey ? 'below' : 'above')
              return
            }
            titleKeyHandler(quickAdd)(event)
          }}
          placeholder={placeholder ?? t('composer.placeholder')}
          disabled={busy}
          aria-label={t('composer.newTask')}
        />
        <LimitCounter length={value.length} limit={LIMITS.taskContent} />
        <button
          type="submit"
          className={styles.submit}
          disabled={busy || !parsed.content.trim()}
          title={t('mainView.addTask')}
          aria-label={t('mainView.addTask')}
        >
          {busy ? '…' : t('quickAddText.add')}
        </button>
      </div>

      {picker.list}
      {paste.dialog}
      <QuickAddDescription state={quickAdd} titleRef={inputRef} onSubmit={() => void submit()} />
      {value.trim() ? (
        <QuickAddPreview
          parsed={parsed}
          project={project}
          now={now}
          timeFormat={timeFormat}
          className={styles.preview}
          onKeepDateInTitle={quickAdd.keepDatesInTitle}
        />
      ) : null}
    </form>
  )
}
