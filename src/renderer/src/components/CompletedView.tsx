import { ViewHistoryArrows } from './ViewHistoryArrows'
import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Hash, Inbox } from 'lucide-react'
import { addDays, formatDateKey, parseDateKey } from '@shared/date'
import type { CompletionRecord } from '@shared/types'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import styles from './CompletedView.module.css'

type DateRange = 'any' | 'today' | 'last7' | 'last30'

/**
 * "Concluídas" (plan E44f, `g c`), as the original's completed tasks report:
 * one row per completion, grouped by day, newest first, with filters by
 * project and date. A completion is history: it is not reopened here.
 */
export function CompletedView(): React.JSX.Element {
  const t = useT()
  const projects = useAppStore((state) => state.projects)
  const notify = useAppStore((state) => state.notify)
  const historySeq = useAppStore((state) => state.history.undoSeq)
  const [project, setProject] = useState<string>('all')
  const [range, setRange] = useState<DateRange>('any')
  const [items, setItems] = useState<CompletionRecord[]>([])

  useEffect(() => {
    const days = range === 'today' ? 0 : range === 'last7' ? 6 : range === 'last30' ? 29 : null
    const since = days === null ? undefined : formatDateKey(addDays(new Date(), -days))
    const projectId = project === 'all' ? undefined : project === 'inbox' ? null : project
    let cancelled = false
    void window.rea.productivity.completions({ ...(projectId !== undefined ? { projectId } : {}), ...(since ? { since } : {}) }).then((result) => {
      if (cancelled) return
      if (result.ok) setItems(result.data)
      else notify(result.error)
    })
    return () => {
      cancelled = true
    }
  }, [project, range, historySeq, notify])

  const days = useMemo(() => {
    const byDay = new Map<string, CompletionRecord[]>()
    for (const item of items) byDay.set(item.completedDay, [...(byDay.get(item.completedDay) ?? []), item])
    return [...byDay.entries()]
  }, [items])

  const dayTitle = new Intl.DateTimeFormat(t.language, { day: 'numeric', month: 'short' })
  const weekday = new Intl.DateTimeFormat(t.language, { weekday: 'long' })
  const stamp = new Intl.DateTimeFormat(t.language, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  const projectName = (id: string | null): string =>
    id === null ? t('completedView.inbox') : (projects.find((item) => item.id === id)?.name ?? '')

  return (
    <div className={styles.view}>
      <header className={styles.header}>
        <ViewHistoryArrows />
        <h1 className={styles.title}>
          <CheckCircle2 size={22} aria-hidden />
          {t('completedView.title')}
        </h1>
        <div className={styles.filters}>
          <select aria-label={t('completedView.projectFilter')} value={project} onChange={(event) => setProject(event.target.value)}>
            <option value="all">{t('completedView.allProjects')}</option>
            <option value="inbox">{t('completedView.inbox')}</option>
            {projects
              .filter((item) => !item.archivedAt)
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
          </select>
          <select aria-label={t('completedView.dateFilter')} value={range} onChange={(event) => setRange(event.target.value as DateRange)}>
            <option value="any">{t('completedView.anyDate')}</option>
            <option value="today">{t('completedView.today')}</option>
            <option value="last7">{t('completedView.last7')}</option>
            <option value="last30">{t('completedView.last30')}</option>
          </select>
        </div>
      </header>

      {days.length === 0 ? <p className={styles.empty}>{t('completedView.empty')}</p> : null}
      {days.map(([day, list]) => {
        const date = parseDateKey(day)
        const weekdayName = weekday.format(date)
        return (
          <section key={day} className={styles.day} aria-label={`${dayTitle.format(date)} · ${weekdayName}`}>
            <h2 className={styles.dayTitle}>
              {dayTitle.format(date).replace('.', '')} · {weekdayName.charAt(0).toUpperCase() + weekdayName.slice(1)}
              <span className={styles.count}>{list.length}</span>
            </h2>
            <ul className={styles.list}>
              {list.map((item) => (
                <li key={item.id} className={styles.row}>
                  <CheckCircle2 size={18} className={styles.check} aria-hidden />
                  <span className={styles.who}>{t('completedView.youCompleted')}</span>
                  <span className={styles.chip}>{item.content}</span>
                  <span className={styles.project}>
                    {projectName(item.projectId)}
                    {item.projectId === null ? <Inbox size={12} aria-hidden /> : <Hash size={12} aria-hidden />}
                  </span>
                  <time className={styles.time} dateTime={item.completedAt}>
                    {stamp.format(new Date(item.completedAt)).replace('.', '')}
                  </time>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
