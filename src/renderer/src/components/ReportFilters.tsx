import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, Check, ChevronDown, Hash, Inbox } from 'lucide-react'
import { formatDateKey, parseDateKey } from '@shared/date'
import { normalizeText } from '@shared/text'
import { effectiveParents } from '@shared/project-tree'
import { REPORT_RANGES, type ActivityRange } from '../lib/activityView'
import { useClock } from '../lib/clock'
import { colorVar } from '../lib/colors'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { MonthScroller } from './MonthScroller'
import { Popover } from './Popover'
import styles from './ActivityView.module.css'

type ProjectOption = { id: string; label: string; path?: string; color?: string }

/** Keep the stable project id when results change while browsing. */
export function ReportProject({ project, onChange }: {
  project?: string
  onChange: (id?: string) => void
}): React.JSX.Element {
  const t = useT()
  const projects = useAppStore(state => state.projects)
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState<string | null>(null)
  const options = useMemo(() => {
    const parents = effectiveParents(projects)
    const index = new Map(projects.map(p => [p.id, p.name]))
    const names: ProjectOption[] = [
      { id: '', label: t('completedView.allProjects') },
      { id: 'inbox', label: t('completedView.inbox') }
    ]
    for (const p of projects) {
      const path: string[] = []
      let parent = parents.get(p.id)
      while (parent) {
        path.unshift(index.get(parent) ?? '')
        parent = parents.get(parent)
      }
      names.push({ id: p.id, label: p.name, path: path.join(' / '), color: colorVar(p.color) })
    }
    return names
  }, [projects, t])
  const value = project ?? ''
  const label = options.find(item => item.id === value)?.label ?? t('completedView.unavailable')
  const needle = normalizeText(query)
  const visible = needle
    ? options.filter(item => normalizeText([item.label, item.path].join(' ')).includes(needle))
    : options
  const index = visible.findIndex(row => row.id === (active ?? value))
  const cursor = index < 0 && active === null ? 0 : index
  const current = visible[cursor]
  useLayoutEffect(() => {
    if (open) list.current?.children[cursor]?.scrollIntoView({ block: 'nearest' })
  }, [cursor, open, current?.id])
  const choose = (row: ProjectOption) => {
    setOpen(false)
    trigger.current?.focus()
    onChange(row.id || undefined)
  }

  return <>
    <button type="button" ref={trigger} className={styles.chip} aria-haspopup="dialog"
      aria-expanded={open} aria-label={t('completedView.projectFilter') + ': ' + label}
      onClick={() => { setOpen(!open); setQuery(''); setActive(null) }}>
      {project === 'inbox' ? <Inbox size={16} aria-hidden /> : <Hash size={16} aria-hidden />}
      <span>{label}</span>
      <ChevronDown size={16} aria-hidden />
    </button>
    <Popover open={open} anchorRef={trigger} label={t('completedView.projectFilter')}
      onClose={() => setOpen(false)} className={styles.projectPicker}>
      <input className={styles.search} role="combobox" value={query} placeholder={t('completedView.searchProject')}
        aria-label={t('completedView.searchProject')} aria-expanded aria-autocomplete="list"
        aria-activedescendant={current ? id + '-' + cursor : undefined} aria-controls={id}
        onChange={event => { setQuery(event.target.value); setActive(null) }}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing || event.altKey || event.metaKey || event.ctrlKey) return
          const n = visible.length
          if (event.key === 'Tab') { setOpen(false); trigger.current?.focus(); return }
          if (event.key === 'Enter') {
            if (current && !event.repeat) choose(current)
          } else if (n && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            const delta = event.key === 'ArrowDown' ? 1 : -1
            setActive(visible[cursor < 0 ? 0 : (cursor + delta + n) % n].id)
          } else if (n && !query && (event.key === 'Home' || event.key === 'End')) {
            setActive(visible[event.key === 'Home' ? 0 : n - 1].id)
          } else return
          event.preventDefault()
          event.stopPropagation()
        }} />
      <div id={id} ref={list} role="listbox" className={styles.groups} aria-label={t('completedView.projectFilter')}>
        {visible.map((option, i) =>
          <div key={option.id} id={id + '-' + i} role="option" className={styles.option}
            aria-selected={option.id === value} data-active={cursor === i || undefined}
            onMouseDown={event => event.preventDefault()} onMouseMove={() => setActive(option.id)}
            onClick={() => choose(option)}>
            <Check size={16} aria-hidden style={{ visibility: value === option.id ? 'visible' : 'hidden' }} />
            {option.id === 'inbox' ? <Inbox size={20} aria-hidden /> : <Hash size={20} aria-hidden style={{ color: option.color }} />}
            <span title={option.label}>{option.label}</span>
            {option.path && <small title={option.path}>{option.path}</small>}
          </div>
        )}
      </div>
      {!visible.length && <div role="status" className={styles.noResults}>{t('completedView.noMatch')}</div>}
    </Popover>
  </>
}

