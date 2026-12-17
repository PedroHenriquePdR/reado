import { useSubmission } from '../lib/useSubmission'
import { useEffect } from 'react'
import { Plus, X } from 'lucide-react'
import { useLayer } from '../lib/layers'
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
import { QuickAddControls } from './QuickAddControls'
import { QuickAddPreview } from './QuickAddPreview'
import styles from './QuickAddWindow.module.css'

// This window has its own store and no toast overlay. A failed submission
// stays next to the draft until dismissal or a new attempt.
function clearErrors(): void {
  const { toasts, dismissToast } = useAppStore.getState()
  for (const toast of toasts) if (toast.kind === 'error') dismissToast(toast.id)
}

export function QuickAddWindow(): React.JSX.Element {
  const t = useT()
  const heading = t('preferences.sectionNames.quickAdd')
  const error = useAppStore(state => state.toasts.filter(toast => toast.kind === 'error').at(-1))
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
    picker.dismiss()
    clearErrors()
    void run(() => createMany(parsedList, {}, { description: quickAdd.description ?? undefined }), finish)
  })
  // The window has no view behind it: only the project typed counts.
  const project = parsed.projectId ? quickAdd.project : undefined

  useEffect(() => {
    document.title = 'ReaDo — ' + heading
  }, [heading])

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
    clearErrors()
    // Electron restores the last active element when showing a hidden window.
    if (document.activeElement instanceof HTMLButtonElement) inputRef.current?.focus()
    void window.rea.desktop.hideQuickAdd()
  }

  const valid = Boolean(parsed.content.trim()) && !busy
  const submit = (): void => {
    if (!valid) return
    picker.dismiss()
    clearErrors()
    void run(() => createTaskFromParsed(parsed, {}, { description: quickAdd.description ?? undefined }), finish)
  }

  // Use the same Escape stack as the editors, underneath their popovers.
  useLayer(true, 'panel', close)

  return (
    <div className={styles.shell}>
      <div className={styles.dragBar}>
        <span className={styles.brand}>ReaDo</span>
        <span className={styles.hint}>{heading}</span>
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
          <Plus size={16} viewBox="-1 -1 26 26" strokeWidth={2.2} className={styles.plus} aria-hidden />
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
              titleKeyHandler(quickAdd)(event, selection)
            }}
            placeholder={t('quickAddText.titleHint')}
            aria-description={t('quickAddText.windowPlaceholder')}
            aria-label={t('mainView.addTask')}
          />
        </div>
        {picker.list}
        {paste.dialog}
        <QuickAddDescription state={quickAdd} titleRef={inputRef} onSubmit={() => void submit()} />

        {!busy && error && (
          <div key={error.id} className={styles.error} role="alert" tabIndex={0}>{error.message}</div>
        )}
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
          <QuickAddControls valid={valid} disabled={busy} onCancel={close} inWindow />
        </div>
      </form>
    </div>
  )
}
