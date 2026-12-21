import { ViewHistoryArrows } from './ViewHistoryArrows'
import { Dialog } from './Dialog'
import { FocusReport } from './FocusReport'
import { useEffect, useId, useMemo, useState } from 'react'
import { BarChart3, Medal, Sparkles, Trophy, X } from 'lucide-react'
import { formatDateKey, parseDateKey } from '@shared/date'
import { KARMA_LEVELS, type Streak } from '@shared/goals'
import { colorVar } from '../lib/colors'
import { useClock } from '../lib/clock'
import { useT } from '../lib/useT'
import { buildGoalStats, EMPTY_PRODUCTIVITY } from '../lib/productivity'
import { useAppStore } from '../store/appStore'
import styles from './ProductivityView.module.css'

type Tab = 'daily' | 'weekly' | 'karma'

/**
 * Produtividade (plan E26), with the original dialog's content: the total
 * since the first completion, then Diário, Semanal and Karma, each with its
 * goal, streak and chart, and the way to the goals' settings.
 */
/** Productivity as the original's modal, over the current view (plan E69). */
export function ProductivityDialog(): React.JSX.Element | null {
  const t = useT()
  const open = useAppStore((state) => state.productivityOpen)
  const close = useAppStore((state) => state.closeProductivity)
  if (!open) return null
  return (
    <Dialog open onClose={close} label={t('productivity.title')} className={styles.dialog} overlayClassName={styles.backdrop}>
      <ProductivityView onClose={close} />
    </Dialog>
  )
}

