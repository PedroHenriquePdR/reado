import { useEffect } from 'react'
import { AlertCircle, CheckCircle2, X } from 'lucide-react'
import { useAppStore } from '../store/appStore'
import styles from './Toast.module.css'

export function Toast(): React.JSX.Element | null {
  const toast = useAppStore((state) => state.toast)
  const dismiss = useAppStore((state) => state.dismissToast)

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(dismiss, 4500)
    return () => window.clearTimeout(timer)
  }, [toast, dismiss])

  if (!toast) return null

  return (
    <div
      key={toast.id}
      className={styles.toast}
      data-kind={toast.kind}
      role="status"
      aria-live="polite"
    >
      {toast.kind === 'success' ? (
        <CheckCircle2 size={16} className={styles.icon} />
      ) : (
        <AlertCircle size={16} className={styles.icon} />
      )}
      <span className={styles.message}>{toast.message}</span>
      <button className={styles.close} onClick={dismiss} aria-label="Fechar aviso">
        <X size={14} />
      </button>
    </div>
  )
}
