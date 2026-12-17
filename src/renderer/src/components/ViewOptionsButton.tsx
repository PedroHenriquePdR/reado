import { useEffect, useId, useRef, useState } from 'react'
import {
  CalendarDays, ChevronDown, ChevronUp, CircleHelp, Columns3, Flag, List,
  SlidersHorizontal, Table2, Tag
} from 'lucide-react'
import type { Priority } from '@shared/types'
import {
  CREATED_PRESETS,
  DATE_PRESETS,
  DEFAULT_VIEW_OPTIONS,
  LAYOUTS,
  SORTS,
  countViewOptions,
  groupingsFor,
  type ListViewType,
  type ViewFilterBy,
  type ViewLayout,
  type ViewOptions
} from '@shared/view-options'
import { periods, useCalendarDisplay } from '../lib/calendarDisplay'
import { colorVar, PRIORITY_COLORS } from '../lib/colors'
import { hasInlineDrafts, leaveDrafts } from '../lib/drafts'
import { useT } from '../lib/useT'
import { hasPendingViewEdit, type ChangeView } from '../lib/useViewOptions'
import { useAppStore } from '../store/appStore'
import { ChoiceField } from './ChoiceField'
import { Popover } from './Popover'
import { ViewMultiChoice } from './ViewMultiChoice'
import styles from './ViewOptionsButton.module.css'

interface ViewOptionsButtonProps {
  viewType: ListViewType
  options: ViewOptions
  onChange: ChangeView
  layout: ViewLayout
  openRequest?: number
}

const icons = { list: List, board: Columns3, calendar: CalendarDays, table: Table2 }
const priorities: Priority[] = [1, 2, 3, 4]

function toggleIn<T>(items: T[] = [], item: T): T[] {
  return items.includes(item) ? items.filter(value => value !== item) : [...items, item]
}

interface RowProps<T> {
  name: string
  value: T
  options: Array<{ label: string; value: T }>
  onChange: (value: T) => void
  marked?: boolean
}

function Row<T extends string>({ name, value, options, onChange, marked }: RowProps<T>): React.JSX.Element {
  const id = useId()
  return (
    <div className={styles.row}>
      <label htmlFor={id}>{name}{marked && <span className={styles.dot} aria-hidden />}</label>
      <ChoiceField compact className={styles.field} inputId={id} label={name}
        value={value} options={options} onChange={next => {
          if (next !== value || hasPendingViewEdit()) onChange(next)
        }} />
    </div>
  )
}

function Header({ name, count, open, toggle }: {
  name: string; count: number; open: boolean; toggle: () => void
}): React.JSX.Element {
  const Icon = open ? ChevronUp : ChevronDown
  return (
    <button type="button" className={styles.sectionHeader} onClick={toggle} aria-expanded={open}>
      <span>{name}{count > 0 && <span className={styles.badge}>{count}</span>}</span>
      <span className={styles.arrow}><Icon size={16} aria-hidden /></span>
    </button>
  )
}

/** "Mostrar": browse a field without committing until a choice is made.
 * The display mode, like each filter, counts once in the total. */
