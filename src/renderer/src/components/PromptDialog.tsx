import { LIMITS } from '@shared/limits'
import { LimitCounter } from './LimitCounter'
import { useEffect, useId, useState } from 'react'
import { useAutoFocus } from '../lib/hooks'
import { Dialog } from './Dialog'
import { useT } from '../lib/useT'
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
  confirmLabel,
  onSubmit,
  onCancel
}: PromptDialogProps): React.JSX.Element | null {
  const t = useT()
  const [value, setValue] = useState(initialValue)
  const [busy, setBusy] = useState(false)
  const inputId = useId()
  const inputRef = useAutoFocus<HTMLInputElement>(open)

  useEffect(() => {
    if (open) setValue(initialValue)
  }, [open, initialValue])

  if (!open) return null

  const submit = async (): Promise<void> => {
    const trimmed = value.trim()
    if (!trimmed || busy) return
    setBusy(true)
    const success = await onSubmit(trimmed)
    setBusy(false)
    if (success) onCancel()
  }

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      label={title}
      overlayClassName={styles.overlay}
      className={styles.dialog}
      onSubmit={(event) => {
        event.preventDefault()
      void submit()
      }}
    >
      <h2 className={styles.title}>{title}</h2>
      {description ? <p className={styles.description}>{description}</p> : null}
      {label ? (
        <label className={styles.label} htmlFor={inputId}>
          {label}
        </label>
      ) : null}
      <input
        ref={inputRef}
        id={inputId}
        className={styles.input}
        value={value}
        placeholder={placeholder}
        onChange={(event) => setValue(event.target.value)}
        disabled={busy}
      />
      <LimitCounter length={value.length} limit={LIMITS.name} />
      <div className={styles.actions}>
        <button type="button" className={styles.cancel} onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <button type="submit" className={styles.confirm} disabled={busy || !value.trim()}>
          {busy ? t('labelDialog.saving') : (confirmLabel ?? t('common.save'))}
        </button>
      </div>
    </Dialog>
  )
}
