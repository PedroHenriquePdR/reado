import { useEffect, useMemo, useState } from 'react'
import clsx from 'clsx'
import { Calendar, Flag, Hash, Plus, Repeat2, Tag, X } from 'lucide-react'
import { formatDateKey } from '@shared/date'
import { parseQuickAdd } from '@shared/parser'
import { PRIORITY_COLORS } from '../lib/colors'
import { formatClock, formatDateLabel } from '../lib/format'
import { useAutoFocus } from '../lib/hooks'
import { useTaskCreation } from '../lib/useTaskCreation'
import { useAppStore } from '../store/appStore'
import styles from './QuickAddWindow.module.css'

export function QuickAddWindow(): React.JSX.Element {
  const projects = useAppStore((state) => state.projects)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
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

  const previewDue = parsed.dueDate
    ? `${formatDateLabel(parsed.dueDate, formatDateKey(new Date()))}${
        parsed.dueDatetime ? ` ${formatClock(new Date(parsed.dueDatetime), timeFormat)}` : ''
      }`
    : null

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
          <div className={styles.preview}>
            {previewDue ? (
              <span className={styles.chip}>
                <Calendar size={12} />
                {previewDue}
              </span>
            ) : null}
            {parsed.recurrence ? (
              <span className={styles.chip}>
                <Repeat2 size={12} />
                recorrente
              </span>
            ) : null}
            {parsed.priority ? (
              <span className={styles.chip} style={{ color: PRIORITY_COLORS[parsed.priority] }}>
                <Flag size={12} fill="currentColor" />
                P{parsed.priority}
              </span>
            ) : null}
            {parsed.labelNames.map((label) => (
              <span key={label} className={styles.chip}>
                <Tag size={12} />@{label}
              </span>
            ))}
            {project ? (
              <span className={styles.chip}>
                <Hash size={12} />
                {project.name}
              </span>
            ) : parsed.projectName ? (
              <span className={clsx(styles.chip, styles.chipNew)}>
                <Hash size={12} />
                {parsed.projectName} (novo)
              </span>
            ) : null}
          </div>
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
