import { useId } from 'react'
import { AlertTriangle } from 'lucide-react'
import {
  describeTodoistSkipped,
  describeTodoistSummary,
  describeTodoistWarning,
  type TodoistImportSummary
} from '@shared/todoist-import'
import { useT } from '../lib/useT'
import { Dialog } from './Dialog'
import styles from './TodoistReportDialog.module.css'

interface TodoistReportDialogProps {
  /** The import's result; the dialog shows while there is one. */
  summary: TodoistImportSummary | null
  onClose: () => void
}

/**
 * What a Todoist import left out and why (plan E35a): completed, deleted
 * and archived records, dates or repeats it could not read. It only opens
 * when there is something to say; otherwise a toast is enough.
 */
export function TodoistReportDialog({ summary, onClose }: TodoistReportDialogProps): React.JSX.Element | null {
  const t = useT()
  const titleId = useId()
  const introId = useId()
  if (!summary) return null

  const skipped = describeTodoistSkipped(summary.skipped, t)
  return (
    <Dialog
      open
      onClose={onClose}
      labelledBy={titleId}
      describedBy={introId}
      overlayClassName={styles.overlay}
      className={styles.dialog}
    >
      <div className={styles.header}>
        <span className={styles.icon} aria-hidden="true">
          <AlertTriangle size={16} />
        </span>
        <h2 id={titleId} className={styles.title}>
          {t('todoistImport.reportTitle')}
        </h2>
      </div>
      <p id={introId} className={styles.text}>
        {describeTodoistSummary(summary, t)}
      </p>
      {skipped.length > 0 ? (
        <ul className={styles.list}>
          {skipped.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
      {summary.warnings.length > 0 ? (
        <>
          <h3 className={styles.subtitle}>
            {t('todoistImport.reportWarnings', { count: summary.warnings.length })}
          </h3>
          <ul className={styles.warnings}>
            {summary.warnings.map((warning, index) => (
              <li key={index}>{describeTodoistWarning(warning, t)}</li>
            ))}
          </ul>
        </>
      ) : null}
      <div className={styles.actions}>
        <button type="button" className={styles.confirm} onClick={onClose}>
          {t('todoistImport.close')}
        </button>
      </div>
    </Dialog>
  )
}
