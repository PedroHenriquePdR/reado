import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { parseQuickAdd } from '@shared/parser'
import { useClock } from '../lib/clock'
import { useAutoFocus } from '../lib/hooks'
import { useTaskCreation } from '../lib/useTaskCreation'
import { useAppStore } from '../store/appStore'
import { QuickAddPreview } from './QuickAddPreview'
import styles from './QuickAddDialog.module.css'

export function QuickAddDialog(): React.JSX.Element {
  const defaults = useAppStore((state) => state.quickAddDefaults)
  const closeQuickAdd = useAppStore((state) => state.closeQuickAdd)
  const projects = useAppStore((state) => state.projects)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const now = useClock()
  const createTaskFromParsed = useTaskCreation()
  const inputRef = useAutoFocus<HTMLInputElement>()

  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)

  const parsed = useMemo(() => parseQuickAdd(value, { projects }), [value, projects])

  const project = parsed.projectId
    ? projects.find((item) => item.id === parsed.projectId)
    : defaults.projectId
      ? projects.find((item) => item.id === defaults.projectId)
      : undefined

  const submit = async (): Promise<void> => {
    if (busy || !parsed.content.trim()) return
    setBusy(true)
    const task = await createTaskFromParsed(parsed, defaults)
    setBusy(false)
    if (task) closeQuickAdd()
  }

  return (
    <div
      className={styles.overlay}
      onMouseDown={closeQuickAdd}
      role="presentation"
    >
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label="Adicionar tarefa"
        onMouseDown={(event) => event.stopPropagation()}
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
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault()
                  closeQuickAdd()
                }
              }}
              placeholder="Adicionar tarefa… ex.: Revisar proposta amanhã às 15h @trabalho p1 #Projetos"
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
      </div>
    </div>
  )
}
