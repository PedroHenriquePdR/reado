import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { useAutoFocus } from '../lib/hooks'
import { useT } from '../lib/useT'
import styles from './InlineNameForm.module.css'

interface InlineNameFormProps {
  placeholder: string
  initialValue?: string
  submitLabel?: string
  onSubmit: (name: string) => Promise<boolean> | boolean
  onCancel: () => void
}

export function InlineNameForm({
  placeholder,
  initialValue = '',
  submitLabel,
  onSubmit,
  onCancel
}: InlineNameFormProps): React.JSX.Element {
  const t = useT()
  const [value, setValue] = useState(initialValue)
  const [busy, setBusy] = useState(false)
  const inputRef = useAutoFocus<HTMLInputElement>()

  const submit = async (): Promise<void> => {
    const name = value.trim()
    if (!name || busy) return
    setBusy(true)
    const success = await onSubmit(name)
    setBusy(false)
    if (success) {
      setValue('')
      onCancel()
    }
  }

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <input
        ref={inputRef}
        className={styles.input}
        value={value}
        placeholder={placeholder}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            onCancel()
          }
        }}
        aria-label={placeholder}
        disabled={busy}
      />
      <button type="submit" className={styles.iconButton} aria-label={submitLabel ?? t('common.save')} disabled={busy}>
        <Check size={14} />
      </button>
      <button
        type="button"
        className={styles.iconButton}
        aria-label={t('common.cancel')}
        onClick={onCancel}
        disabled={busy}
      >
        <X size={14} />
      </button>
    </form>
  )
}
