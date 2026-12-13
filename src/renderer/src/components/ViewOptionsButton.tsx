import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronDown, ChevronUp, Columns3, Flag, List, SlidersHorizontal, Table2, Tag } from 'lucide-react'
import { normalizeText } from '@shared/text'
import type { Priority } from '@shared/types'
import {
  CREATED_PRESETS,
  DATE_PRESETS,
  DEFAULT_VIEW_OPTIONS,
  SORTS,
  countViewOptions,
  groupingsFor,
  type CreatedPreset,
  type DatePreset,
  type GroupBy,
  type ListViewType,
  type SortBy,
  type ViewFilterBy,
  type ViewLayout,
  type ViewOptions
} from '@shared/view-options'
import { PRIORITY_COLORS } from '../lib/colors'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Popover } from './Popover'
import { hasInlineDrafts, leaveDrafts } from '../lib/drafts'
import styles from './ViewOptionsButton.module.css'

interface ViewOptionsButtonProps {
  viewType: ListViewType
  options: ViewOptions
  onChange: (options: ViewOptions) => void
  /** Layout of the view and how to change it (plan E45a). */
  layout?: ViewLayout
  onLayout?: (layout: ViewLayout, options?: ViewOptions) => void
  /** Shift+V opens the popover (plan E45d), as the original's "Change layout & view". */
  openRequest?: number
}

/**
 * "Mostrar", the view options of the original (plan E44): completed tasks,
 * "Classificar" (group, sort, direction) and "Filtro" (date, deadline,
 * added, priority, label), with "Redefinir tudo". The button counts what
 * differs from the default ("Mostrar: 2"); an orange dot marks a sort.
 */
