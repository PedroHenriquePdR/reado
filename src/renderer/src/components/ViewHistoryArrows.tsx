import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { hint } from './CommandHint'
import styles from './ViewHistoryArrows.module.css'

/**
 * The original's ‹ › at the top of every view (plan E51d): back and
 * forward between views, as Alt+← and Alt+→; disabled with nowhere to go.
 */
export function ViewHistoryArrows(): React.JSX.Element {
  const t = useT()
  const canBack = useAppStore((state) => state.viewHistory.back.length > 0)
  const canForward = useAppStore((state) => state.viewHistory.forward.length > 0)
  const goBack = useAppStore((state) => state.goBack)
  const goForward = useAppStore((state) => state.goForward)
  return (
    <div className={styles.arrows}>
      <button
        type="button"
        className={styles.arrow}
        onClick={goBack}
        disabled={!canBack}
        aria-label={t('menu.view.back')}
        {...hint(t('menu.view.back'), 'goBack', 'bottom')}
      >
        <ChevronLeft size={18} aria-hidden />
      </button>
      <button
        type="button"
        className={styles.arrow}
        onClick={goForward}
        disabled={!canForward}
        aria-label={t('menu.view.forward')}
        {...hint(t('menu.view.forward'), 'goForward', 'bottom')}
      >
        <ChevronRight size={18} aria-hidden />
      </button>
    </div>
  )
}
