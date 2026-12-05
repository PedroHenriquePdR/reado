import { useId } from 'react'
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
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  danger = false,
  onConfirm,
  onCancel
}: ConfirmDialogProps): React.JSX.Element | null {
  const t = useT()
  const titleId = useId()
  const descriptionId = useId()

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      role="alertdialog"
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
        <button className={styles.cancel} onClick={onCancel} autoFocus>
          {cancelLabel ?? t('common.cancel')}
        </button>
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
