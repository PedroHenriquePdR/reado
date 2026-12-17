import { ViewHistoryArrows } from './ViewHistoryArrows'
import { useCallback, useMemo, useRef, useState } from 'react'
import { Activity, Archive, ArchiveRestore, Check, CheckCircle2, ChevronDown, CircleArrowRight, Download, ExternalLink, Hash, Inbox, Link2, MoreHorizontal, MinusCircle, PlusCircle, RefreshCw, TrendingUp, UserRound, X, XCircle } from 'lucide-react'
import { normalizeText } from '@shared/text'
import { useReportPage } from '../lib/useReportPage'
import { useClock } from '../lib/clock'
import { ReportDate, ReportProject, ReportStatus } from './ReportFilters'
import { formatDateKey, parseDateKey } from '@shared/date'
import type { ActivityEvent, ActivityEventType, ActivityKind } from '@shared/types'
import { ACTIVITY_FILTER_GROUPS, ACTIVITY_PRESETS, activityRangeDays, activityMarkdown, groupActivityByDay, presetOf, type ActivityRange } from '../lib/activityView'
import { colorVar } from '../lib/colors'
import { useT } from '../lib/useT'
import { activityTarget } from '../lib/commandActions'
import { useAppStore } from '../store/appStore'
import { Menu } from './Menu'
import { Popover } from './Popover'
import completed from './CompletedView.module.css'
import styles from './ActivityView.module.css'

type DateRange = ActivityRange

const PAGE = 50

/** The small mark of each event, as the original's colored badge. */
const EVENT_ICONS: Record<ActivityEventType, { icon: typeof Activity; tone: string }> = {
  added: { icon: PlusCircle, tone: 'green' },
  updated: { icon: RefreshCw, tone: 'blue' },
  completed: { icon: CheckCircle2, tone: 'green' },
  uncompleted: { icon: XCircle, tone: 'grey' },
  deleted: { icon: MinusCircle, tone: 'red' },
  moved: { icon: CircleArrowRight, tone: 'blue' },
  archived: { icon: Archive, tone: 'grey' },
  unarchived: { icon: ArchiveRestore, tone: 'grey' }
}

export function EventIcon({ type }: { type: ActivityEventType }): React.JSX.Element {
  const { icon: Icon, tone } = EVENT_ICONS[type]
  return <Icon size={16} className={styles.eventIcon} data-tone={tone} aria-hidden />
}

/** Resolve comment targets once per snapshot, even for large exports. */
export function useEventLabel(): (item: ActivityEvent) => string {
  const t = useT()
  const tasks = useAppStore(state => state.tasks)
  const projects = useAppStore(state => state.projects)
  return useMemo(() => {
    const taskNames = new Map(tasks.map(task => [task.id, task.content]))
    const projectNames = new Map(projects.map(project => [project.id, project.name]))
    return (item: ActivityEvent) => {
      if (item.objectType !== 'comment') return item.title
      if (item.taskId) return taskNames.get(item.taskId) ?? t('completedView.unavailableTask')
      if (item.projectId) return projectNames.get(item.projectId) ?? t('completedView.unavailable')
      return t('completedView.inbox')
    }
  }, [tasks, projects, t])
}

/** The event's sentence with the same destination used by Markdown. */
export function EventSentence({ item, label }: { item: ActivityEvent; label: string }): React.JSX.Element {
  const t = useT()
  const [before, after = ''] = t(`activity.phrases.${item.objectType}.${item.eventType}` as never).split('{item}')
  const done = item.objectType === 'task' && item.eventType === 'completed'
  return (
    <span className={styles.sentence}>
      {before}
      <span className={completed.chip} data-done={done || undefined}>
        {/* As the original (plan E80): a completed task's chip starts with a check. */}
        {done ? <CheckCircle2 size={16} aria-hidden className={styles.chipCheck} /> : null}
        <span title={label}>{label}</span>
      </span>
      {after}
    </span>
  )
}

/**
 * "Atividade" (plan E25e), laid out as the original's activity report:
 * events by day, newest first, filters by project, action and date, a page
 * at a time, and "Exportar" to Markdown.
 */
