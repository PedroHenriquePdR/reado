import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Filter } from '@shared/types'
import { colorHex, PROJECT_COLORS } from '../lib/colors'
import { runFilter } from '../lib/filter'
import { useAutoFocus } from '../lib/hooks'
import { useAppStore } from '../store/appStore'
import styles from './FilterDialog.module.css'

interface FilterDialogProps {
  open: boolean
  filter?: Filter | null
  onCancel: () => void
}

export function FilterDialog({
  open,
  filter = null,
  onCancel
}: FilterDialogProps): React.JSX.Element | null {
  const tasks = useAppStore((state) => state.tasks)
  const projects = useAppStore((state) => state.projects)
  const labels = useAppStore((state) => state.labels)
  const createFilter = useAppStore((state) => state.createFilter)
  const updateFilter = useAppStore((state) => state.updateFilter)
  const notify = useAppStore((state) => state.notify)

  const [name, setName] = useState(filter?.name ?? '')
  const [query, setQuery] = useState(filter?.query ?? '')
  const [color, setColor] = useState(filter?.color ?? 'charcoal')
  const [busy, setBusy] = useState(false)
  const nameRef = useAutoFocus<HTMLInputElement>(open)

  useEffect(() => {
    if (!open) return
    setName(filter?.name ?? '')
    setQuery(filter?.query ?? '')
    setColor(filter?.color ?? 'charcoal')
  }, [open, filter])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCancel()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [open, onCancel])

  const preview = useMemo(
    () =>
      runFilter(query, {
        tasks,
        projects,
        labels,
        now: new Date()
      }),
    [query, tasks, projects, labels]
  )

  if (!open) return null

  const submit = async (): Promise<void> => {
    const trimmedName = name.trim()
    const trimmedQuery = query.trim()
    if (!trimmedName || !trimmedQuery || busy) return
    if (!preview.valid) {
      notify(preview.error ?? 'Consulta inválida')
      return
    }

    setBusy(true)
    const result = filter
      ? await updateFilter({ id: filter.id, name: trimmedName, query: trimmedQuery, color })
      : await createFilter({ name: trimmedName, query: trimmedQuery, color })
    setBusy(false)
    if (result) onCancel()
  }

  return createPortal(
    <div className={styles.overlay} onMouseDown={onCancel}>
      <form
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={filter ? 'Editar filtro' : 'Novo filtro'}
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <h2 className={styles.title}>{filter ? 'Editar filtro' : 'Novo filtro'}</h2>
        <p className={styles.description}>
          Combine condições com <code>&amp;</code>, <code>|</code>, <code>!</code> e parênteses.
        </p>

        <label className={styles.label}>Nome</label>
        <input
          ref={nameRef}
          className={styles.input}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ex.: Trabalho urgente"
          disabled={busy}
        />

        <label className={styles.label}>Consulta</label>
        <textarea
          className={styles.query}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="today & @trabalho & !completed"
          rows={2}
          spellCheck={false}
          disabled={busy}
        />
        <div className={styles.examples}>
          <code>today</code> <code>overdue</code> <code>p1</code> <code>@trabalho</code>{' '}
          <code>#Pessoal</code> <code>no date</code> <code>due:week</code>
        </div>

        <div className={styles.preview} data-error={!preview.valid}>
          {preview.valid
            ? `${preview.tasks.filter((task) => !task.isCompleted).length} tarefa(s) em aberto correspondem`
            : preview.error}
        </div>

        <label className={styles.label}>Cor</label>
        <div className={styles.colors}>
          {PROJECT_COLORS.map((option) => (
            <button
              key={option}
              type="button"
              className={styles.colorButton}
              data-selected={color === option}
              style={{ background: colorHex(option) }}
              onClick={() => setColor(option)}
              aria-label={`Cor ${option}`}
              aria-pressed={color === option}
            />
          ))}
        </div>

        <div className={styles.actions}>
          <button type="button" className={styles.cancel} onClick={onCancel}>
            Cancelar
          </button>
          <button
            type="submit"
            className={styles.confirm}
            disabled={busy || !name.trim() || !query.trim() || !preview.valid}
          >
            {busy ? 'Salvando…' : filter ? 'Salvar filtro' : 'Criar filtro'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  )
}
