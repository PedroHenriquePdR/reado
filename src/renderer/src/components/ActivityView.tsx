import { ViewHistoryArrows } from './ViewHistoryArrows'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Activity, Archive, ArchiveRestore, CalendarDays, Check, CheckCircle2, ChevronDown, CircleArrowRight, Download, ExternalLink, Hash, Inbox, Link2, MoreHorizontal, MinusCircle, PlusCircle, RefreshCw, TrendingUp, X, XCircle } from 'lucide-react'
import { addDays, formatDateKey, parseDateKey } from '@shared/date'
import type { ActivityEvent, ActivityEventType, ActivityKind } from '@shared/types'
import { ACTIVITY_FILTER_GROUPS, ACTIVITY_PRESETS, activityMarkdown, groupActivityByDay, presetOf, type ActivityRange } from '../lib/activityView'
import { colorVar } from '../lib/colors'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Menu } from './Menu'
import { Popover } from './Popover'
import completed from './CompletedView.module.css'
import styles from './ActivityView.module.css'

type DateRange = ActivityRange

const PAGE = 50

const RANGES: DateRange[] = ['any', 'today', 'last7', 'last30']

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

/** The event's sentence with the item as a chip ("Você concluiu [Tarefa]"). */
export function EventSentence({ item }: { item: ActivityEvent }): React.JSX.Element {
  const t = useT()
  const tasks = useAppStore((state) => state.tasks)
  // A comment's chip is its task, as in the original.
  const label =
    item.objectType === 'comment'
      ? (tasks.find((task) => task.id === item.taskId)?.content ?? item.title)
      : item.title
  const [before, after = ''] = t(`activity.phrases.${item.objectType}.${item.eventType}` as never).split('{item}')
  const done = item.objectType === 'task' && item.eventType === 'completed'
  return (
    <span className={styles.sentence}>
      {before}
      <span className={completed.chip} data-done={done || undefined}>
        {/* As the original (plan E80): a completed task's chip starts with a check. */}
        {done ? <CheckCircle2 size={12} aria-hidden className={styles.chipCheck} /> : null}
        {label}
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
export function ActivityView({ projectId: initialProject }: { projectId?: string }): React.JSX.Element {
  const t = useT()
  const setActiveView = useAppStore((state) => state.setActiveView)
  const projects = useAppStore((state) => state.projects)
  // The project's colour on its "#", as the original's report (plan E80).
  const projectColor = (id: string): string | undefined => {
    const project = projects.find((entry) => entry.id === id)
    return project ? colorVar(project.color) : undefined
  }
  const notify = useAppStore((state) => state.notify)
  const historySeq = useAppStore((state) => state.history.undoSeq)
  const [project, setProject] = useState<string>(initialProject ?? 'all')
  const [range, setRange] = useState<DateRange>('any')
  const [kinds, setKinds] = useState<ActivityKind[]>([])
  const [items, setItems] = useState<ActivityEvent[]>([])
  const [nextBefore, setNextBefore] = useState<number | null>(null)
  const [actionsOpen, setActionsOpen] = useState(false)
  const [actionQuery, setActionQuery] = useState('')
  const actionsRef = useRef<HTMLButtonElement | null>(null)
  const reportRef = useRef<HTMLButtonElement | null>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [projectOpen, setProjectOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLButtonElement>(null)
  const copyLink = useAppStore((state) => state.copyLink)
  const [rangeOpen, setRangeOpen] = useState(false)
  const projectRef = useRef<HTMLButtonElement>(null)
  const rangeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => setProject(initialProject ?? 'all'), [initialProject])

  const query = useMemo(() => {
    const days = range === 'today' ? 0 : range === 'last7' ? 6 : range === 'last30' ? 29 : null
    return {
      ...(project !== 'all' ? { projectId: project } : {}),
      ...(kinds.length ? { kinds } : {}),
      ...(days === null ? {} : { from: formatDateKey(addDays(new Date(), -days)) }),
      limit: PAGE
    }
  }, [project, range, kinds])

  useEffect(() => {
    let cancelled = false
    void window.rea.activity.list(query).then((result) => {
      if (cancelled) return
      if (result.ok) {
        setItems(result.data.items)
        setNextBefore(result.data.nextBefore)
      } else notify(result.error)
    })
    return () => {
      cancelled = true
    }
  }, [query, historySeq, notify])

  const loadMore = async (): Promise<void> => {
    if (nextBefore === null) return
    const result = await window.rea.activity.list({ ...query, before: nextBefore })
    if (!result.ok) return notify(result.error)
    setItems((current) => [...current, ...result.data.items])
    setNextBefore(result.data.nextBefore)
  }

  const days = useMemo(() => groupActivityByDay(items), [items])
  const monthShort = new Intl.DateTimeFormat(t.language, { month: 'short' })
  const weekday = new Intl.DateTimeFormat(t.language, { weekday: 'long' })
  const clock = new Intl.DateTimeFormat(t.language, { hour: '2-digit', minute: '2-digit' })
  const projectName = (id: string | null): string =>
    id === null ? t('completedView.inbox') : (projects.find((item) => item.id === id)?.name ?? '')
  // As the original: the month first ("dez 7 · Segunda-feira"), the year
  // only outside the current one (plan E56).
  const dayLabel = (day: string): string => {
    const date = parseDateKey(day)
    const name = weekday.format(date)
    const year = date.getFullYear() !== new Date().getFullYear() ? ` ${date.getFullYear()}` : ''
    return `${monthShort.format(date).replace('.', '')} ${date.getDate()}${year} · ${name.charAt(0).toUpperCase()}${name.slice(1)}`
  }
  const projectChipLabel =
    project === 'all'
      ? t('completedView.allProjects')
      : project === 'inbox'
        ? t('completedView.inbox')
        : (projects.find((item) => item.id === project)?.name ?? t('completedView.allProjects'))
  const rangeLabel = (value: DateRange): string =>
    t(value === 'any' ? 'completedView.anyDate' : value === 'today' ? 'completedView.today' : value === 'last7' ? 'completedView.last7' : 'completedView.last30')
  // As the original: "fev 9 2026 16:21" (plan E58).
  const eventStamp = (iso: string): string => {
    const date = new Date(iso)
    return `${monthShort.format(date).replace('.', '')} ${date.getDate()} ${date.getFullYear()} ${clock.format(date)}`
  }
  const kindLabel = (kind: ActivityKind): string => t(`activity.kinds.${kind.replace(':', '.')}` as never)
  const actionsLabel =
    kinds.length === 0 ? t('activity.allActions') : kinds.length === 1 ? kindLabel(kinds[0]) : t('activity.someActions', { count: kinds.length })

  const exportMarkdown = async (): Promise<void> => {
    const text = activityMarkdown(days, {
      title: t('activity.title'),
      dayTitle: dayLabel,
      line: (item) => {
        const [before, after = ''] = t(`activity.phrases.${item.objectType}.${item.eventType}` as never).split('{item}')
        return `${before}“${item.title}”${after}`.trim()
      },
      time: (item) => clock.format(new Date(item.eventDate)),
      project: projectName
    })
    const result = await window.rea.activity.export(text)
    if (!result.ok) notify(result.error)
    else if (result.data.path) notify(t('activity.exported'), 'success')
  }

  return (
    <div className={styles.view}>
      {/* As the original: ‹ › on the left and "Exportar" on the right of the
          top bar; the big title and the filter chips under it (plan E56). */}
      <header className={styles.topBar}>
        <ViewHistoryArrows />
        <div className={styles.topActions}>
          <button type="button" className={styles.export} onClick={() => void exportMarkdown()}>
            <Download size={15} aria-hidden />
            {t('activity.export')}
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
            <MoreHorizontal size={18} aria-hidden />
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
                  void copyLink(project === 'all' || project === 'inbox' ? 'reado://activity' : `reado://activity/${project}`, t('activity.linkCopied'))
              },
              {
                // As the original (plan E70).
                id: 'newWindow',
                label: t('menus.newWindow'),
                hint: 'Ctrl+Shift+N',
                icon: <ExternalLink size={14} />,
                onSelect: () =>
                  void window.rea.desktop.openWindow(project === 'all' || project === 'inbox' ? 'activity' : `activity/${project}`)
              }
            ]}
          />
        </div>
      </header>
      <div className={styles.scroll}>
      <div className={styles.content}>
      <header className={styles.titleBlock}>
          <h1 className={styles.title}>
            <Activity size={22} className={styles.titleIcon} aria-hidden />
            {/* The original's title is a menu of ready-made reports. */}
            <button
              ref={reportRef}
              type="button"
              className={styles.reportTrigger}
              aria-haspopup="menu"
              aria-expanded={reportOpen}
              onClick={() => setReportOpen((value) => !value)}
            >
              {presetOf(kinds, range)
                ? t('activity.titleWith', { report: t(`activity.presets.${presetOf(kinds, range)}` as never) })
                : t('activity.title')}
              <ChevronDown size={18} aria-hidden />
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
          <button
            ref={projectRef}
            type="button"
            className={styles.chip}
            aria-haspopup="menu"
            aria-expanded={projectOpen}
            aria-label={`${t('completedView.projectFilter')}: ${projectChipLabel}`}
            onClick={() => setProjectOpen((value) => !value)}
          >
            {project === 'inbox' ? <Inbox size={14} aria-hidden /> : <Hash size={14} aria-hidden />}
            {projectChipLabel}
            <ChevronDown size={14} aria-hidden />
          </button>
          <Menu
            open={projectOpen}
            onClose={() => setProjectOpen(false)}
            anchorRef={projectRef}
            label={t('completedView.projectFilter')}
            items={[
              { id: 'all', label: t('completedView.allProjects') },
              { id: 'inbox', label: t('completedView.inbox') },
              ...projects.map((item) => ({ id: item.id, label: item.name }))
            ].map((option) => ({
              ...option,
              icon: project === option.id ? <Check size={14} /> : <span style={{ width: 14 }} />,
              onSelect: () => setProject(option.id)
            }))}
          />
          <span className={styles.actionChip} data-active={kinds.length > 0 || undefined}>
            <button
              ref={actionsRef}
              type="button"
              className={styles.actionTrigger}
              aria-haspopup="dialog"
              aria-expanded={actionsOpen}
              onClick={() => setActionsOpen((value) => !value)}
            >
              {kinds.length === 1 ? <EventIcon type={kinds[0].split(':')[1] as ActivityEventType} /> : null}
              {actionsLabel}
              {kinds.length > 0 ? <span className={styles.activeDot} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
            </button>
            {kinds.length > 0 ? (
              <button type="button" className={styles.clear} aria-label={t('activity.clearActions')} onClick={() => setKinds([])}>
                <X size={13} aria-hidden />
              </button>
            ) : null}
          </span>
          <button
            ref={rangeRef}
            type="button"
            className={styles.chip}
            aria-haspopup="menu"
            aria-expanded={rangeOpen}
            aria-label={`${t('completedView.dateFilter')}: ${rangeLabel(range)}`}
            onClick={() => setRangeOpen((value) => !value)}
          >
            <CalendarDays size={14} aria-hidden />
            {rangeLabel(range)}
            <ChevronDown size={14} aria-hidden />
          </button>
          <Menu
            open={rangeOpen}
            onClose={() => setRangeOpen(false)}
            anchorRef={rangeRef}
            label={t('completedView.dateFilter')}
            items={RANGES.map((option) => ({
              id: option,
              label: rangeLabel(option),
              icon: range === option ? <Check size={14} /> : <span style={{ width: 14 }} />,
              onSelect: () => setRange(option)
            }))}
          />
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
          {ACTIVITY_FILTER_GROUPS.map((group) => {
            const visible = group.kinds.filter((kind) => kindLabel(kind).toLowerCase().includes(actionQuery.trim().toLowerCase()))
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

      {days.length === 0 ? <p className={completed.empty}>{t('activity.empty')}</p> : null}
      {days.map((group) => (
        <section key={group.day} className={completed.day} aria-label={dayLabel(group.day)}>
          <h2 className={completed.dayTitle}>
            {dayLabel(group.day)}
            <span className={completed.count}>{group.items.length}</span>
          </h2>
          <ul className={completed.list}>
            {group.items.map((item) => (
              <li key={item.id} className={completed.row} data-activity={`${item.objectType}:${item.eventType}`}>
                <EventIcon type={item.eventType} />
                <EventSentence item={item} />
                <span className={completed.project}>
                  {projectName(item.projectId)}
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
      {nextBefore !== null ? (
        <button type="button" className={styles.more} onClick={() => void loadMore()}>
          {t('activity.loadMore')}
        </button>
      ) : null}
      </div>
      </div>
    </div>
  )
}
