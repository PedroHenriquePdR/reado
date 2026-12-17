import { useCallback, useMemo, useState } from 'react'
import { CheckCircle2, Hash, Inbox, UserRound } from 'lucide-react'
import type { CompletionCursor } from '@shared/api'
import type { CompletionRecord } from '@shared/types'
import { formatDateKey, parseDateKey } from '@shared/date'
import { activityRangeDays, type ActivityRange } from '../lib/activityView'
import { isCalendarDay } from '../lib/calendarGrid'
import { useClock } from '../lib/clock'
import { useReportPage } from '../lib/useReportPage'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { ReportDate, ReportProject, ReportStatus } from './ReportFilters'
import { ViewHistoryArrows } from './ViewHistoryArrows'
import report from './ActivityView.module.css'
import styles from './CompletedView.module.css'

const PAGE = 50

/** One row per occurrence, including completions outside the activity log.
 * History is read-only: a row must not reopen a completed task. */
export function CompletedView(): React.JSX.Element {
  const t = useT()
  const projects = useAppStore(state => state.projects)
  const week = useAppStore(state => state.settings.startOfWeek)
  const [project, setProject] = useState<string>()
  const [range, setRange] = useState<ActivityRange>('any')
  const today = formatDateKey(useClock())
  const { from, to } = activityRangeDays(range, today, week)
  const source = useCallback(async (before: CompletionCursor | null) => {
    const result = await window.rea.productivity.completions({
      projectId: project === 'inbox' ? null : project,
      since: from, until: to, limit: PAGE + 1, before: before ?? undefined
    })
    if (!result.ok) return result
    const items = result.data.slice(0, PAGE)
    const last = items.at(-1)
    const nextBefore = last && result.data.length > PAGE ? last.cursor : null
    return { ok: true as const, data: { items, nextBefore } }
  }, [project, from, to])
  const page = useReportPage(source)
  const groups = useMemo(() => {
    const byDay = new Map<string, CompletionRecord[]>()
    for (const item of page.items) {
      const day = isCalendarDay(item.completedDay) ? item.completedDay : ''
      const group = byDay.get(day)
      if (group) group.push(item)
      else byDay.set(day, [item])
    }
    return [...byDay]
  }, [page.items])

  const month = new Intl.DateTimeFormat(t.language, { month: 'short' })
  const weekday = new Intl.DateTimeFormat(t.language, { weekday: 'long' })
  const stamp = new Intl.DateTimeFormat(t.language, {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  })
  const names = useMemo(() => new Map(projects.map(item => [item.id, item.name])), [projects])
  const projectName = (id: string | null) =>
    id === null ? t('completedView.inbox') : names.get(id) ?? t('completedView.unavailable')

  function dayTitle(day: string): string {
    if (!day) return t('views.invalidDate')
    const date = parseDateKey(day)
    const name = weekday.format(date)
    const year = day.slice(0, 4) !== today.slice(0, 4) ? ' ' + day.slice(0, 4) : ''
    return month.format(date).replace('.', '') + ' ' + date.getDate() + year +
      ' · ' + name.charAt(0).toUpperCase() + name.slice(1)
  }

  function timeLabel(value: string): React.JSX.Element {
    const instant = new Date(value)
    if (!Number.isFinite(instant.getTime())) {
      return <span className={styles.time}>{t('views.invalidDate')}</span>
    }
    return <time className={styles.time} dateTime={value}>{stamp.format(instant).replace('.', '')}</time>
  }

  return (
    <div className={report.view}>
      <header className={report.topBar}><ViewHistoryArrows /></header>
      <div className={report.scroll}>
        <div className={report.content}>
          <header className={report.titleBlock}>
            <h1 className={report.title}>
              <CheckCircle2 size={24} className={report.titleIcon} aria-hidden />
              {t('completedView.title')}
            </h1>
            <div className={report.chips}>
              <ReportProject project={project} onChange={setProject} />
              <ReportDate value={range} onChange={setRange} />
            </div>
          </header>
          {!groups.length && !page.loading && !page.error &&
            <p className={styles.empty} role="status">{t('completedView.empty')}</p>}
          {groups.map(([day, list]) => {
            const title = dayTitle(day)
            return (
              <section key={day} className={styles.day} aria-label={title}>
                <h2 className={styles.dayTitle}>{title}<span className={styles.count}>{list.length}</span></h2>
                <ul className={styles.list}>
                  {list.map(item => (
                    <li key={item.id} className={styles.row}>
                      <span className={styles.avatar} aria-hidden>
                        <UserRound size={15} /><CheckCircle2 size={12} className={styles.check} />
                      </span>
                      <span className={report.sentence}>
                        {t('completedView.youCompleted')}
                        <span className={styles.chip} data-done title={item.content}>
                          <CheckCircle2 size={16} aria-hidden />
                          <span>{item.content}</span>
                        </span>
                      </span>
                      <span className={styles.project}>
                        <span>{projectName(item.projectId)}</span>
                        {item.projectId === null ? <Inbox size={12} aria-hidden /> : <Hash size={12} aria-hidden />}
                      </span>
                      {timeLabel(item.completedAt)}
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
          <ReportStatus {...page} />
        </div>
      </div>
    </div>
  )
}