export function ProductivityView({ onClose }: { onClose?: () => void } = {}): React.JSX.Element {
  const tasks = useAppStore((state) => state.tasks)
  const projects = useAppStore((state) => state.projects)
  const settings = useAppStore((state) => state.settings)
  const productivity = useAppStore((state) => state.productivity) ?? EMPTY_PRODUCTIVITY
  const loadProductivity = useAppStore((state) => state.loadProductivity)
  const setActiveView = useAppStore((state) => state.setActiveView)
  const openPreferences = useAppStore((state) => state.openPreferences)
  const now = useClock()
  const t = useT()
  const [tab, setTab] = useState<Tab>('daily')
  const tabsId = useId()
  const [report, setReport] = useState(false)

  // Keep the date cut-off in sync even if this window stays open overnight.
  const today = formatDateKey(now)
  useEffect(() => {
    void loadProductivity()
  }, [tasks, today, loadProductivity])
  useEffect(() => {
    if (!settings.karmaEnabled && tab === 'karma') setTab('daily')
  }, [settings.karmaEnabled, tab])

  const stats = useMemo(() => buildGoalStats(productivity, settings, now), [productivity, settings, now])
  const number = (value: number): string => value.toLocaleString(t.language)
  const shortDate = new Intl.DateTimeFormat(t.language, { day: 'numeric', month: 'short', year: 'numeric' })
  const weekday = new Intl.DateTimeFormat(t.language, { weekday: 'short' })
  const dayMonth = new Intl.DateTimeFormat(t.language, { day: 'numeric', month: 'short' })
  const date = (day: string): string => shortDate.format(parseDateKey(day)).replace(/\./g, '')
  // "Dom", "Sáb", as the original's labels.
  const dayName = (day: string): string => {
    const name = weekday.format(parseDateKey(day)).replace('.', '')
    return name.charAt(0).toUpperCase() + name.slice(1)
  }
  const projectColor = (id: string | null): string =>
    id === null ? 'var(--text-faint)' : colorVar(projects.find((project) => project.id === id)?.color ?? 'charcoal')
  const tabs: Tab[] = settings.karmaEnabled ? ['daily', 'weekly', 'karma'] : ['daily', 'weekly']

  const streakText = (streak: Streak, unit: 'day' | 'week'): React.JSX.Element => (
    <div className={styles.streak}>
      <p>
        {streak.current > 0
          ? t(unit === 'day' ? 'productivity.streakDaily' : 'productivity.streakWeekly', { count: streak.current })
          : t(unit === 'day' ? 'productivity.noStreakDaily' : 'productivity.noStreakWeekly')}
      </p>
      {streak.longest ? (
        <p className={styles.muted}>
          {t(unit === 'day' ? 'productivity.longestDaily' : 'productivity.longestWeekly', { count: streak.longest.length })}
          <br />({date(streak.longest.start)} - {date(streak.longest.end)})
        </p>
      ) : null}
    </div>
  )

  return (
    <div className={styles.view}>
      <header className={styles.header}>
        <div className={styles.titleWrap}>
          {onClose ? null : <ViewHistoryArrows />}
          {onClose ? null : (
            <span className={styles.titleIcon}>
              <BarChart3 size={20} />
            </span>
          )}
          <h1 className={styles.title}>{t('productivity.title')}</h1>
        </div>
        {onClose ? (
          <button type="button" className={styles.close} onClick={onClose} aria-label={t('productivity.close')}>
            <X size={18} aria-hidden />
          </button>
        ) : null}
      </header>

      <div className={styles.scroll}>
        <div className={styles.content}>
          <p className={styles.summary}>
            {productivity.firstDay
              ? t('productivity.since', { count: productivity.totalCompleted, date: date(productivity.firstDay) })
              : t('productivity.emptyTitle')}
            <br />
            <button type="button" className={styles.link} onClick={() => setActiveView({ type: 'completed' })}>
              {t('productivity.seeCompleted')}
            </button>
            {' · '}
            <button type="button" className={styles.link} onClick={() => setReport(value => !value)}>
              {report ? t('focusTime.goals') : t('focusTime.report')}
            </button>
          </p>

          {report ? <FocusReport today={today} /> : <>
          <div className={styles.tabs} role="tablist" aria-label={t('productivity.title')}>
            {tabs.map((value, index) => (
              <button
                key={value}
                type="button"
                role="tab"
                id={`${tabsId}-${value}`}
                aria-selected={tab === value}
                aria-controls={`${tabsId}-panel`}
                className={styles.tab}
                tabIndex={tab === value ? 0 : -1}
                onKeyDown={event => {
                  const { key } = event
                  const target = key === 'Home' ? 0 : key === 'End' ? tabs.length - 1
                    : key === 'ArrowRight' ? (index + 1) % tabs.length
                    : key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length : -1
                  if (target < 0) return
                  event.preventDefault()
                  setTab(tabs[target])
                  document.getElementById(`${tabsId}-${tabs[target]}`)?.focus()
                }}
                onClick={() => setTab(value)}
              >
                {t(`productivity.tabs.${value}` as never)}
              </button>
            ))}
          </div>

          <section className={styles.panel} role="tabpanel" id={`${tabsId}-panel`} aria-labelledby={`${tabsId}-${tab}`}>
            {tab === 'karma' ? (
              <>
                <GoalRing value={stats.karma.next ? 1 - stats.karma.remaining / (stats.karma.next - levelStart(stats.karma.points)) : 1} icon={<Sparkles size={28} />} />
                <p className={styles.goal}>
                  {t('productivity.karmaLevel', { level: t(`productivity.levels.${stats.karma.level}` as never), points: stats.karma.points })}
                </p>
                <p className={styles.muted}>
                  {stats.karma.next === null ? t('productivity.topLevel') : t('productivity.toNextLevel', { count: stats.karma.remaining })}
                </p>
                <details className={styles.levels}>
                  <summary className={styles.link}>{t('productivity.aboutLevels')}</summary>
                  <ul>
                    {KARMA_LEVELS.map(([level, min]) => (
                      <li key={level} data-current={level === stats.karma.level || undefined}>
                        <span>{t(`productivity.levels.${level}` as never)}</span>
                        <span>{number(min)}</span>
                      </li>
                    ))}
                  </ul>
                </details>
                <hr className={styles.divider} />
                <h2 className={styles.chartTitle}>{t('productivity.karmaTrend')}</h2>
                <KarmaTrend points={stats.karma.trend.map((point) => point.total)} labels={stats.karma.trend.map((point) => dayName(point.day))} />
              </>
            ) : (
              <>
                <GoalRing
                  value={(tab === 'daily' ? stats.daily : stats.weekly).goal > 0 ? (tab === 'daily' ? stats.daily : stats.weekly).done / (tab === 'daily' ? stats.daily : stats.weekly).goal : 0}
                  icon={tab === 'daily' ? <Medal size={28} /> : <Trophy size={28} />}
                />
                <p className={styles.goal}>
                  {(tab === 'daily' ? stats.daily : stats.weekly).goal > 0
                    ? t(tab === 'daily' ? 'productivity.dailyGoal' : 'productivity.weeklyGoal', {
                        done: (tab === 'daily' ? stats.daily : stats.weekly).done,
                        goal: (tab === 'daily' ? stats.daily : stats.weekly).goal
                      })
                    : t(tab === 'daily' ? 'productivity.dailyGoalOff' : 'productivity.weeklyGoalOff')}
                </p>
                <button type="button" className={styles.link} onClick={() => openPreferences('productivity')}>
                  {t('productivity.editGoal')}
                </button>
                <hr className={styles.divider} />
                {streakText(tab === 'daily' ? stats.daily.streak : stats.weekly.streak, tab === 'daily' ? 'day' : 'week')}
                <hr className={styles.divider} />
                <h2 className={styles.chartTitle}>{tab === 'daily' ? t('productivity.last7Title') : t('productivity.last4WeeksTitle')}</h2>
                <Bars
                  goal={tab === 'daily' ? stats.daily.goal : stats.weekly.goal}
                  rows={
                    tab === 'daily'
                      ? [...stats.last7].reverse().map((day) => ({
                          key: day.day,
                          label: dayName(day.day),
                          count: day.count,
                          parts: day.byProject.map((part) => ({ color: projectColor(part.projectId), count: part.count }))
                        }))
                      : [...stats.weeks].reverse().map((week) => ({
                          key: week.start,
                          label: `${dayMonth.format(parseDateKey(week.start)).replace('.', '')} - ${dayMonth.format(parseDateKey(week.end)).replace('.', '')}`,
                          count: week.count,
                          parts: week.byProject.map((part) => ({ color: projectColor(part.projectId), count: part.count }))
                        }))
                  }
                />
              </>
            )}
          </section>

          <button type="button" className={styles.footerLink} onClick={() => openPreferences('productivity')}>
            {settings.karmaEnabled ? t('productivity.goalsAndKarma') : t('productivity.goalsSettings')}
          </button>
          </>}
        </div>
      </div>
    </div>
  )
}

