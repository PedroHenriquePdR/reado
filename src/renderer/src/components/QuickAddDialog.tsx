import { LIMITS } from '@shared/limits'
import { LimitCounter } from './LimitCounter'
import { useState } from 'react'
import { ArrowUp, Paperclip, Plus, X } from 'lucide-react'
import { useT } from '../lib/useT'
import { useClock } from '../lib/clock'
import { useAutoFocus } from '../lib/hooks'
import { useQuickAdd } from '../lib/useQuickAdd'
import { useTaskCreation, useTasksCreation } from '../lib/useTaskCreation'
import { useAppStore } from '../store/appStore'
import { QuickAddDescription, titleKeyHandler } from './QuickAddDescription'
import { usePasteLines } from './QuickAddPaste'
import { useTriggerPicker } from './QuickAddPicker'
import { QuickAddPreview } from './QuickAddPreview'
import { ConfirmDialog } from './ConfirmDialog'
import { Dialog } from './Dialog'
import styles from './QuickAddDialog.module.css'

export function QuickAddDialog(): React.JSX.Element {
  const defaults = useAppStore((state) => state.quickAddDefaults)
  const closeQuickAdd = useAppStore((state) => state.closeQuickAdd)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const now = useClock()
  const createTaskFromParsed = useTaskCreation()
  const inputRef = useAutoFocus<HTMLInputElement>()

  const quickAdd = useQuickAdd(defaults)
  const { value, parsed, project } = quickAdd
  const picker = useTriggerPicker(quickAdd, inputRef, defaults.projectId ?? null)
  const createMany = useTasksCreation()
  const paste = usePasteLines(quickAdd, (parsedList) => {
    void createMany(parsedList, defaults).then((tasks) => {
      if (tasks) closeQuickAdd()
    })
  })
  const [busy, setBusy] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const t = useT()

  const submit = async (): Promise<void> => {
    if (busy || !parsed.content.trim()) return
    setBusy(true)
    const task = await createTaskFromParsed(parsed, defaults, { description: quickAdd.description ?? undefined })
    setBusy(false)
    if (task) closeQuickAdd()
  }

  // As the original: closing with text asks before throwing it away.
  const requestClose = (): void => {
    if (value.trim() || quickAdd.description) setConfirmDiscard(true)
    else closeQuickAdd()
  }

  const controls = (
    <span className={styles.controls}>
      <button type="button" className={styles.close} onClick={requestClose} aria-label={t('common.cancel')}>
        <X size={18} aria-hidden />
      </button>
      <button
        type="submit"
        className={styles.send}
        disabled={busy || !parsed.content.trim()}
        aria-label={t('mainView.addTask')}
        title={t('mainView.addTask')}
      >
        <ArrowUp size={18} aria-hidden />
      </button>
    </span>
  )

  return (
    <>
    <Dialog
      open
      onClose={requestClose}
      label={t('mainView.addTask')}
      overlayClassName={styles.overlay}
      className={styles.dialog}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <div className={styles.inputRow}>
          <Plus size={18} className={styles.plus} aria-hidden />
          <input
            ref={inputRef}
            className={styles.input}
            value={value}
            onChange={(event) => {
              quickAdd.setValue(event.target.value)
              picker.syncCaret(event.target.selectionStart)
            }}
            onKeyDown={(event) => {
              if (picker.handleKey(event)) return
              titleKeyHandler(quickAdd)(event)
            }}
            onSelect={(event) => picker.syncCaret(event.currentTarget.selectionStart)}
            onPaste={paste.onPaste}
            {...picker.inputProps}
            placeholder={t('quickAddText.placeholder')}
            aria-label={t('mainView.addTask')}
          />
          <LimitCounter length={value.length} limit={LIMITS.taskContent} />
          {value.trim() ? null : controls}
        </div>
        {picker.list}
        {paste.dialog}
        <QuickAddDescription state={quickAdd} titleRef={inputRef} onSubmit={() => void submit()} />
        {defaults.attachments && defaults.attachments.length > 0 ? (
          <ul className={styles.attachments} aria-label={t('quickAdd.attachments')}>
            {defaults.attachments.map((file) => (
              <li key={file.token} className={styles.attachment}>
                <Paperclip size={12} aria-hidden />
                {file.name}
              </li>
            ))}
          </ul>
        ) : null}

        {value.trim() ? (
          // As the original: the recognized parts as chips, then × and ↑.
          <div className={styles.chipsRow}>
            <QuickAddPreview
              parsed={parsed}
              project={project}
              now={now}
              timeFormat={timeFormat}
              className={styles.preview}
              onKeepDateInTitle={quickAdd.keepDatesInTitle}
            />
            {controls}
          </div>
        ) : null}
      </form>
    </Dialog>
    <ConfirmDialog
      open={confirmDiscard}
      title={t('quickAddText.discardTitle')}
      description={t('quickAddText.discardDescription')}
      confirmLabel={t('quickAddText.discard')}
      danger
      onCancel={() => setConfirmDiscard(false)}
      onConfirm={() => {
        setConfirmDiscard(false)
        closeQuickAdd()
      }}
    />
    </>
  )
}
