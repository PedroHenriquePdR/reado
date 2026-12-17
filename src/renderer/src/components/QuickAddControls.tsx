import { ArrowUp, X } from 'lucide-react'
import { useT } from '../lib/useT'
import { hint } from './CommandHint'
import styles from './QuickAddDialog.module.css'

interface QuickAddControlsProps {
  valid: boolean
  disabled: boolean
  onCancel: () => void
  inWindow?: boolean
}

/** The two dialogs keep an empty submit button in the tab order. The
 * surrounding form checks validity on Enter as well as on a click. */
export function QuickAddControls({ valid, disabled, onCancel, inWindow }: QuickAddControlsProps): React.JSX.Element {
  const t = useT()
  const label = t('mainView.addTask')
  return (
    <span className={styles.controls}>
      <button type="button" className={styles.close} onClick={onCancel} aria-label={t('common.cancel')}>
        <X size={24} viewBox="-1 -1 26 26" strokeWidth={1.5} aria-hidden />
      </button>
      <button
        type="submit"
        className={styles.send}
        disabled={disabled}
        aria-disabled={!valid || undefined}
        aria-label={label}
        {...(inWindow ? { title: label } : hint(label))}
      >
        <ArrowUp size={24} viewBox="-4 -1.5 32 27.5" preserveAspectRatio="none" strokeWidth={1.8} aria-hidden />
      </button>
    </span>
  )
}
