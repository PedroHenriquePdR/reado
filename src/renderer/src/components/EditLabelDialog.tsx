import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Label } from '@shared/types'
import { colorHex, PROJECT_COLORS } from '../lib/colors'
import { useAutoFocus } from '../lib/hooks'
import { useAppStore } from '../store/appStore'
import styles from './EditProjectDialog.module.css'

interface EditLabelDialogProps {
  open: boolean
  label: Label | null
  onCancel: () => void
}

export function EditLabelDialog({
  open,
  label,
  onCancel
}: EditLabelDialogProps): React.JSX.Element | null {
  const updateLabel = useAppStore((state) => state.updateLabel)
  const [name, setName] = useState(label?.name ?? '')
  const [color, setColor] = useState(label?.color ?? 'charcoal')
  const [busy, setBusy] = useState(false)
  const inputRef = useAutoFocus<HTMLInputElement>(open)

  useEffect(() => {
    if (!open || !label) return
    setName(label.name)
    setColor(label.color)
  }, [open, label])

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

  if (!open || !label) return null

  const submit = async (): Promise<void> => {
    const trimmed = name.trim()
    if (!trimmed || busy) return
    setBusy(true)
    const updated = await updateLabel({ id: label.id, name: trimmed, color })
    setBusy(false)
    if (updated) onCancel()
  }

  return createPortal(
    <div className={styles.overlay} onMouseDown={onCancel}>
      <form
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label="Editar etiqueta"
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <h2 className={styles.title}>Editar etiqueta</h2>
        <label className={styles.label} htmlFor="edit-label-name">
          Nome
        </label>
        <input
          ref={inputRef}
          id="edit-label-name"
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
