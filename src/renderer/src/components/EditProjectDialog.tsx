import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Project } from '@shared/types'
import { colorHex, PROJECT_COLORS } from '../lib/colors'
import { useAutoFocus } from '../lib/hooks'
import styles from './EditProjectDialog.module.css'

interface EditProjectDialogProps {
  open: boolean
  project: Project | null
  onSubmit: (input: { id: string; name: string; color: string }) => Promise<boolean> | boolean
  onCancel: () => void
}

export function EditProjectDialog({
  open,
  project,
  onSubmit,
  onCancel
}: EditProjectDialogProps): React.JSX.Element | null {
  const [name, setName] = useState(project?.name ?? '')
  const [color, setColor] = useState(project?.color ?? 'charcoal')
  const [busy, setBusy] = useState(false)
  const inputRef = useAutoFocus<HTMLInputElement>(open)

  useEffect(() => {
    if (!open || !project) return
    setName(project.name)
    setColor(project.color)
  }, [open, project])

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

  if (!open || !project) return null

  const submit = async (): Promise<void> => {
    const trimmed = name.trim()
    if (!trimmed || busy) return
    setBusy(true)
    const success = await onSubmit({ id: project.id, name: trimmed, color })
    setBusy(false)
    if (success) onCancel()
  }

  return createPortal(
    <div className={styles.overlay} onMouseDown={onCancel}>
      <form
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label="Editar projeto"
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <h2 className={styles.title}>Editar projeto</h2>
        <label className={styles.label} htmlFor="edit-project-name">
          Nome
        </label>
        <input
          ref={inputRef}
          id="edit-project-name"
          className={styles.input}
          value={name}
          onChange={(event) => setName(event.target.value)}
          disabled={busy}
        />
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
          <button type="submit" className={styles.confirm} disabled={busy || !name.trim()}>
            {busy ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  )
}
