import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { Filter, Label } from '@shared/types'
import { ArrowDownToLine, ArrowUpToLine, ChevronDown, ChevronRight, Droplet, ExternalLink, Link2, ListFilter, MoreHorizontal, Pencil, Plus, Star, Tag, Trash2 } from 'lucide-react'
import { useClock } from '../lib/clock'
import { colorVar } from '../lib/colors'
import { runFilter } from '../lib/filter'
import { computeCounts } from '../lib/selectors'
import { useT } from '../lib/useT'
import { orderBetween } from '../lib/taskTree'
import { useAppStore } from '../store/appStore'
import { EditLabelDialog } from './EditLabelDialog'
import { FilterDialog } from './FilterDialog'
import { InlineNameForm } from './InlineNameForm'
import { Menu, type MenuEntry } from './Menu'
import { ViewHistoryArrows } from './ViewHistoryArrows'
import styles from './FiltersLabelsView.module.css'

type RowKind = 'label' | 'filter'
type RowTarget = { kind: RowKind; id: string }
type Point = { x: number; y: number }

function SavedRow({ kind, item, count, menuOpen, groupRef, onOpen, onFavorite, onEdit, onMenu }: {
  kind: RowKind
  item: Label | Filter
  count: number
  menuOpen: boolean
  groupRef: RefObject<HTMLButtonElement | null>
  onOpen: () => void
  onFavorite: () => void
  onEdit: () => void
  onMenu: (anchor: HTMLButtonElement, point: Point | null) => void
}): React.JSX.Element {
  const t = useT()
  const rowRef = useRef<HTMLLIElement>(null)
  // A deletion can finish after the user has moved on. Restore focus only
  // when the outgoing row still owns it, before React detaches that row.
  useLayoutEffect(() => {
    const row = rowRef.current
    return () => {
      if (row?.contains(document.activeElement)) groupRef.current?.focus()
    }
  }, [groupRef])

  const nameId = useId()
  const countId = useId()
  const Icon = kind === 'filter' ? Droplet : Tag
  const favorite = item.isFavorite ? t('menus.label.unfavorite') : t('menus.label.favorite')
  const edit = kind === 'filter' ? t('menus.filter.edit') : t('menus.label.edit')
  const menu = kind === 'filter' ? t('menus.filter.label') : t('menus.label.label')
  return (
    <li
      ref={rowRef}
      className={styles.row}
      data-menu-open={menuOpen || undefined}
      onContextMenu={(event) => {
        if (event.defaultPrevented || !(event.target instanceof Element)) return
        event.preventDefault()
        const anchor = event.target.closest('button') ?? event.currentTarget.querySelector('button')
        if (anchor) onMenu(anchor, { x: event.clientX, y: event.clientY })
      }}
      onKeyDown={(event) => {
        if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return
        if (!(event.target instanceof HTMLButtonElement)) return
        event.preventDefault()
        event.stopPropagation()
        onMenu(event.target, null)
      }}
    >
      <button
        type="button"
        className={styles.open}
        aria-labelledby={nameId}
        aria-describedby={count ? countId : undefined}
        onClick={onOpen}
      >
        <Icon size={24} aria-hidden style={{ color: colorVar(item.color) }} />
        <span id={nameId} className={styles.name}>{item.name}</span>
        {count > 0 ? <span className={styles.count} id={countId}>{count}</span> : null}
      </button>
      <div className={styles.actions}>
        <button type="button" aria-label={favorite} aria-describedby={nameId} title={favorite} onClick={onFavorite}>
          <Star size={24} aria-hidden fill={item.isFavorite ? 'currentColor' : 'none'} />
        </button>
        <button type="button" aria-label={edit} aria-describedby={nameId} title={edit} onClick={onEdit}>
          <Pencil size={24} aria-hidden />
        </button>
        <button
          type="button"
          aria-label={menu}
          aria-describedby={nameId}
          title={t('filtersLabels.more')}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={(event) => onMenu(event.currentTarget, null)}
        >
          <MoreHorizontal size={24} aria-hidden />
        </button>
      </div>
    </li>
  )
}

