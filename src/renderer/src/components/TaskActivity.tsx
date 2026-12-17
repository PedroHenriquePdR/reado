import { useEffect, useState } from 'react'
import { Activity, ChevronDown, ChevronRight } from 'lucide-react'
import type { ActivityEvent } from '@shared/types'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { EventIcon, EventSentence, useEventLabel } from './ActivityView'
import panel from './TaskDetailPanel.module.css'
import styles from './TaskActivity.module.css'

/**
 * The task's history in its panel (plan E25e): its own events and its
 * comments', newest first. Closed by default; it loads when opened.
 */
export function TaskActivity({ taskId }: { taskId: string }): React.JSX.Element {
  const t = useT()
  const eventLabel = useEventLabel()
  const historySeq = useAppStore((state) => state.history.undoSeq)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<ActivityEvent[]>([])

  useEffect(() => {
    if (!open) return
    let cancelled = false
    void window.rea.activity.list({ taskId, limit: 50 }).then((result) => {
      if (!cancelled && result.ok) setItems(result.data.items)
    })
    return () => {
      cancelled = true
    }
  }, [open, taskId, historySeq])

  const stamp = new Intl.DateTimeFormat(t.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  return (
    <section className={panel.comments} aria-label={t('activity.taskHistory')}>
      <button type="button" className={styles.toggle} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {open ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}
        <Activity size={14} aria-hidden />
        <span>{t('activity.taskHistory')}</span>
      </button>
      {open ? (
        <ul className={styles.list}>
          {items.map((item) => (
            <li key={item.id} className={styles.row} data-activity={`${item.objectType}:${item.eventType}`}>
              <EventIcon type={item.eventType} />
              <EventSentence item={item} label={eventLabel(item)} />
              <time className={styles.time} dateTime={item.eventDate}>
                {stamp.format(new Date(item.eventDate)).replace('.', '')}
              </time>
            </li>
          ))}
          {items.length === 0 ? <li className={styles.empty}>{t('activity.empty')}</li> : null}
        </ul>
      ) : null}
    </section>
  )
}
