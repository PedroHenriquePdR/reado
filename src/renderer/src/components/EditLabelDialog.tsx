import { LIMITS } from '@shared/limits'
import { LimitCounter } from './LimitCounter'
import { useEffect, useId, useState } from 'react'
import type { Label } from '@shared/types'
import { canonicalColor } from '@shared/palette'
import { colorVar, PROJECT_COLORS } from '../lib/colors'
import { useAutoFocus } from '../lib/hooks'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Dialog } from './Dialog'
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
  const t = useT()
  const updateLabel = useAppStore((state) => state.updateLabel)
  const [name, setName] = useState(label?.name ?? '')
  const [color, setColor] = useState<string>(canonicalColor(label?.color))
  const [busy, setBusy] = useState(false)
  const nameId = useId()
  const colorId = useId()
  const inputRef = useAutoFocus<HTMLInputElement>(open)

  useEffect(() => {
    if (!open || !label) return
    setName(label.name)
    setColor(label.color)
  }, [open, label])

  if (!open || !label) return null

  const submit = async (): Promise<void> => {
    const trimmed = name.trim()
    if (!trimmed || busy) return
    setBusy(true)
    const updated = await updateLabel({ id: label.id, name: trimmed, color })
    setBusy(false)
    if (updated) onCancel()
  }

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      label={t('labelDialog.title')}
      overlayClassName={styles.overlay}
      className={styles.dialog}
      onSubmit={(event) => {
        event.preventDefault()
      void submit()
      }}
    >
      <h2 className={styles.title}>{t('labelDialog.title')}</h2>
      <label className={styles.label} htmlFor={nameId}>
        {t('labelDialog.name')}
      </label>
      <input
        ref={inputRef}
        id={nameId}
        className={styles.input}
        value={name}
        onChange={(event) => setName(event.target.value)}
        disabled={busy}
      />
      <LimitCounter length={name.length} limit={LIMITS.name} />
      <span id={colorId} className={styles.label}>
        {t('labelDialog.color')}
      </span>
      <div className={styles.colors} role="group" aria-labelledby={colorId}>
        {PROJECT_COLORS.map((option) => (
          <button
            key={option}
            type="button"
            className={styles.colorButton}
            data-selected={color === option}
            style={{ background: colorVar(option) }}
            title={t.dynamic(`colors.names.${option}`, undefined, option)}
            onClick={() => setColor(option)}
            aria-label={t('colors.label', { color: t.dynamic(`colors.names.${option}`, undefined, option) })}
            aria-pressed={color === option}
          />
        ))}
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.cancel} onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <button type="submit" className={styles.confirm} disabled={busy || !name.trim()}>
          {busy ? t('labelDialog.saving') : t('common.save')}
        </button>
      </div>
    </Dialog>
  )
}
