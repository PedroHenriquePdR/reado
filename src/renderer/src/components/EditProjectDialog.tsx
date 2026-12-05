import { useEffect, useId, useState } from 'react'
import type { Project } from '@shared/types'
import { colorHex, PROJECT_COLORS } from '../lib/colors'
import { useAutoFocus } from '../lib/hooks'
import { useT } from '../lib/useT'
import { Dialog } from './Dialog'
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
  const t = useT()
  const [name, setName] = useState(project?.name ?? '')
  const [color, setColor] = useState(project?.color ?? 'charcoal')
  const [busy, setBusy] = useState(false)
  const nameId = useId()
  const colorId = useId()
  const inputRef = useAutoFocus<HTMLInputElement>(open)

  useEffect(() => {
    if (!open || !project) return
    setName(project.name)
    setColor(project.color)
  }, [open, project])

  if (!open || !project) return null

  const submit = async (): Promise<void> => {
    const trimmed = name.trim()
    if (!trimmed || busy) return
    setBusy(true)
    const success = await onSubmit({ id: project.id, name: trimmed, color })
    setBusy(false)
    if (success) onCancel()
  }

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      label="Editar projeto"
      overlayClassName={styles.overlay}
      className={styles.dialog}
      onSubmit={(event) => {
        event.preventDefault()
      void submit()
      }}
    >
      <h2 className={styles.title}>Editar projeto</h2>
      <label className={styles.label} htmlFor={nameId}>
        Nome
      </label>
      <input
        ref={inputRef}
        id={nameId}
        className={styles.input}
        value={name}
        onChange={(event) => setName(event.target.value)}
        disabled={busy}
      />
      <span id={colorId} className={styles.label}>
        Cor
      </span>
      <div className={styles.colors} role="group" aria-labelledby={colorId}>
        {PROJECT_COLORS.map((option) => (
          <button
            key={option}
            type="button"
            className={styles.colorButton}
            data-selected={color === option}
            style={{ background: colorHex(option) }}
            onClick={() => setColor(option)}
            aria-label={t('colors.label', { color: t.dynamic(`colors.names.${option}`, undefined, option) })}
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
    </Dialog>
  )
}
