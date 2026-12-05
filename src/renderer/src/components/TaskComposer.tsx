import { useMemo, useState } from 'react'
import { parseQuickAdd } from '@shared/parser'
import type { Task } from '@shared/types'
import { useClock } from '../lib/clock'
import { useAutoFocus } from '../lib/hooks'
import { useTaskCreation } from '../lib/useTaskCreation'
import { useAppStore, type QuickAddDefaults } from '../store/appStore'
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
  placeholder = 'Adicionar tarefa… ex.: Pagar conta amanhã @finanças p2 #Pessoal',
  autoFocus = false,
  keepOpen = true,
  childOrder,
  onCancel,
  onCreated
}: TaskComposerProps): React.JSX.Element {
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const projects = useAppStore((state) => state.projects)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const now = useClock()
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

  const submit = async (): Promise<void> => {
    if (busy || !parsed.content.trim()) return
    setBusy(true)
    const task = await createTaskFromParsed(parsed, defaults, { parentId, childOrder })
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
        <QuickAddPreview
          parsed={parsed}
          project={project}
          now={now}
          timeFormat={timeFormat}
          className={styles.preview}
        />
      ) : null}
    </form>
  )
}