function levelStart(points: number): number {
  let start = 0
  for (const [, min] of KARMA_LEVELS) if (points >= min) start = min
  return start
}

/** The original's ring: the goal's progress around the icon. */
function GoalRing({ value, icon }: { value: number; icon: React.ReactNode }): React.JSX.Element {
  const radius = 34
  const circumference = 2 * Math.PI * radius
  const done = Math.max(0, Math.min(1, value))
  return (
    <div className={styles.ring} data-full={done >= 1 || undefined}>
      <svg width="80" height="80" viewBox="0 0 80 80" aria-hidden>
        <circle cx="40" cy="40" r={radius} className={styles.ringTrack} />
        <circle
          cx="40"
          cy="40"
          r={radius}
          className={styles.ringValue}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - done)}
          transform="rotate(-90 40 40)"
        />
      </svg>
      <span className={styles.ringIcon}>{icon}</span>
    </div>
  )
}

/** Horizontal bars, one per day or week, split by project, with the goal line. */
function Bars({
  rows,
  goal
}: {
  rows: Array<{ key: string; label: string; count: number; parts: Array<{ color: string; count: number }> }>
  goal: number
}): React.JSX.Element {
  const max = Math.max(1, goal, ...rows.map((row) => row.count))
  return (
    <div className={styles.bars}>
      {goal > 0 ? <span className={styles.goalLine} style={{ left: `calc(${(goal / max) * 100}% * 0.8 + 20%)` }} aria-hidden /> : null}
      {rows.map((row) => (
        <div key={row.key} className={styles.barRow} data-bar={row.key}>
          <span className={styles.barLabel}>
            {row.label} <b>{row.count}</b>
          </span>
          <span className={styles.barTrack}>
            {row.parts.map((part, index) => (
              <span key={index} className={styles.barPart} style={{ width: `${(part.count / max) * 100}%`, background: part.color }} />
            ))}
          </span>
        </div>
      ))}
    </div>
  )
}

/** "Tendência do Karma": the total at the end of each of the last 7 days. */
function KarmaTrend({ points, labels }: { points: number[]; labels: string[] }): React.JSX.Element {
  const width = 400
  const height = 70
  const min = Math.min(...points)
  const span = Math.max(1, Math.max(...points) - min)
  const coords = points.map((value, index) => [
    (index / Math.max(1, points.length - 1)) * width,
    height - ((value - min) / span) * (height - 8) - 4
  ])
  const line = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  return (
    <div className={styles.trend}>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden>
        <polygon points={`0,${height} ${line} ${width},${height}`} className={styles.trendArea} />
        <polyline points={line} className={styles.trendLine} />
      </svg>
      <div className={styles.trendLabels}>
        {labels.map((label, index) => (
          <span key={index}>{label}</span>
        ))}
      </div>
    </div>
  )
}
