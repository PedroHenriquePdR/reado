import { LIMITS } from '@shared/limits'
import { LimitCounter } from './LimitCounter'
import { useEffect, useId, useState } from 'react'
import { useInlineDraft } from '../lib/drafts'
import { useAutoFocus } from '../lib/hooks'
import { Dialog } from './Dialog'
import { useSubmission } from '../lib/useSubmission'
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
  const inputId = useId()
  const inputRef = useAutoFocus<HTMLInputElement>(open)
  const { busy, locked, run } = useSubmission(open ? 'prompt' : undefined, inputRef)

  useEffect(() => {
    if (open) setValue(initialValue)
  }, [open, initialValue])

  // A native Back event can bypass the dialog and unmount its owner.
  useInlineDraft(open, () => {
    if (!locked()) inputRef.current?.focus()
  })

  if (!open) return null

  const close = (): void => { if (!locked()) onCancel() }
  const submit = (): void => {
    const trimmed = value.trim()
    if (!trimmed || locked()) return
    inputRef.current?.focus()
    void run(async () => onSubmit(trimmed), success => { if (success) onCancel() })
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      label={title}
      overlayClassName={styles.overlay}
      className={styles.dialog}
      onSubmit={(event) => {
        event.preventDefault()
        submit()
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
        <button type="button" className={styles.cancel} onClick={close} disabled={busy}>
          {t('common.cancel')}
        </button>
        <button type="submit" className={styles.confirm} disabled={busy || !value.trim()}>
          {busy ? t('labelDialog.saving') : (confirmLabel ?? t('common.save'))}
        </button>
      </div>
    </Dialog>
  )
}