export function ActivityView({ projectId }: { projectId?: string }): React.JSX.Element {
  const t = useT()
  const eventLabel = useEventLabel()
  const setActiveView = useAppStore((state) => state.setActiveView)
  const projects = useAppStore((state) => state.projects)
  const projectIndex = useMemo(() => new Map(projects.map(project => [project.id, project])), [projects])
  const projectColor = (id: string): string | undefined => {
    const project = projectIndex.get(id)
    return project ? colorVar(project.color) : undefined
  }
  const notify = useAppStore((state) => state.notify)
  const today = formatDateKey(useClock())
  const week = useAppStore(state => state.settings.startOfWeek)
  const setActivityProject = useAppStore((state) => state.setActivityProject)
  const [range, setRange] = useState<DateRange>('any')
  const [kinds, setKinds] = useState<ActivityKind[]>([])
  const [actionsOpen, setActionsOpen] = useState(false)
  const [actionQuery, setActionQuery] = useState('')
  const actionsRef = useRef<HTMLButtonElement | null>(null)
  const reportRef = useRef<HTMLButtonElement | null>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLButtonElement>(null)
  const copyLink = useAppStore((state) => state.copyLink)
  const { from, to } = activityRangeDays(range, today, week)
  const source = useCallback((before: number | null, limit = PAGE) =>
    window.rea.activity.list({
      projectId, kinds: kinds.length ? kinds : undefined, from, to,
      limit, before: before ?? undefined
    }), [projectId, from, to, kinds])
  const page = useReportPage(source)
  const days = useMemo(() => groupActivityByDay(page.items), [page.items])
  const [exporting, setExporting] = useState(false)
  const exportLock = useRef(false)
  const notifyFailure = t('completedView.failed')
  const match = (kind: ActivityKind) => normalizeText(kindLabel(kind)).includes(normalizeText(actionQuery))
  const monthShort = new Intl.DateTimeFormat(t.language, { month: 'short' })
  const weekday = new Intl.DateTimeFormat(t.language, { weekday: 'long' })
  const clock = new Intl.DateTimeFormat(t.language, { hour: '2-digit', minute: '2-digit' })
  const projectName = (id: string | null): string =>
    id === null ? t('completedView.inbox') : (projectIndex.get(id)?.name ?? t('completedView.unavailable'))
  // As the original: the month first ("dez 7 · Segunda-feira"), the year
  // only outside the current one (plan E56).
  const dayLabel = (day: string): string => {
    const date = parseDateKey(day)
    const name = weekday.format(date)
    const year = date.getFullYear() !== new Date().getFullYear() ? ` ${date.getFullYear()}` : ''
    return `${monthShort.format(date).replace('.', '')} ${date.getDate()}${year} · ${name.charAt(0).toUpperCase()}${name.slice(1)}`
  }
  // As the original: "fev 9 2026 16:21" (plan E58).
  const eventStamp = (iso: string): string => {
    const date = new Date(iso)
    return `${monthShort.format(date).replace('.', '')} ${date.getDate()} ${date.getFullYear()} ${clock.format(date)}`
  }
  const kindLabel = (kind: ActivityKind): string => t(`activity.kinds.${kind.replace(':', '.')}` as never)
  const actionsLabel =
    kinds.length === 0 ? t('activity.allActions') : kinds.length === 1 ? kindLabel(kinds[0]) : t('activity.someActions', { count: kinds.length })

  // A long export uses the same cursor and filters as the visible page.
  // Abandon it if the report changes before the native save dialog opens.
  const exportMarkdown = async (): Promise<void> => {
    if (exportLock.current || page.error || page.loading || !page.items.length) return
    const valid = page.guard()
    exportLock.current = true
    setExporting(true)
    try {
      const all = [...page.items]
      let before = page.nextBefore
      let chars = all.reduce((sum, item) => sum + eventLabel(item).length, 0)
      while (before !== null) {
        const result = await source(before, 500)
        if (!valid()) return
        if (!result.ok) return notify(result.error)
        const { items, nextBefore } = result.data
        if (nextBefore !== null && nextBefore >= before) return notify(notifyFailure)
        for (const item of items) chars += eventLabel(item).length
        if (chars > 20_000_000) return notify(t('completedView.exportLimit'))
        all.push(...items)
        before = nextBefore
      }
      const text = activityMarkdown(groupActivityByDay(all), {
        title: t('activity.title'),
        dayTitle: dayLabel,
        line: (item) => {
          const [prefix, suffix = ''] = t(`activity.phrases.${item.objectType}.${item.eventType}` as never).split('{item}')
          return `${prefix}“${eventLabel(item)}”${suffix}`.trim()
        },
        time: (item) => clock.format(new Date(item.eventDate)),
        project: projectName
      })
      if (text.length > 20_000_000) return notify(t('completedView.exportLimit'))
      const result = await window.rea.activity.export(text)
      if (!result.ok) notify(result.error)
      else if (result.data.path) notify(t('activity.exported'), 'success')
    } catch {
      if (valid()) notify(notifyFailure)
    } finally {
      exportLock.current = false
      setExporting(false)
    }
  }

  return (
    <div className={styles.view}>
      {/* As the original: ‹ › on the left and "Exportar" on the right of the
          top bar; the big title and the filter chips under it (plan E56). */}
      <header className={styles.topBar}>
        <ViewHistoryArrows />
        <div className={styles.topActions}>
          <button type="button" className={styles.export} onClick={() => void exportMarkdown()}
            aria-label={t('activity.export')} disabled={exporting || !!page.error || page.loading || !page.items.length}>
            <Download size={24} aria-hidden />
            <span>{t('activity.export')}</span>
          </button>
          {/* As the original's "···": the link to this report (plan E58). */}
          <button
            ref={moreRef}
            type="button"
            className={styles.moreButton}
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            aria-label={t('activity.more')}
            title={t('activity.more')}
            onClick={() => setMoreOpen((value) => !value)}
          >
            <MoreHorizontal size={24} aria-hidden />
          </button>
          <Menu
            open={moreOpen}
            onClose={() => setMoreOpen(false)}
            anchorRef={moreRef}
            label={t('activity.more')}
            items={[
              {
                id: 'copyLink',
                label: t('activity.copyLink'),
                icon: <Link2 size={14} />,
                onSelect: () =>
                  void copyLink(`reado://${activityTarget(projectId)}`, t('activity.linkCopied'))
              },
              {
                // As the original (plan E70).
                id: 'newWindow',
                label: t('menus.newWindow'),
                hint: 'Ctrl+Shift+N',
                icon: <ExternalLink size={14} />,
                onSelect: () =>
                  void window.rea.desktop.openWindow(activityTarget(projectId))
              }
            ]}
          />
        </div>
      </header>
      <div className={styles.scroll}>
      <div className={styles.content}>
      <header className={styles.titleBlock}>
          <h1 className={styles.title}>
            <Activity size={24} className={styles.titleIcon} aria-hidden />
            {/* The original's title is a menu of ready-made reports. */}
            <button
              ref={reportRef}
              type="button"
              className={styles.reportTrigger}
              aria-haspopup="menu"
              aria-expanded={reportOpen}
              onClick={() => setReportOpen((value) => !value)}
            >
              <span>{presetOf(kinds, range)
                ? t('activity.titleWith', { report: t(`activity.presets.${presetOf(kinds, range)}` as never) })
                : t('activity.title')}</span>
              <ChevronDown size={16} aria-hidden />
            </button>
          </h1>
          <Menu
            open={reportOpen}
            onClose={() => setReportOpen(false)}
            anchorRef={reportRef}
            label={t('activity.reports')}
            items={[
              ...ACTIVITY_PRESETS.map((preset) => ({
                id: preset.id,
                label: t(`activity.presets.${preset.id}` as never),
                icon: presetOf(kinds, range) === preset.id ? <Check size={14} /> : <span style={{ width: 14 }} />,
                onSelect: () => {
                  setKinds(preset.kinds)
                  setRange(preset.range)
                }
              })),
              // Productivity, out of the fixed views since plan E52.
              { id: 'separator', separator: true, label: '' },
              {
                id: 'productivity',
                label: t('sidebar.productivity'),
                icon: <TrendingUp size={14} />,
                onSelect: () => setActiveView({ type: 'productivity' })
              }
            ]}
          />
        <div className={styles.chips}>
          <ReportProject project={projectId} onChange={setActivityProject} />
          <span className={styles.actionChip} data-active={kinds.length > 0 || undefined}>
            <button
              ref={actionsRef}
              type="button"
              className={styles.actionTrigger}
              aria-haspopup="dialog"
              aria-expanded={actionsOpen}
              onClick={() => { setActionQuery(''); setActionsOpen((value) => !value) }}
            >
              {kinds.length === 1 ? <EventIcon type={kinds[0].split(':')[1] as ActivityEventType} /> : null}
              <span>{actionsLabel}</span>
              {kinds.length > 0 ? <span className={styles.activeDot} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
            </button>
            {kinds.length > 0 ? (
              <button type="button" className={styles.clear} aria-label={t('activity.clearActions')} onClick={() => setKinds([])}>
                <X size={13} aria-hidden />
              </button>
            ) : null}
          </span>
          <ReportDate value={range} onChange={setRange} />
        </div>
      </header>

      <Popover open={actionsOpen} onClose={() => setActionsOpen(false)} anchorRef={actionsRef} label={t('activity.actionFilter')} className={styles.popover}>
        <input
          className={styles.search}
          value={actionQuery}
          onChange={(event) => setActionQuery(event.target.value)}
          placeholder={t('activity.actionFilter')}
          aria-label={t('activity.actionFilter')}
        />
        <div className={styles.groups}>
          {!ACTIVITY_FILTER_GROUPS.some(group => group.kinds.some(match)) &&
            <p className={styles.noResults} role="status">{t('completedView.noMatch')}</p>}
          {ACTIVITY_FILTER_GROUPS.map((group) => {
            const visible = group.kinds.filter(match)
            if (visible.length === 0) return null
            return (
              <fieldset key={group.object} className={styles.group}>
                <legend className={styles.groupTitle}>{t(`activity.groups.${group.object}` as never)}</legend>
                {visible.map((kind) => (
                  <label key={kind} className={styles.option}>
                    <input
                      type="checkbox"
                      checked={kinds.includes(kind)}
                      onChange={(event) =>
                        setKinds((current) => (event.target.checked ? [...current, kind] : current.filter((item) => item !== kind)))
                      }
                    />
                    <EventIcon type={kind.split(':')[1] as ActivityEventType} />
                    {kindLabel(kind)}
                  </label>
                ))}
              </fieldset>
            )
          })}
        </div>
        <button type="button" className={styles.clearAll} onClick={() => setKinds([])}>
          {t('activity.clearAll')}
        </button>
      </Popover>

      {days.length === 0 && !page.loading && !page.error ? <p role="status" className={completed.empty}>{t('activity.empty')}</p> : null}
      {days.map((group) => (
        <section key={group.day} className={completed.day} aria-label={dayLabel(group.day)}>
          <h2 className={completed.dayTitle}>
            {dayLabel(group.day)}
            <span className={completed.count}>{group.items.length}</span>
          </h2>
          <ul className={completed.list}>
            {group.items.map((item) => (
              <li key={item.id} className={completed.row} data-activity={`${item.objectType}:${item.eventType}`}>
                <span className={completed.avatar} aria-hidden>
                  <UserRound size={15} /><EventIcon type={item.eventType} />
                </span>
                <EventSentence item={item} label={eventLabel(item)} />
                <span className={completed.project}>
                  <span>{projectName(item.projectId)}</span>
                  {item.projectId === null ? (
                    <Inbox size={12} aria-hidden />
                  ) : (
                    <Hash size={12} aria-hidden style={{ color: projectColor(item.projectId) }} />
                  )}
                </span>
                <time className={completed.time} dateTime={item.eventDate}>
                  {eventStamp(item.eventDate)}
                </time>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <ReportStatus {...page} />
      </div>
      </div>
    </div>
  )
}