export function ViewOptionsButton({ viewType, options, onChange: applyOptions, layout, onLayout, openRequest }: ViewOptionsButtonProps): React.JSX.Element {
  const t = useT()
  const labels = useAppStore((state) => state.labels)
  const notify = useAppStore((state) => state.notify)
  const [open, setOpen] = useState(false)
  // A request made before the button mounted is not for it.
  const seenRequest = useRef(openRequest)
  useEffect(() => {
    if (openRequest === undefined || openRequest === seenRequest.current) return
    seenRequest.current = openRequest
    setOpen(true)
  }, [openRequest])
  const [sortOpen, setSortOpen] = useState(true)
  const [filterOpen, setFilterOpen] = useState(true)
  const [picking, setPicking] = useState<'priorities' | 'labels' | null>(null)
  const [labelQuery, setLabelQuery] = useState('')
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const ids = {
    completed: useId(),
    group: useId(),
    sort: useId(),
    direction: useId(),
    due: useId(),
    deadline: useId(),
    created: useId(),
    priorityLabel: useId(),
    priorityValue: useId(),
    labelLabel: useId(),
    labelValue: useId()
  }
  const groupings = groupingsFor(viewType)
  // As the original (plan E80): a layout other than the list counts in "Mostrar: N" and marks "Layout".
  const layoutChanged = Boolean(layout && layout !== 'list')
  const count = countViewOptions(options) + (layoutChanged ? 1 : 0)
  const sortCount = (options.sortBy !== 'manual' ? 1 : 0) + (options.groupBy !== 'default' ? 1 : 0)
  const filter = options.filterBy

  // Regrouping and filtering can unmount the editor along with its row.
  const change = (apply: () => void): void => {
    if (hasInlineDrafts()) {
      setOpen(false)
      setPicking(null)
    }
    leaveDrafts(apply)
  }
  const onChange = (next: ViewOptions): void => change(() => applyOptions(next))
  const setFilter = (patch: Partial<ViewFilterBy>): void => {
    const next: ViewFilterBy = { ...filter, ...patch }
    for (const key of Object.keys(next) as Array<keyof ViewFilterBy>) {
      const value = next[key]
      if (value === undefined || (Array.isArray(value) && value.length === 0)) delete next[key]
    }
    onChange({ ...options, filterBy: next })
  }
  const toggleIn = <T,>(list: T[] | undefined, value: T): T[] =>
    list?.includes(value) ? list.filter((item) => item !== value) : [...(list ?? []), value]

  // "Redefinir tudo" with a local Undo, outside the history (plan E44e, as E17d).
  const resetAll = (): void => change(() => {
    const apply = (value: ViewOptions, display?: ViewLayout): void => {
      if (display && onLayout) onLayout(display, value)
      else applyOptions(value)
    }
    apply(DEFAULT_VIEW_OPTIONS, 'list')
    notify(t('viewOptions.resetDone'), 'success', {
      label: t('common.undo'), run: () => change(() => apply(options, layout))
    })
  })

  const visibleLabels = useMemo(() => {
    const needle = normalizeText(labelQuery.trim())
    return needle ? labels.filter((label) => normalizeText(label.name).includes(needle)) : labels
  }, [labels, labelQuery])

  const summary = (values: string[] | undefined): string => (values && values.length > 0 ? values.join(', ') : t('viewOptions.all'))

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={styles.trigger}
        data-active={count > 0}
        onClick={() => setOpen((value) => !value)}
        title={t('viewOptions.button')}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <SlidersHorizontal size={15} aria-hidden />
        <span>{count > 0 ? t('viewOptions.showCount', { count }) : t('viewOptions.show')}</span>
      </button>
      <Popover
        open={open}
        onClose={() => {
          setOpen(false)
          setPicking(null)
        }}
        anchorRef={triggerRef}
        label={t('viewOptions.title')}
        placement="bottom-end"
        className={styles.popover}
      >
        {layout && onLayout ? (
          <section className={styles.layoutSection} aria-label={t('viewOptions.layout')}>
            <span className={styles.layoutTitle}>
              {t('viewOptions.layout')}
              {layoutChanged ? <span className={styles.changedDot} aria-hidden /> : null}
            </span>
            <div className={styles.layouts} role="group" aria-label={t('viewOptions.layout')}>
              {(
                [
                  ['list', <List key="list" size={18} aria-hidden />],
                  ['board', <Columns3 key="board" size={18} aria-hidden />],
                  ['calendar', <CalendarDays key="calendar" size={18} aria-hidden />],
                  ['table', <Table2 key="table" size={18} aria-hidden />]
                ] as const
              ).map(([value, icon]) => (
                <button
                  key={value}
                  type="button"
                  className={styles.layoutTile}
                  aria-pressed={layout === value}
                  onClick={() => { if (value !== layout) change(() => onLayout(value)) }}
                >
                  {icon}
                  <span>{t(`viewOptions.layouts.${value}`)}</span>
                </button>
              ))}
            </div>
          </section>
        ) : null}
        <div className={styles.switchRow}>
          <label htmlFor={ids.completed}>{t('viewOptions.completed')}</label>
          <input
            id={ids.completed}
            type="checkbox"
            role="switch"
            className={styles.switch}
            checked={options.showCompleted}
            onChange={(event) => onChange({ ...options, showCompleted: event.target.checked })}
          />
        </div>

        <section className={styles.section}>
          <button type="button" className={styles.sectionHeader} onClick={() => setSortOpen((value) => !value)} aria-expanded={sortOpen}>
            <span>
              {t('viewOptions.sortSection')}
              {sortCount > 0 ? <span className={styles.badge}>{sortCount}</span> : null}
            </span>
            {sortOpen ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
          </button>
          {sortOpen ? (
            <>
              {groupings.length > 1 ? (
                <div className={styles.row}>
                  <label htmlFor={ids.group}>{t('viewOptions.groupBy')}</label>
                  <select
                    id={ids.group}
                    value={options.groupBy}
                    onChange={(event) => onChange({ ...options, groupBy: event.target.value as GroupBy })}
                  >
                    {groupings.map((group) => (
                      <option key={group} value={group}>
                        {group === 'default' ? t(`viewOptions.defaultGroup.${viewType}`) : t(`viewOptions.groups.${group}`)}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              <div className={styles.row}>
                <label htmlFor={ids.sort}>
                  {t('viewOptions.sortBy')}
                  {options.sortBy !== 'manual' ? <span className={styles.dot} aria-hidden /> : null}
                </label>
                <select
                  id={ids.sort}
                  value={options.sortBy}
                  onChange={(event) => onChange({ ...options, sortBy: event.target.value as SortBy })}
                >
                  {SORTS.map((sort) => (
                    <option key={sort} value={sort}>
                      {t(`viewOptions.sorts.${sort}`)}
                    </option>
                  ))}
                </select>
              </div>
              {options.sortBy !== 'manual' ? (
                <div className={styles.row}>
                  <label htmlFor={ids.direction}>{t('viewOptions.direction')}</label>
                  <select
                    id={ids.direction}
                    value={options.sortDirection}
                    onChange={(event) => onChange({ ...options, sortDirection: event.target.value === 'desc' ? 'desc' : 'asc' })}
                  >
                    <option value="asc">{t('viewOptions.asc')}</option>
                    <option value="desc">{t('viewOptions.desc')}</option>
                  </select>
                </div>
              ) : null}
            </>
          ) : null}
        </section>

        <section className={styles.section}>
          <button type="button" className={styles.sectionHeader} onClick={() => setFilterOpen((value) => !value)} aria-expanded={filterOpen}>
            <span>{t('viewOptions.filterSection')}</span>
            {filterOpen ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
          </button>
          {filterOpen ? (
            <>
              {viewType !== 'today' && viewType !== 'upcoming' ? (
                <div className={styles.row}>
                  <label htmlFor={ids.due}>{t('viewOptions.filters.due')}</label>
                  <select
                    id={ids.due}
                    value={filter.due ?? ''}
                    onChange={(event) => setFilter({ due: (event.target.value || undefined) as DatePreset | undefined })}
                  >
                    <option value="">{t('viewOptions.all')}</option>
                    {DATE_PRESETS.map((preset) => (
                      <option key={preset} value={preset}>
                        {t(preset === 'none' ? 'viewOptions.presets.noDue' : `viewOptions.presets.${preset}`)}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              <div className={styles.row}>
                <label htmlFor={ids.deadline}>{t('viewOptions.filters.deadline')}</label>
                <select
                  id={ids.deadline}
                  value={filter.deadline ?? ''}
                  onChange={(event) => setFilter({ deadline: (event.target.value || undefined) as DatePreset | undefined })}
                >
                  <option value="">{t('viewOptions.all')}</option>
                  {DATE_PRESETS.map((preset) => (
                    <option key={preset} value={preset}>
                      {t(preset === 'none' ? 'viewOptions.presets.noDeadline' : `viewOptions.presets.${preset}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.row}>
                <label htmlFor={ids.created}>{t('viewOptions.filters.created')}</label>
                <select
                  id={ids.created}
                  value={filter.created ?? ''}
                  onChange={(event) => setFilter({ created: (event.target.value || undefined) as CreatedPreset | undefined })}
                >
                  <option value="">{t('viewOptions.all')}</option>
                  {CREATED_PRESETS.map((preset) => (
                    <option key={preset} value={preset}>
                      {t(`viewOptions.presets.created.${preset}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.row}>
                <span id={ids.priorityLabel}>{t('viewOptions.filters.priority')}</span>
                <button
                  type="button"
                  className={styles.picker}
                  aria-expanded={picking === 'priorities'}
                  // The visible text is part of the name (WCAG 2.5.3): "Prioridade Todos".
                  aria-labelledby={`${ids.priorityLabel} ${ids.priorityValue}`}
                  onClick={() => setPicking((value) => (value === 'priorities' ? null : 'priorities'))}
                >
                  <span id={ids.priorityValue}>{summary(filter.priorities?.map((priority) => `P${priority}`))}</span>
                  <ChevronDown size={14} aria-hidden />
                </button>
              </div>
              {picking === 'priorities' ? (
                <div className={styles.choices} role="group" aria-label={t('viewOptions.filters.priority')}>
                  {([1, 2, 3, 4] as Priority[]).map((priority) => (
                    <label key={priority} className={styles.choice}>
                      <input
                        type="checkbox"
                        checked={filter.priorities?.includes(priority) ?? false}
                        onChange={() => setFilter({ priorities: toggleIn(filter.priorities, priority) })}
                      />
                      <Flag size={14} fill={priority < 4 ? 'currentColor' : 'none'} style={{ color: PRIORITY_COLORS[priority] }} aria-hidden />
                      {t('taskMenu.priorityItem', { priority })}
                    </label>
                  ))}
                </div>
              ) : null}
              {viewType !== 'label' ? (
                <div className={styles.row}>
                  <span id={ids.labelLabel}>{t('viewOptions.filters.label')}</span>
                  <button
                    type="button"
                    className={styles.picker}
                    aria-expanded={picking === 'labels'}
                    aria-labelledby={`${ids.labelLabel} ${ids.labelValue}`}
                    onClick={() => setPicking((value) => (value === 'labels' ? null : 'labels'))}
                  >
                    <span id={ids.labelValue}>
                      {summary(filter.labelIds?.map((id) => labels.find((label) => label.id === id)?.name ?? id))}
                    </span>
                    <ChevronDown size={14} aria-hidden />
                  </button>
                </div>
              ) : null}
              {picking === 'labels' ? (
                <div className={styles.choices} role="group" aria-label={t('viewOptions.filters.label')}>
                  <input
                    className={styles.search}
                    value={labelQuery}
                    onChange={(event) => setLabelQuery(event.target.value)}
                    placeholder={t('viewOptions.labelSearch')}
                    aria-label={t('viewOptions.labelSearch')}
                  />
                  {visibleLabels.map((label) => (
                    <label key={label.id} className={styles.choice}>
                      <input
                        type="checkbox"
                        checked={filter.labelIds?.includes(label.id) ?? false}
                        onChange={() => setFilter({ labelIds: toggleIn(filter.labelIds, label.id) })}
                      />
                      <Tag size={14} aria-hidden />
                      {label.name}
                    </label>
                  ))}
                </div>
              ) : null}
            </>
          ) : null}
        </section>

        {count > 0 ? (
          <button type="button" className={styles.reset} onClick={resetAll}>
            {t('viewOptions.resetAll')}
          </button>
        ) : null}
      </Popover>
    </>
  )
}
