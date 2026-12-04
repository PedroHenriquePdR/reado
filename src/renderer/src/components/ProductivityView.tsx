import { useMemo } from 'react'
import clsx from 'clsx'
import { BarChart3, CheckCircle2, Flame, Star, TrendingUp } from 'lucide-react'
import { formatDateKey } from '@shared/date'
import { colorHex, PRIORITY_COLORS } from '../lib/colors'
import { formatClock, formatGroupTitle } from '../lib/format'
import { useNow } from '../lib/hooks'
import { buildKarmaStats, groupCompletedByDay } from '../lib/productivity'
import { useAppStore } from '../store/appStore'
import styles from './ProductivityView.module.css'

export function ProductivityView(): React.JSX.Element {
  const tasks = useAppStore((state) => state.tasks)
  const projects = useAppStore((state) => state.projects)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const openTask = useAppStore((state) => state.openTask)
  const now = useNow()

  const stats = useMemo(() => buildKarmaStats(tasks, now), [tasks, now])
  const history = useMemo(() => groupCompletedByDay(tasks, 30, now), [tasks, now])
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
          <h1 className={styles.title}>Produtividade</h1>
        </div>
        <span className={styles.subtitle}>Seu progresso local, sem enviar dados para a nuvem</span>
      </header>

      <div className={styles.scroll}>
        <div className={styles.content}>
          <div className={styles.cards}>
            <StatCard
              icon={<Star size={17} />}
              label="Karma"
              value={stats.points.toLocaleString('pt-BR')}
              hint="pontos"
              accent
            />
            <StatCard
              icon={<CheckCircle2 size={17} />}
              label="Concluídas"
              value={stats.totalCompleted.toLocaleString('pt-BR')}
              hint="no total"
            />
            <StatCard
              icon={<TrendingUp size={17} />}
              label="Esta semana"
              value={stats.completedWeek.toLocaleString('pt-BR')}
              hint="últimos 7 dias"
            />
            <StatCard
              icon={<Flame size={17} />}
              label="Sequência"
              value={String(stats.streak)}
              hint={stats.streak === 1 ? 'dia seguido' : 'dias seguidos'}
            />
          </div>

          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>Últimos 7 dias</h2>
              <span className={styles.panelHint}>{stats.completedWeek} conclusões</span>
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
                      title={`${day.count} conclusão(ões)`}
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
              <h2 className={styles.panelTitle}>Histórico</h2>
              <span className={styles.panelHint}>últimos 30 dias</span>
            </div>

            {history.length === 0 ? (
              <div className={styles.empty}>
                <CheckCircle2 size={30} strokeWidth={1.7} />
                <span>Nenhuma tarefa concluída ainda.</span>
                <small>Conclua tarefas para acompanhar seu histórico e karma.</small>
              </div>
            ) : (
              history.map((group) => (
                <div key={group.dateKey} className={styles.historyGroup}>
                  <div className={styles.historyDate}>
                    {formatGroupTitle(group.dateKey, todayKey)}
                  </div>
                  {group.tasks.map((task) => {
                    const project = task.projectId
                      ? projectsById.get(task.projectId)
                      : undefined
                    return (
                      <button
                        key={task.id}
                        className={styles.historyRow}
                        onClick={() => openTask(task.id)}
                      >
                        <CheckCircle2 size={14} className={styles.historyCheck} />
                        <span className={styles.historyContent}>{task.content}</span>
                        {project ? (
                          <span className={styles.historyProject}>
                            <span
                              className={styles.projectDot}
                              style={{ background: colorHex(project.color) }}
                            />
                            {project.name}
                          </span>
                        ) : (
                          <span className={styles.historyProject}>Caixa de entrada</span>
                        )}
                        {task.priority < 4 ? (
                          <span
                            className={styles.priorityDot}
                            style={{ background: PRIORITY_COLORS[task.priority] }}
                            title={`Prioridade ${task.priority}`}
                          />
                        ) : null}
                        <span className={styles.historyTime}>
                          {task.completedAt
                            ? formatClock(new Date(task.completedAt), timeFormat)
                            : ''}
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
