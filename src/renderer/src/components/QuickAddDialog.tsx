import { LIMITS } from '@shared/limits'
import { LimitCounter } from './LimitCounter'
import { useState } from 'react'
import { Paperclip, Plus } from 'lucide-react'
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
  const t = useT()

  const submit = async (): Promise<void> => {
    if (busy || !parsed.content.trim()) return
    setBusy(true)
    const task = await createTaskFromParsed(parsed, defaults, { description: quickAdd.description ?? undefined })
    setBusy(false)
    if (task) closeQuickAdd()
  }

  return (
    <Dialog
      open
      onClose={closeQuickAdd}
      label="Adicionar tarefa"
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
          <Plus size={20} className={styles.plus} />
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
            placeholder="Adicionar tarefa… ex.: Revisar proposta amanhã às 15h @trabalho p1 #Projetos"
            aria-label="Adicionar tarefa"
          />
          <LimitCounter length={value.length} limit={LIMITS.taskContent} />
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
              <strong>amanhã</strong>, <strong>sexta 15h</strong>, <strong>toda segunda</strong>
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
          <div className={styles.actions}>
            <button type="button" className={styles.cancel} onClick={closeQuickAdd}>
              Cancelar
            </button>
            <button
              type="submit"
              className={styles.confirm}
              disabled={busy || !parsed.content.trim()}
            >
              Adicionar tarefa
            </button>
          </div>
        </div>
      </form>
    </Dialog>
  )
}