export function ReportDate({ value, onChange }: {
  value: ActivityRange
  onChange: (range: ActivityRange) => void
}): React.JSX.Element {
  const t = useT()
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const today = formatDateKey(useClock())
  const week = useAppStore(state => state.settings.startOfWeek)
  const title = t('completedView.dateTitle')
  const options = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!open) return
    const target = options.current?.querySelector<HTMLElement>('button[tabindex="0"]')
    const tick = requestAnimationFrame(() => target?.focus())
    return () => cancelAnimationFrame(tick)
  }, [open])
  const label = (range: ActivityRange) => /^\d/.test(range)
    ? new Intl.DateTimeFormat(t.language, { dateStyle: 'medium' }).format(parseDateKey(range))
    : t(('completedView.' + (range === 'any' ? 'anyDate' : range)) as never)
  const choose = (next: ActivityRange) => {
    onChange(next)
    setOpen(false)
    trigger.current?.focus()
  }
  return <>
    <button type="button" className={styles.chip} ref={trigger} aria-haspopup="dialog" aria-expanded={open}
      aria-label={t('completedView.dateFilter') + ': ' + label(value)} onClick={() => setOpen(!open)}>
      <CalendarDays size={16} aria-hidden />
      <span>{label(value)}</span>
      <ChevronDown size={16} aria-hidden />
    </button>
    <Popover open={open} anchorRef={trigger} label={title} className={styles.datePicker} onClose={() => setOpen(false)}>
      <div className={styles.groupTitle}>{title}</div>
      <div ref={options} role="radiogroup" aria-label={title}>
        {REPORT_RANGES.map((range, i) => (
          <button key={range} type="button" role="radio" aria-checked={value === range}
            className={styles.option} tabIndex={value === range || (!i && /^\d/.test(value)) ? 0 : -1}
            onKeyDown={event => {
              const delta = ['ArrowDown', 'ArrowRight'].includes(event.key) ? 1
                : ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 0
              if (!delta) return
              event.preventDefault()
              event.stopPropagation()
              const items = event.currentTarget.parentElement!.querySelectorAll('button')
              items[(i + delta + items.length) % items.length].focus()
            }} onClick={() => choose(range)}>
            <CalendarDays aria-hidden size={20} />
            <span>{label(range)}</span>
            {value === range && <Check size={18} aria-hidden />}
          </button>
        ))}
      </div>
      <MonthScroller today={today} startOfWeek={week} selected={/^\d/.test(value) ? value : null}
        onPick={day => choose(day as ActivityRange)} />
    </Popover>
  </>
}

export function ReportStatus({ loading, more, error, nextBefore }: {
  loading: boolean; more: () => void; error: string | null; nextBefore: unknown
}): React.JSX.Element | null {
  const t = useT()
  if (error) return <div role="status" className={styles.noResults}>
    {error}<button type="button" className={styles.more} onClick={more}>{t('app.retry')}</button>
  </div>
  if (nextBefore !== null) return (
    <button type="button" className={styles.more} aria-disabled={loading}
      onClick={() => { if (!loading) more() }}>
      {t('activity.loadMore')}
    </button>
  )
  return loading ? <p role="status">{t('completedView.waiting')}</p> : null
}
