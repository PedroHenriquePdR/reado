import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Flag } from 'lucide-react'
import type { PriorityReview } from '@shared/types'
import { useFocusTrap } from '../lib/useFocusTrap'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import styles from './PriorityReviewDialog.module.css'

interface PriorityReviewDialogProps {
  open: boolean
  onClose: () => void
  /** Runs the manual backup export of the Preferences dialog. */
  onExportBackup: () => void
  backupBusy: boolean
}

/**
 * Optional assistant for tasks that are P1 only because of the old default
 * (plan E29.3). It lists, the user unchecks what was P1 on purpose, and the
 * rest becomes P4 in one undo step. Nothing changes until the user confirms.
 */
export function PriorityReviewDialog({
  open,
  onClose,
  onExportBackup,
  backupBusy
}: PriorityReviewDialogProps): React.JSX.Element | null {
  const t = useT()
  const projects = useAppStore((state) => state.projects)
  const resetPriorities = useAppStore((state) => state.resetPriorities)
  const [review, setReview] = useState<PriorityReview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const titleId = useId()
  const introId = useId()
  useFocusTrap(open, dialogRef)

  useEffect(() => {
    if (!open) return
    let active = true
    setReview(null)
    setError(null)
    void window.rea.tasks.priorityReview().then((result) => {
      if (!active) return
      if (result.ok) {
        setReview(result.data)
        setSelected(new Set(result.data.candidates.map((task) => task.id)))
      } else {
        setError(result.error)
      }
    })
    return () => {
      active = false
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [open, onClose])

  const projectNames = useMemo(
    () => new Map(projects.map((project) => [project.id, project.name])),
    [projects]
  )

  if (!open) return null

  const candidates = review?.candidates ?? []
  const toggle = (id: string): void => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const convert = async (): Promise<void> => {
    if (selected.size === 0) return
    setBusy(true)
    const done = await resetPriorities([...selected])
    setBusy(false)
    if (done) onClose()
  }

  return createPortal(
    <div className={styles.overlay} onMouseDown={onClose}>
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={introId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className={styles.header}>
          <span className={styles.icon} aria-hidden="true">
            <Flag size={16} />
          </span>
          <h2 id={titleId} className={styles.title}>
            {t('priorityReview.title')}
          </h2>
        </div>
        <p id={introId} className={styles.text}>
          {t('priorityReview.intro')}
        </p>
        {review && review.historyEntries === 0 ? (
          <p className={styles.text}>{t('priorityReview.noHistory')}</p>
        ) : null}
        <div className={styles.backup}>
          <span>{t('priorityReview.backupHint')}</span>
          <button
            type="button"
            className={styles.secondary}
            onClick={onExportBackup}
            disabled={backupBusy}
          >
            {t('priorityReview.exportBackup')}
          </button>
        </div>

        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : !review ? (
          <p className={styles.text}>{t('priorityReview.loading')}</p>
        ) : candidates.length === 0 ? (
          <p className={styles.empty}>{t('priorityReview.empty')}</p>
        ) : (
          <>
            <div className={styles.toolbar}>
              <span className={styles.count} aria-live="polite">
                {t('priorityReview.selected', { count: selected.size, total: candidates.length })}
              </span>
              <button
                type="button"
                className={styles.link}
                onClick={() => setSelected(new Set(candidates.map((task) => task.id)))}
              >
                {t('priorityReview.selectAll')}
              </button>
              <button type="button" className={styles.link} onClick={() => setSelected(new Set())}>
                {t('priorityReview.selectNone')}
              </button>
            </div>
            <ul className={styles.list}>
              {candidates.map((task) => (
                <li key={task.id}>
                  <label className={styles.item}>
                    <input
                      type="checkbox"
                      checked={selected.has(task.id)}
                      onChange={() => toggle(task.id)}
                    />
                    <span className={styles.content}>{task.content}</span>
                    <span className={styles.project}>
                      {task.projectId
                        ? (projectNames.get(task.projectId) ?? '')
                        : t('priorityReview.inbox')}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}

        <div className={styles.actions}>
          <button type="button" className={styles.cancel} onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className={styles.confirm}
            onClick={() => void convert()}
            disabled={busy || selected.size === 0 || candidates.length === 0}
          >
            {t('priorityReview.convert', { count: selected.size })}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