/**
 * "Filtros e Etiquetas" as the original (plan E53, g v): the saved filters
 * and the labels in two collapsible groups, each with "+" and the count of
 * open tasks.
 */
export function FiltersLabelsView(): React.JSX.Element {
  const t = useT()
  const tasks = useAppStore((state) => state.tasks)
  const projects = useAppStore((state) => state.projects)
  const sections = useAppStore((state) => state.sections)
  const labels = useAppStore((state) => state.labels)
  const filters = useAppStore((state) => state.filters)
  const startOfWeek = useAppStore((state) => state.settings.startOfWeek)
  const setActiveView = useAppStore((state) => state.setActiveView)
  const createLabel = useAppStore((state) => state.createLabel)
  const now = useClock()
  const [filtersOpen, setFiltersOpen] = useState(true)
  const [moreOpen, setMoreOpen] = useState(false)
  // Where "Adicionar etiqueta acima/abaixo" puts the new label (plan E78).
  const [insertLabel, setInsertLabel] = useState<{ id: string; position: 'above' | 'below' } | null>(null)
  const [editing, setEditing] = useState<RowTarget | null>(null)
  const [rowMenu, setRowMenu] = useState<(RowTarget & { point: Point | null; key: number }) | null>(null)
  const rowAnchor = useRef<HTMLButtonElement>(null)
  const updateLabel = useAppStore((state) => state.updateLabel)
  const updateFilter = useAppStore((state) => state.updateFilter)
  const deleteLabel = useAppStore((state) => state.deleteLabel)
  const deleteFilter = useAppStore((state) => state.deleteFilter)
  const toggleFavorite = (kind: RowKind, item: Label | Filter): void => {
    const patch = { id: item.id, isFavorite: !item.isFavorite }
    if (kind === 'label') void updateLabel(patch)
    else void updateFilter(patch)
  }
  const rowMenuItems = (): MenuEntry[] => {
    if (!rowMenu) return []
    const item = rowMenu.kind === 'label' ? labels.find((entry) => entry.id === rowMenu.id) : filters.find((entry) => entry.id === rowMenu.id)
    if (!item) return []
    const path = `${rowMenu.kind}/${item.id}`
    const insertItems: MenuEntry[] =
      rowMenu.kind === 'label'
        ? [
            {
              id: 'addAbove',
              label: t('filtersLabels.addLabelAbove'),
              icon: <ArrowUpToLine size={14} />,
              onSelect: () => setInsertLabel({ id: item.id, position: 'above' })
            },
            {
              id: 'addBelow',
              label: t('filtersLabels.addLabelBelow'),
              icon: <ArrowDownToLine size={14} />,
              onSelect: () => setInsertLabel({ id: item.id, position: 'below' })
            },
            { id: 'insertSeparator', separator: true }
          ]
        : []
    return [
      ...insertItems,
      {
        id: 'edit',
        label: t('filtersLabels.editRow'),
        icon: <Pencil size={14} />,
        onSelect: () => setEditing({ kind: rowMenu.kind, id: item.id })
      },
      {
        id: 'favorite',
        label: item.isFavorite ? t('menus.label.unfavorite') : t('menus.label.favorite'),
        icon: <Star size={14} fill={item.isFavorite ? 'currentColor' : 'none'} />,
        onSelect: () => toggleFavorite(rowMenu.kind, item)
      },
      {
        id: 'link',
        label: rowMenu.kind === 'label' ? t('filtersLabels.copyLabelLink') : t('filtersLabels.copyFilterLink'),
        icon: <Link2 size={14} />,
        onSelect: () => void copyLink(`reado://${path}`, t('filtersLabels.itemLinkCopied'))
      },
      {
        id: 'newWindow',
        label: t('menus.newWindow'),
        hint: 'Ctrl+Shift+N',
        icon: <ExternalLink size={14} />,
        onSelect: () => void window.rea.desktop.openWindow(path)
      },
      { id: 'separator', separator: true },
      {
        id: 'delete',
        label: rowMenu.kind === 'label' ? t('menus.label.delete') : t('menus.filter.delete'),
        icon: <Trash2 size={14} />,
        danger: true,
        onSelect: () => void (rowMenu.kind === 'label' ? deleteLabel(item.id) : deleteFilter(item.id))
      }
    ]
  }
  const moreRef = useRef<HTMLButtonElement>(null)
  const copyLink = useAppStore((state) => state.copyLink)
  const [labelsOpen, setLabelsOpen] = useState(true)
  const [addingFilter, setAddingFilter] = useState(false)
  const [addingLabel, setAddingLabel] = useState(false)

  const filterCounts = useMemo(
    () =>
      new Map(
        filters.map((filter) => [
          filter.id,
          runFilter(filter.query, { tasks, projects, labels, sections, now, startOfWeek }).tasks.filter(
            (task) => !task.isCompleted
          ).length
        ])
      ),
    [filters, tasks, projects, labels, sections, now, startOfWeek]
  )
  const filterToggle = useRef<HTMLButtonElement>(null)
  const labelToggle = useRef<HTMLButtonElement>(null)
  const items = rowMenuItems()
  useEffect(() => {
    if (!rowMenu || items.length > 0) return
    setRowMenu(null)
    const toggle = rowMenu.kind === 'filter' ? filterToggle : labelToggle
    toggle.current?.focus()
  }, [rowMenu, items.length])

  const labelCounts = useMemo(() => computeCounts(tasks, now).byLabel, [tasks, now])

  const renderRow = (kind: RowKind, item: Label | Filter): React.JSX.Element => {
    const { id } = item
    const open = rowMenu?.kind === kind && rowMenu.id === id
    return (
      <SavedRow
        key={id}
        kind={kind}
        item={item}
        count={(kind === 'label' ? labelCounts : filterCounts).get(id) ?? 0}
        menuOpen={open}
        groupRef={kind === 'label' ? labelToggle : filterToggle}
        onOpen={() => setActiveView({ type: kind, id })}
        onFavorite={() => {
          setRowMenu(null)
          toggleFavorite(kind, item)
        }}
        onEdit={() => {
          setRowMenu(null)
          setEditing({ kind, id })
        }}
        onMenu={(anchor, point) => {
          if (open && !point && rowAnchor.current === anchor) {
            setRowMenu(null)
            return
          }
          rowAnchor.current = anchor
          setRowMenu((previous) => ({ kind, id, point, key: (previous?.key ?? 0) + 1 }))
        }}
      />
    )
  }

  return (
    <div className={styles.view}>
      <header className={styles.header}>
        <ViewHistoryArrows />
        {/* As the original's "···": the link to this view (plan E59). */}
        <button
          ref={moreRef}
          type="button"
          className={styles.more}
          aria-haspopup="menu"
          aria-expanded={moreOpen}
          aria-label={t('filtersLabels.more')}
          title={t('filtersLabels.more')}
          onClick={() => setMoreOpen((open) => !open)}
        >
          <MoreHorizontal size={18} aria-hidden />
        </button>
        <Menu
          open={moreOpen}
          onClose={() => setMoreOpen(false)}
          anchorRef={moreRef}
          label={t('filtersLabels.more')}
          items={[
            {
              id: 'copyLink',
              label: t('filtersLabels.copyLink'),
              icon: <Link2 size={14} />,
              onSelect: () => void copyLink('reado://filters-labels', t('filtersLabels.linkCopied'))
            },
            {
              // As the original (plan E70).
              id: 'newWindow',
              label: t('menus.newWindow'),
              hint: 'Ctrl+Shift+N',
              icon: <ExternalLink size={14} />,
              onSelect: () => void window.rea.desktop.openWindow('filters-labels')
            }
          ]}
        />
      </header>
      <div className={styles.scroll}>
        <div className={styles.content}>
          <h1 className={styles.title}>{t('filtersLabels.title')}</h1>

          <section aria-labelledby="filters-labels-filters">
            <div className={styles.groupHeader}>
              <button
                type="button"
                className={styles.toggle}
                ref={filterToggle}
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen((open) => !open)}
              >
                {filtersOpen ? <ChevronDown size={16} aria-hidden /> : <ChevronRight size={16} aria-hidden />}
                <span className={styles.filterBadge}><ListFilter size={16} aria-hidden /></span>
                <span id="filters-labels-filters">{t('filtersLabels.myFilters')}</span>
              </button>
              <button
                type="button"
                className={styles.add}
                onClick={() => setAddingFilter(true)}
                aria-label={t('sidebar.addFilter')}
                title={t('sidebar.addFilter')}
              >
                <Plus size={16} aria-hidden />
              </button>
            </div>
            {filtersOpen ? (
              <ul className={styles.list}>
                {filters.length === 0 ? <li className={styles.empty}>{t('filtersLabels.noFilters')}</li> : null}
                {filters.map((filter) => renderRow('filter', filter))}
              </ul>
            ) : null}
          </section>

          <section aria-labelledby="filters-labels-labels">
            <div className={styles.groupHeader}>
              <button
                type="button"
                className={styles.toggle}
                ref={labelToggle}
                aria-expanded={labelsOpen}
                onClick={() => setLabelsOpen((open) => !open)}
              >
                {labelsOpen ? <ChevronDown size={16} aria-hidden /> : <ChevronRight size={16} aria-hidden />}
                <span id="filters-labels-labels">{t('filtersLabels.labels')}</span>
              </button>
              <button
                type="button"
                className={styles.add}
                onClick={() => {
                  setLabelsOpen(true)
                  setAddingLabel(true)
                }}
                aria-label={t('sidebar.addLabel')}
                title={t('sidebar.addLabel')}
              >
                <Plus size={16} aria-hidden />
              </button>
            </div>
            {labelsOpen ? (
              <ul className={styles.list}>
                {labels.length === 0 && !addingLabel ? <li className={styles.empty}>{t('filtersLabels.noLabels')}</li> : null}
                {labels.flatMap((label, index) => {
                  const form = (position: 'above' | 'below'): React.JSX.Element | null =>
                    insertLabel?.id === label.id && insertLabel.position === position ? (
                      <li key={`insert-${position}`}>
                        <InlineNameForm
                          placeholder={t('sidebar.labelName')}
                          onSubmit={async (name) => {
                            const neighbor = position === 'above' ? labels[index - 1] : labels[index + 1]
                            const labelOrder =
                              position === 'above'
                                ? orderBetween(neighbor?.labelOrder ?? null, label.labelOrder)
                                : orderBetween(label.labelOrder, neighbor?.labelOrder ?? null)
                            const created = await createLabel(name, { labelOrder })
                            if (created) setInsertLabel(null)
                            return Boolean(created)
                          }}
                          onCancel={() => setInsertLabel(null)}
                        />
                      </li>
                    ) : null
                  return [form('above'), renderRow('label', label), form('below')].filter(Boolean)
                })}
                {addingLabel ? (
                  <li>
                    <InlineNameForm
                      placeholder={t('sidebar.labelName')}
                      onSubmit={async (name) => Boolean(await createLabel(name))}
                      onCancel={() => setAddingLabel(false)}
                    />
                  </li>
                ) : null}
              </ul>
            ) : null}
          </section>
        </div>
      </div>
      <FilterDialog open={addingFilter} onCancel={() => setAddingFilter(false)} />
      {/* "Editar" from a row's menu (plan E75). */}
      <EditLabelDialog
        open={editing?.kind === 'label'}
        label={editing?.kind === 'label' ? (labels.find((entry) => entry.id === editing.id) ?? null) : null}
        onCancel={() => setEditing(null)}
      />
      <FilterDialog
        open={editing?.kind === 'filter'}
        filter={editing?.kind === 'filter' ? (filters.find((entry) => entry.id === editing.id) ?? null) : null}
        onCancel={() => setEditing(null)}
      />
      {/* A row's context menu, as the original's (plan E74). */}
      <Menu
        key={rowMenu?.key}
        open={items.length > 0}
        onClose={() => setRowMenu(null)}
        anchorRef={rowAnchor}
        point={rowMenu?.point ?? null}
        label={rowMenu?.kind === 'filter' ? t('menus.filter.label') : t('menus.label.label')}
        items={items}
      />
    </div>
  )
}
