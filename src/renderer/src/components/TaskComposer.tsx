import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { Calendar, Flag, Hash, Repeat2, Tag } from 'lucide-react'
import { formatDateKey } from '@shared/date'
import { parseQuickAdd } from '@shared/parser'
import type { Task } from '@shared/types'
import { PRIORITY_COLORS } from '../lib/colors'
import { formatClock, formatDateLabel } from '../lib/format'
import { useAutoFocus } from '../lib/hooks'
import { useTaskCreation } from '../lib/useTaskCreation'
import { useAppStore, type QuickAddDefaults } from '../store/appStore'
import styles from './TaskComposer.module.css'

interface TaskComposerProps {
  defaults?: QuickAddDefaults
  parentId?: string | null
  placeholder?: string
  autoFocus?: boolean
  keepOpen?: boolean
  onCancel?: () => void
  onCreated?: (task: Task) => void
}

export function TaskComposer({
  defaults = {},
  parentId = null,
  placeholder = 'Adicionar tarefa… ex.: Pagar conta amanhã @finanças p2 #Pessoal',
  autoFocus = false,
  keepOpen = true,
  onCancel,
  onCreated
}: TaskComposerProps): React.JSX.Element {
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const projects = useAppStore((state) => state.projects)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const createTaskFromParsed = useTaskCreation()
  const inputRef = useAutoFocus<HTMLInputElement>(autoFocus)

  const parsed = useMemo(
    () => parseQuickAdd(value, { projects }),
    [value, projects]
  )

  const project = parsed.projectId
    ? projects.find((item) => item.id === parsed.projectId)
    : defaults.projectId
      ? projects.find((item) => item.id === defaults.projectId)
      : undefined

  const previewDue = parsed.dueDate
    ? `${formatDateLabel(parsed.dueDate, formatDateKey(new Date()))}${
        parsed.dueDatetime ? ` ${formatClock(new Date(parsed.dueDatetime), timeFormat)}` : ''
      }`
    : null

  const submit = async (): Promise<void> => {
    if (busy || !parsed.content.trim()) return
    setBusy(true)
    const task = await createTaskFromParsed(parsed, defaults, { parentId })
    setBusy(false)
    if (!task) return
    setValue('')
    onCreated?.(task)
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
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              if (value) setValue('')
              else onCancel?.()
            }
          }}
          placeholder={placeholder}
          disabled={busy}
          aria-label="Nova tarefa"
        />
        <button
          type="submit"
          className={styles.submit}
          disabled={busy || !parsed.content.trim()}
          title="Adicionar tarefa"
          aria-label="Adicionar tarefa"
        >
          {busy ? '…' : 'Adicionar'}
        </button>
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
      ) : null}
    </form>
  )
}
