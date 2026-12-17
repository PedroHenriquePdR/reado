import { useCallback, useState } from 'react'
import { Activity, ChevronDown, ChevronRight, UserRound } from 'lucide-react'
import type { Comment } from '@shared/types'
import { parseDateKey } from '@shared/date'
import { groupActivityByDay } from '../lib/activityView'
import { useReportPage } from '../lib/useReportPage'
import { useT } from '../lib/useT'
import { EventIcon, EventSentence, useEventLabel } from './ActivityView'
import { ReportStatus } from './ReportFilters'
import completed from './CompletedView.module.css'
import panel from './TaskDetailPanel.module.css'
import styles from './TaskActivity.module.css'

type ActivityTarget = { taskId: string; projectId?: never; revision: Comment[] } |
  { projectId: string | null; taskId?: never; revision?: never }

/** A new tab visit starts a fresh page, including after a non-undoable post. */
export function CommentActivity({ taskId, projectId, revision }: ActivityTarget): React.JSX.Element {
  const t = useT()
  const eventLabel = useEventLabel()
  const source = useCallback((before: number | null) => window.rea.activity.list({
    ...(taskId ? { taskId } : { projectId: projectId ?? 'inbox' }),
    limit: 50, before: before ?? undefined
  }), [taskId, projectId, revision])
  const page = useReportPage(source)
  const stamp = new Intl.DateTimeFormat(t.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  const day = new Intl.DateTimeFormat(t.language, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })
  return <>
    {!page.items.length && !page.error && !page.loading && <p role="status" className={styles.empty}>{t('activity.empty')}</p>}
    {groupActivityByDay(page.items).map(group => (
      <section key={group.day} className={taskId ? undefined : completed.day}>
        {!taskId && <h3 className={`${completed.dayTitle} ${styles.day}`}>{day.format(parseDateKey(group.day))}</h3>}
        <ul className={taskId ? styles.list : completed.list}>
          {group.items.map(item => (
            <li key={item.id} className={taskId ? styles.row : completed.row} data-activity={`${item.objectType}:${item.eventType}`}>
              {taskId ? <EventIcon type={item.eventType} /> : <span className={completed.avatar} aria-hidden>
                <UserRound size={15} /><EventIcon type={item.eventType} />
              </span>}
              <EventSentence item={item} label={eventLabel(item)} />
              <time className={taskId ? styles.time : completed.time} dateTime={item.eventDate}>
                {stamp.format(new Date(item.eventDate)).replace('.', '')}
              </time>
            </li>
          ))}
        </ul>
      </section>
    ))}
    <ReportStatus {...page} />
  </>
}

/** Load the history only when the section is expanded. */
export function TaskActivity({ taskId, revision }: { taskId: string; revision: Comment[] }): React.JSX.Element {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <section className={panel.comments} aria-label={t('activity.taskHistory')}>
      <button type="button" className={styles.toggle} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {open ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}
        <Activity size={14} aria-hidden />
        <span>{t('activity.taskHistory')}</span>
      </button>
      {open && <CommentActivity key={taskId} taskId={taskId} revision={revision} />}
    </section>
  )
}
