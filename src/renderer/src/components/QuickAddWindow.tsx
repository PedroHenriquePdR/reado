import { useEffect, useMemo, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { parseQuickAdd } from '@shared/parser'
import { useClock } from '../lib/clock'
import { useAutoFocus } from '../lib/hooks'
import { useTaskCreation } from '../lib/useTaskCreation'
import { useAppStore } from '../store/appStore'
import { QuickAddPreview } from './QuickAddPreview'
import styles from './QuickAddWindow.module.css'

export function QuickAddWindow(): React.JSX.Element {
  const projects = useAppStore((state) => state.projects)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const now = useClock()
  const createTaskFromParsed = useTaskCreation()
  const inputRef = useAutoFocus<HTMLInputElement>()
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.body.classList.add('quick-add-window')
    return () => document.body.classList.remove('quick-add-window')
  }, [])

  const parsed = useMemo(() => parseQuickAdd(value, { projects }), [value, projects])
  const project = parsed.projectId
    ? projects.find((item) => item.id === parsed.projectId)
    : undefined

  const close = (): void => {
    void window.rea.desktop.hideQuickAdd()
  }

  const submit = async (): Promise<void> => {
    if (busy || !parsed.content.trim()) return
    setBusy(true)
    const task = await createTaskFromParsed(parsed)
    setBusy(false)
    if (task) {
      setValue('')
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
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault()
                close()
              }
            }}
            placeholder="Adicionar tarefa… amanhã às 10h @trabalho p1 #Projeto"
            aria-label="Adicionar tarefa"
          />
        </div>

        {value.trim() ? (
          <QuickAddPreview
            parsed={parsed}
            project={project}
            now={now}
            timeFormat={timeFormat}
            className={styles.preview}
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
