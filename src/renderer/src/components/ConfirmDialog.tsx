import { useId, useRef } from 'react'
import { AlertTriangle } from 'lucide-react'
import { useT } from '../lib/useT'
import { Dialog } from './Dialog'
import styles from './ConfirmDialog.module.css'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => void | Promise<void>
  onCancel: () => void
  /** A third choice between cancel and confirm (plan E40f: "Uma tarefa só"). */
  secondaryLabel?: string
  onSecondary?: () => void
  /** Beside the buttons, on the left (plan E49: "Usar datas relativas"). */
  extra?: React.ReactNode
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  danger = false,
  onConfirm,
  onCancel,
  secondaryLabel,
  onSecondary,
  extra
}: ConfirmDialogProps): React.JSX.Element | null {
  const t = useT()
  const cancel = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      role="alertdialog"
      initialFocusRef={cancel}
      labelledBy={titleId}
      describedBy={description ? descriptionId : undefined}
      overlayClassName={styles.overlay}
      className={styles.dialog}
    >
      <div className={styles.header}>
        {danger ? (
          <span className={styles.dangerIcon} aria-hidden="true">
            <AlertTriangle size={17} />
          </span>
        ) : null}
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
      </div>
      {description ? (
        <p id={descriptionId} className={styles.description}>
          {description}
        </p>
      ) : null}
      <div className={styles.actions}>
        {extra ? <div className={styles.extra}>{extra}</div> : null}
        <button ref={cancel} className={styles.cancel} onClick={onCancel}>
          {cancelLabel ?? t('common.cancel')}
        </button>
        {secondaryLabel && onSecondary ? (
          <button className={styles.cancel} onClick={onSecondary}>
            {secondaryLabel}
          </button>
        ) : null}
        <button
          className={danger ? styles.confirmDanger : styles.confirm}
          onClick={() => void onConfirm()}
        >
          {confirmLabel ?? t('common.confirm')}
        </button>
      </div>
    </Dialog>
  )
}
