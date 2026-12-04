import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAutoFocus } from '../lib/hooks'
import styles from './PromptDialog.module.css'

interface PromptDialogProps {
  open: boolean
  title: string
  description?: string
  label?: string
  initialValue?: string
  placeholder?: string
  confirmLabel?: string
  onSubmit: (value: string) => Promise<boolean> | boolean
  onCancel: () => void
}

export function PromptDialog({
  open,
  title,
  description,
  label,
  initialValue = '',
  placeholder,
  confirmLabel = 'Salvar',
  onSubmit,
  onCancel
}: PromptDialogProps): React.JSX.Element | null {
  const [value, setValue] = useState(initialValue)
  const [busy, setBusy] = useState(false)
  const inputRef = useAutoFocus<HTMLInputElement>(open)

  useEffect(() => {
    if (open) setValue(initialValue)
  }, [open, initialValue])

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

  if (!open) return null

  const submit = async (): Promise<void> => {
    const trimmed = value.trim()
    if (!trimmed || busy) return
    setBusy(true)
    const success = await onSubmit(trimmed)
    setBusy(false)
    if (success) onCancel()
  }

  return createPortal(
    <div className={styles.overlay} onMouseDown={onCancel}>
      <form
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <h2 className={styles.title}>{title}</h2>
        {description ? <p className={styles.description}>{description}</p> : null}
        {label ? <label className={styles.label}>{label}</label> : null}
        <input
          ref={inputRef}
          className={styles.input}
          value={value}
          placeholder={placeholder}
          onChange={(event) => setValue(event.target.value)}
          disabled={busy}
        />
        <div className={styles.actions}>
          <button type="button" className={styles.cancel} onClick={onCancel}>
            Cancelar
          </button>
          <button type="submit" className={styles.confirm} disabled={busy || !value.trim()}>
            {busy ? 'Salvando…' : confirmLabel}
          </button>
        </div>
      </form>
    </div>,
    document.body
  )
}