export function ViewOptionsButton({
  viewType, options, onChange, layout, openRequest
}: ViewOptionsButtonProps): React.JSX.Element {
  const t = useT()
  const labels = useAppStore(state => state.labels)
  const notify = useAppStore(state => state.notify)
  const shortcuts = useAppStore(state => state.openShortcutsHelp)
  const [open, setOpen] = useState(false)
  const [sortOpen, setSortOpen] = useState(true)
  const [filterOpen, setFilterOpen] = useState(true)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLButtonElement>(null)
  const completed = useId()
  const priority = useId()
  const label = useId()
  const seenRequest = useRef(openRequest)
  useEffect(() => {
    if (openRequest === undefined || openRequest === seenRequest.current) return
    seenRequest.current = openRequest
    setOpen(true)
  }, [openRequest])

  const groupings = groupingsFor(viewType)
  const layoutChanged = layout !== 'list'
  const count = countViewOptions(options) + Number(layoutChanged)
  const sortCount = Number(options.sortBy !== 'manual') + Number(options.groupBy !== 'default')
  const filter = options.filterBy
  const filterCount = countViewOptions({ ...DEFAULT_VIEW_OPTIONS, filterBy: filter })

  // A filter or a layout can unmount the row containing a draft.
  const change = (apply: () => void): void => {
    if (hasInlineDrafts()) setOpen(false)
    leaveDrafts(apply)
  }
  const patch = (delta: Partial<ViewOptions>) =>
    change(() => void onChange(current => ({ ...current, ...delta })))
  const setFilter = (edit: (saved: ViewFilterBy) => Partial<ViewFilterBy>) =>
    change(() => void onChange(current => ({
      ...current, filterBy: { ...current.filterBy, ...edit(current.filterBy) }
    })))
  const reset = () => change(async () => {
    listRef.current?.focus()
    const before = await onChange(() => DEFAULT_VIEW_OPTIONS, 'list', 'reset')
    if (before) notify(t('viewOptions.resetDone'), 'success', {
      label: t('common.undo'),
      run: () => change(() => void onChange(() => before.options, before.layout, 'undo'))
    })
  })

  // Even choosing the previously active radio is a gesture if a prior
  // layout change has not finished saving.
  const select = (value: ViewLayout) => {
    if (layout !== value || hasPendingViewEdit()) change(() => void onChange(current => current, value))
  }
  const move = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const n = LAYOUTS.length
    let next: number
    switch (event.key) {
      case 'ArrowRight': case 'ArrowDown': next = (index + 1) % n; break
      case 'ArrowLeft': case 'ArrowUp': next = (index + n - 1) % n; break
      case 'Home': next = 0; break
      case 'End': next = n - 1; break
      default: return
    }
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus()
    select(LAYOUTS[next])
  }
  const dateRow = (key: 'due' | 'deadline') => (
    <Row name={t(`viewOptions.filters.${key}`)} value={filter[key] ?? ''}
      options={[
        { value: '' as const, label: t('viewOptions.all') },
        ...DATE_PRESETS.map(value => ({
          value, label: value === 'none'
            ? t(key === 'due' ? 'viewOptions.presets.noDue' : 'viewOptions.presets.noDeadline')
            : t(`viewOptions.presets.${value}`)
        }))
      ]}
      onChange={value => setFilter(() => ({ [key]: value || undefined }))}
    />
  )

  return (
    <>
      <button ref={triggerRef} type="button" className={styles.trigger}
        data-active={count > 0} onClick={() => setOpen(value => !value)}
        title={t('viewOptions.button')} aria-haspopup="dialog" aria-expanded={open}>
        <SlidersHorizontal size={24} aria-hidden />
        <span>{count > 0 ? t('viewOptions.showCount', { count }) : t('viewOptions.show')}</span>
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={triggerRef}
        label={t('viewOptions.title')} placement="header-end" className={styles.popover}>
        <div className={styles.layoutTitle}>
          <span>{t('viewOptions.layout')}{layoutChanged && <span className={styles.dot} aria-hidden />}</span>
          <button type="button" aria-label={t('commands.help')} title={t('commands.help')}
            onClick={() => {
              setOpen(false)
              triggerRef.current?.focus()
              shortcuts()
            }}>
            <CircleHelp size={16} aria-hidden />
          </button>
        </div>
        <div className={styles.layouts} role="radiogroup" aria-label={t('viewOptions.layout')}>
          {LAYOUTS.map((value, index) => {
            const Icon = icons[value]
            return (
              <button key={value} ref={value === 'list' ? listRef : undefined} type="button" role="radio" tabIndex={layout === value ? 0 : -1}
                aria-checked={layout === value} onClick={() => select(value)}
                onKeyDown={event => move(event, index)}>
                <Icon size={24} aria-hidden />
                <span>{t(`viewOptions.layouts.${value}`)}</span>
              </button>
            )
          })}
        </div>
        {layout === 'calendar' && <PeriodOptions />}
        <div className={styles.switchRow}>
          <label htmlFor={completed}>{t('viewOptions.completed')}</label>
          <input id={completed} type="checkbox" role="switch" className={styles.switch}
            checked={options.showCompleted} onChange={() => change(() => void onChange(current =>
              ({ ...current, showCompleted: !current.showCompleted })))} />
        </div>
        <section className={styles.section}>
          <Header name={t('viewOptions.sortSection')} open={sortOpen} count={sortCount}
            toggle={() => setSortOpen(open => !open)} />
          {sortOpen && <>
            {groupings.length > 1 && (
              <Row name={t('viewOptions.groupBy')} value={options.groupBy}
                options={groupings.map(value => ({
                  value, label: value === 'default'
                    ? t(`viewOptions.defaultGroup.${viewType}`) : t(`viewOptions.groups.${value}`)
                }))}
                onChange={groupBy => patch({ groupBy })} />
            )}
            <Row name={t('viewOptions.sortBy')} marked={options.sortBy !== 'manual'} value={options.sortBy}
              options={SORTS.map(value => ({ value, label: t(`viewOptions.sorts.${value}`) }))}
              onChange={sortBy => patch({ sortBy })} />
            {options.sortBy !== 'manual' && (
              <Row name={t('viewOptions.direction')} value={options.sortDirection}
                options={[
                  { value: 'asc' as const, label: t('viewOptions.asc') },
                  { value: 'desc' as const, label: t('viewOptions.desc') }
                ]}
                onChange={sortDirection => patch({ sortDirection })} />
            )}
          </>}
        </section>
        <section className={styles.section}>
          <Header name={t('viewOptions.filterSection')} open={filterOpen} count={filterCount}
            toggle={() => setFilterOpen(open => !open)} />
          {filterOpen && <>
            {viewType !== 'today' && viewType !== 'upcoming' && dateRow('due')}
            {dateRow('deadline')}
            <Row name={t('viewOptions.filters.created')} value={filter.created ?? ''}
              options={[
                { value: '' as const, label: t('viewOptions.all') },
                ...CREATED_PRESETS.map(value => ({ value, label: t(`viewOptions.presets.created.${value}`) }))
              ]}
              onChange={created => setFilter(() => ({ created: created || undefined }))} />
            <div className={styles.row}>
              <label htmlFor={priority}>{t('viewOptions.filters.priority')}</label>
              <ViewMultiChoice inputId={priority} label={t('viewOptions.filters.priority')}
                values={filter.priorities ?? []}
                items={priorities.map(value => ({
                  value, label: t('taskMenu.priorityItem', { priority: value }), short: 'P' + value,
                  icon: <Flag size={20} fill={value < 4 ? 'currentColor' : 'none'}
                    style={{ color: PRIORITY_COLORS[value] }} aria-hidden />
                }))}
                onToggle={value => setFilter(saved => ({ priorities: toggleIn(saved.priorities, value) }))} />
            </div>
            {viewType !== 'label' && (
              <div className={styles.row}>
                <label htmlFor={label}>{t('viewOptions.filters.label')}</label>
                <ViewMultiChoice inputId={label} label={t('viewOptions.filters.label')}
                  values={filter.labelIds ?? []} search={t('viewOptions.labelSearch')}
                  items={labels.map(item => ({
                    value: item.id, label: item.name,
                    icon: <Tag size={24} style={{ color: colorVar(item.color) }} aria-hidden />
                  }))}
                  clearMissing={() => setFilter(saved => ({
                    labelIds: saved.labelIds?.filter(id => labels.some(item => item.id === id))
                  }))}
                  onToggle={value => setFilter(saved => ({ labelIds: toggleIn(saved.labelIds, value) }))} />
              </div>
            )}
          </>}
        </section>
        {count > 0 && (
          <div className={styles.reset}>
            <button type="button" onClick={reset}>{t('viewOptions.resetAll')}</button>
          </div>
        )}
      </Popover>
    </>
  )
}

