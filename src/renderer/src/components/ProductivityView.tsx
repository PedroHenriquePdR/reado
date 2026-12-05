import { useEffect, useMemo } from 'react'
import clsx from 'clsx'
import { BarChart3, CheckCircle2, Flame, Star, TrendingUp } from 'lucide-react'
import { formatDateKey } from '@shared/date'
import { colorHex, PRIORITY_COLORS } from '../lib/colors'
import { formatClock, formatGroupTitle } from '../lib/format'
import { useClock } from '../lib/clock'
import { useT } from '../lib/useT'
import { buildKarmaStats, EMPTY_PRODUCTIVITY, groupCompletedByDay } from '../lib/productivity'
import { useAppStore } from '../store/appStore'
import styles from './ProductivityView.module.css'

export function ProductivityView(): React.JSX.Element {
  const tasks = useAppStore((state) => state.tasks)
  const projects = useAppStore((state) => state.projects)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const openTask = useAppStore((state) => state.openTask)
  const productivity = useAppStore((state) => state.productivity) ?? EMPTY_PRODUCTIVITY
  const loadProductivity = useAppStore((state) => state.loadProductivity)
  const now = useClock()
  const t = useT()
  const number = (value: number): string => value.toLocaleString(t.language)

  // The completions log lives in the database: reload when tasks change.
  useEffect(() => {
    void loadProductivity()
  }, [tasks, loadProductivity])

  const stats = useMemo(
    () => buildKarmaStats(productivity, now, t.language),
    [productivity, now, t.language]
  )
  const history = useMemo(
    () => groupCompletedByDay(productivity.recent, 30, now),
    [productivity, now]
  )
  const todayKey = formatDateKey(now)
  const maxDaily = Math.max(1, ...stats.daily.map((day) => day.count))
  const projectsById = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects]
  )

  return (
    <div className={styles.view}>
      <header className={styles.header}>
        <div className={styles.titleWrap}>
          <span className={styles.titleIcon}>
            <BarChart3 size={20} />
          </span>
          <h1 className={styles.title}>{t('productivity.title')}</h1>
        </div>
        <span className={styles.subtitle}>{t('productivity.subtitle')}</span>
      </header>

      <div className={styles.scroll}>
        <div className={styles.content}>
          <div className={styles.cards}>
            <StatCard
              icon={<Star size={17} />}
              label={t('productivity.karma')}
              value={number(stats.points)}
              hint={t('productivity.points')}
              accent
            />
            <StatCard
              icon={<CheckCircle2 size={17} />}
              label={t('productivity.completed')}
              value={number(stats.totalCompleted)}
              hint={t('productivity.inTotal')}
            />
            <StatCard
              icon={<TrendingUp size={17} />}
              label={t('productivity.last7DaysLabel')}
              value={number(stats.completedWeek)}
              hint={t('productivity.last7DaysHint')}
            />
            <StatCard
              icon={<Flame size={17} />}
              label={t('productivity.streak')}
              value={number(stats.streak)}
              hint={t('productivity.streakDays', { count: stats.streak })}
            />
          </div>

          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>{t('productivity.chartTitle')}</h2>
              <span className={styles.panelHint}>
                {t('productivity.completions', { count: stats.completedWeek })}
              </span>
            </div>
            <div className={styles.chart}>
              {stats.daily.map((day) => (
                <div key={day.dateKey} className={styles.chartColumn}>
                  <div className={styles.chartTrack}>
                    <div
                      className={clsx(
                        styles.chartBar,
                        day.dateKey === todayKey && styles.chartBarToday
                      )}
                      style={{
                        height: `${Math.max(4, (day.count / maxDaily) * 100)}%`
                      }}
                      title={t('productivity.completions', { count: day.count })}
                    />
                  </div>
                  <span className={styles.chartLabel}>{day.label}</span>
                  <span className={styles.chartCount}>{day.count}</span>
                </div>
              ))}
            </div>
          </section>

          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>{t('productivity.history')}</h2>
              <span className={styles.panelHint}>{t('productivity.last30Days')}</span>
            </div>

            {history.length === 0 ? (
              <div className={styles.empty}>
                <CheckCircle2 size={30} strokeWidth={1.7} />
                <span>{t('productivity.emptyTitle')}</span>
                <small>{t('productivity.emptyHint')}</small>
              </div>
            ) : (
              history.map((group) => (
                <div key={group.dateKey} className={styles.historyGroup}>
                  <div className={styles.historyDate}>
                    {formatGroupTitle(group.dateKey, todayKey)}
                  </div>
                  {group.items.map((record) => {
                    const project = record.projectId
                      ? projectsById.get(record.projectId)
                      : undefined
                    return (
                      <button
                        key={record.id}
                        className={styles.historyRow}
                        onClick={() => openTask(record.taskId)}
                      >
                        <CheckCircle2 size={14} className={styles.historyCheck} />
                        <span className={styles.historyContent}>{record.content}</span>
                        {project ? (
                          <span className={styles.historyProject}>
                            <span
                              className={styles.projectDot}
                              style={{ background: colorHex(project.color) }}
                            />
                            {project.name}
                          </span>
                        ) : (
                          <span className={styles.historyProject}>{t('productivity.inbox')}</span>
                        )}
                        {record.priority < 4 ? (
                          <span
                            className={styles.priorityDot}
                            style={{ background: PRIORITY_COLORS[record.priority] }}
                            title={t('productivity.priority', { priority: record.priority })}
                          />
                        ) : null}
                        <span className={styles.historyTime}>
                          {formatClock(new Date(record.completedAt), timeFormat)}
                        </span>
                      </button>
                    )
                  })}
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

function StatCard({
  icon,
  label,
  value,
  hint,
  accent = false
}: {
  icon: React.ReactNode
  label: string
  value: string
  hint: string
  accent?: boolean
}): React.JSX.Element {
  return (
    <div className={clsx(styles.statCard, accent && styles.statCardAccent)}>
      <div className={styles.statTop}>
        <span className={styles.statIcon}>{icon}</span>
        <span className={styles.statLabel}>{label}</span>
      </div>
      <div className={styles.statValue}>{value}</div>
      <div className={styles.statHint}>{hint}</div>
    </div>
  )
}
