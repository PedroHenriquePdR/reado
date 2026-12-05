import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, CheckCircle2, X } from 'lucide-react'
import { toastDuration, type ToastMessage } from '../lib/toasts'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import styles from './Toast.module.css'

/** The toast queue (plan E31h): newest at the bottom, each with its own timer. */
export function Toast(): React.JSX.Element | null {
  const toasts = useAppStore((state) => state.toasts)
  const dismiss = useAppStore((state) => state.dismissToast)
  if (toasts.length === 0) return null
  // Outside #root: it stays usable while a dialog makes the app inert.
  return createPortal(
    <div className={styles.stack}>
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
      ))}
    </div>,
    document.body
  )
}

function ToastItem({
  toast,
  onDismiss
}: {
  toast: ToastMessage
  onDismiss: (id: number) => void
}): React.JSX.Element {
  const t = useT()

  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), toastDuration(toast))
    return () => window.clearTimeout(timer)
  }, [toast, onDismiss])

  const isError = toast.kind === 'error'
  return (
    <div
      className={styles.toast}
      data-kind={toast.kind}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
    >
      {isError ? (
        <AlertCircle size={16} className={styles.icon} aria-hidden="true" />
      ) : (
        <CheckCircle2 size={16} className={styles.icon} aria-hidden="true" />
      )}
      <span className={styles.message}>{toast.message}</span>
      {toast.action ? (
        <button
          type="button"
          className={styles.action}
          aria-label={`${toast.action.label}: ${toast.message}`}
          onClick={() => {
            toast.action?.run()
            onDismiss(toast.id)
          }}
        >
          {toast.action.label}
        </button>
      ) : null}
      <button
        type="button"
        className={styles.close}
        onClick={() => onDismiss(toast.id)}
        aria-label={t('toast.close')}
      >
        <X size={14} />
      </button>
    </div>
  )
}