function PeriodOptions(): React.JSX.Element {
  const t = useT()
  const { period, setPeriod, showFuture, setShowFuture } = useCalendarDisplay()
  const futureId = useId()
  const label = t('calendar.mode')
  return (
    <>
      <div className={styles.period}>
        <span>{label}</span>
        <div role="radiogroup" aria-label={label} className={styles.layouts}>
          {periods.map((value, index) => (
            <button key={value} type="button" role="radio" aria-checked={period === value}
              tabIndex={period === value ? 0 : -1}
              onClick={() => setPeriod(value)}
              onKeyDown={event => {
                const count = periods.length
                let next
                switch (event.key) {
                  case 'ArrowRight': case 'ArrowDown': next = (index + 1) % count; break
                  case 'ArrowLeft': case 'ArrowUp': next = (index + count - 1) % count; break
                  case 'Home': next = 0; break
                  case 'End': next = count - 1; break
                  default: return
                }
                event.preventDefault()
                event.stopPropagation()
                event.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus()
                setPeriod(periods[next])
              }}>{t(`calendar.${value}`)}</button>
          ))}
        </div>
      </div>
      <div className={styles.switchRow}>
        <label htmlFor={futureId}>{t('calendar.future')}</label>
        <input id={futureId} type="checkbox" role="switch" className={styles.switch}
          checked={showFuture} onChange={event => setShowFuture(event.target.checked)} />
      </div>
    </>
  )
}
