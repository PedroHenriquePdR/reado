import { useSubmission } from '../lib/useSubmission'
import { useEffect } from 'react'
import { ArrowUp, Plus, X } from 'lucide-react'
import { useClock } from '../lib/clock'
import { useAutoFocus } from '../lib/hooks'
import { useQuickAdd } from '../lib/useQuickAdd'
import { useTaskCreation, useTasksCreation } from '../lib/useTaskCreation'
import { useAppStore } from '../store/appStore'
import { RichField } from './RichField'
import { QuickAddDescription, titleKeyHandler } from './QuickAddDescription'
import { usePasteLines } from './QuickAddPaste'
import { useTriggerPicker } from './QuickAddPicker'
import { useT } from '../lib/useT'
import { QuickAddPreview } from './QuickAddPreview'
import styles from './QuickAddWindow.module.css'

export function QuickAddWindow(): React.JSX.Element {
  const t = useT()
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const now = useClock()
  const createTaskFromParsed = useTaskCreation()
  const inputRef = useAutoFocus<HTMLDivElement>()
  const quickAdd = useQuickAdd()
  const { value, parsed } = quickAdd
  const picker = useTriggerPicker(quickAdd, inputRef)
  const createMany = useTasksCreation()
  const { run, busy, locked } = useSubmission(null, inputRef)
  const finish = (): void => {
    quickAdd.reset()
    void window.rea.desktop.quickAddDone()
  }
  const paste = usePasteLines(quickAdd, parsedList => {
    if (busy) return
    void run(() => createMany(parsedList, {}, { description: quickAdd.description ?? undefined }), finish)
  })
  // The window has no view behind it: only the project typed counts.
  const project = parsed.projectId ? quickAdd.project : undefined

  useEffect(() => {
    document.body.classList.add('quick-add-window')
    return () => document.body.classList.remove('quick-add-window')
  }, [])

  useEffect(() => {
    const focusEmptyWindow = (): void => {
      if (!busy && document.activeElement === document.body) inputRef.current?.focus()
    }
    window.addEventListener('focus', focusEmptyWindow)
    return () => window.removeEventListener('focus', focusEmptyWindow)
  }, [busy, inputRef])

  const close = (): void => {
    if (busy || locked()) return
    // Electron restores the last active element when showing a hidden window.
    if (document.activeElement instanceof HTMLButtonElement) inputRef.current?.focus()
    void window.rea.desktop.hideQuickAdd()
  }

  const valid = Boolean(parsed.content.trim()) && !busy
  const submit = (): void => {
    if (!valid) return
    void run(() => createTaskFromParsed(parsed, {}, { description: quickAdd.description ?? undefined }), finish)
  }

  return (
    <div className={styles.shell}>
      <div className={styles.dragBar}>
        <span className={styles.brand}>ReaDo</span>
        <span className={styles.hint}>Quick add</span>
        <button className={styles.close} disabled={busy} onClick={close} aria-label={t('quickAddText.closeWindow')}>
          <X size={13} />
        </button>
      </div>

      <form
        className={styles.card}
        inert={busy}
        aria-busy={busy}
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <div className={styles.inputRow}>
          <Plus size={19} className={styles.plus} />
          <RichField
            singleLine
            ref={inputRef}
            className={styles.input}
            value={value}
            onChange={quickAdd.setValue}
            onCaret={picker.syncCaret}
            onPaste={paste.onPaste}
            {...picker.inputProps}
            onKeyDown={(event, selection) => {
              if (picker.handleKey(event)) return
              if (event.key === 'Enter') {
                event.preventDefault()
                void submit()
                return
              }
              if (event.key === 'Escape') {
                event.preventDefault()
                close()
                return
              }
              titleKeyHandler(quickAdd)(event, selection)
            }}
            placeholder={t('quickAddText.windowPlaceholder')}
            aria-label={t('mainView.addTask')}
          />
        </div>
        {picker.list}
        {paste.dialog}
        <QuickAddDescription state={quickAdd} titleRef={inputRef} onSubmit={() => void submit()} />

        {/* As the quick add of the main window (the original's compact card):
            the chips while typing, then × and the round red ↑. */}
        <div className={styles.chipsRow}>
          {value.trim() ? (
            <QuickAddPreview
              parsed={parsed}
              project={project}
              now={now}
              timeFormat={timeFormat}
              className={styles.preview}
              onKeepDateInTitle={quickAdd.keepDatesInTitle}
            />
          ) : (
            <span className={styles.preview} />
          )}
          <button type="button" className={styles.cancel} onClick={close} aria-label={t('common.cancel')}>
            <X size={18} aria-hidden />
          </button>
          <button
            type="submit"
            className={styles.submit}
            disabled={!valid}
            aria-label={t('mainView.addTask')}
            title={t('mainView.addTask')}
          >
            <ArrowUp size={18} aria-hidden />
          </button>
        </div>
      </form>
    </div>
  )
}
