import { useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { useClock } from '../lib/clock'
import { useAutoFocus } from '../lib/hooks'
import { useQuickAdd } from '../lib/useQuickAdd'
import { useTaskCreation, useTasksCreation } from '../lib/useTaskCreation'
import { useAppStore } from '../store/appStore'
import { QuickAddDescription, titleKeyHandler } from './QuickAddDescription'
import { usePasteLines } from './QuickAddPaste'
import { useTriggerPicker } from './QuickAddPicker'
import { QuickAddPreview } from './QuickAddPreview'
import styles from './QuickAddWindow.module.css'

export function QuickAddWindow(): React.JSX.Element {
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const now = useClock()
  const createTaskFromParsed = useTaskCreation()
  const inputRef = useAutoFocus<HTMLInputElement>()
  const quickAdd = useQuickAdd()
  const { value, parsed } = quickAdd
  const picker = useTriggerPicker(quickAdd, inputRef)
  const createMany = useTasksCreation()
  const paste = usePasteLines(quickAdd, (parsedList) => {
    void createMany(parsedList).then((tasks) => {
      if (tasks) {
        quickAdd.reset()
        void window.rea.desktop.quickAddDone()
      }
    })
  })
  // The window has no view behind it: only the project typed counts.
  const project = parsed.projectId ? quickAdd.project : undefined
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.body.classList.add('quick-add-window')
    return () => document.body.classList.remove('quick-add-window')
  }, [])

  const close = (): void => {
    void window.rea.desktop.hideQuickAdd()
  }

  const submit = async (): Promise<void> => {
    if (busy || !parsed.content.trim()) return
    setBusy(true)
    const task = await createTaskFromParsed(parsed, {}, { description: quickAdd.description ?? undefined })
    setBusy(false)
    if (task) {
      quickAdd.reset()
      void window.rea.desktop.quickAddDone()
    }
  }

  return (
    <div className={styles.shell}>
      <div className={styles.dragBar}>
        <span className={styles.brand}>ReaDo</span>
        <span className={styles.hint}>Quick add</span>
        <button className={styles.close} onClick={close} aria-label="Fechar quick add">
          <X size={13} />
        </button>
      </div>

      <form
        className={styles.card}
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <div className={styles.inputRow}>
          <Plus size={19} className={styles.plus} />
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
                close()
                return
              }
              titleKeyHandler(quickAdd)(event)
            }}
            placeholder="Adicionar tarefa… amanhã às 10h @trabalho p1 #Projeto"
            aria-label="Adicionar tarefa"
          />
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
        ) : (
          <div className={styles.examples}>
            <span>
              <strong>amanhã</strong> · <strong>sexta 15h</strong> · <strong>toda segunda</strong>
            </span>
            <span>
              <strong>@etiqueta</strong> · <strong>p1</strong> · <strong>#Projeto</strong>
            </span>
          </div>
        )}

        <div className={styles.footer}>
          <span className={styles.hint}>
            <kbd>Enter</kbd> adicionar · <kbd>Esc</kbd> fechar
          </span>
          <button type="submit" className={styles.submit} disabled={busy || !parsed.content.trim()}>
            {busy ? '…' : 'Adicionar'}
          </button>
        </div>
      </form>
    </div>
  )
}
