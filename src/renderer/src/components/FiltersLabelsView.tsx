import { useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Droplet, ExternalLink, Link2, MoreHorizontal, Plus, Tag } from 'lucide-react'
import { useClock } from '../lib/clock'
import { colorVar } from '../lib/colors'
import { runFilter } from '../lib/filter'
import { computeCounts } from '../lib/selectors'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { FilterDialog } from './FilterDialog'
import { InlineNameForm } from './InlineNameForm'
import { Menu } from './Menu'
import { ViewHistoryArrows } from './ViewHistoryArrows'
import styles from './FiltersLabelsView.module.css'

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
  const labelCounts = useMemo(() => computeCounts(tasks, now).byLabel, [tasks, now])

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
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen((open) => !open)}
              >
                {filtersOpen ? <ChevronDown size={16} aria-hidden /> : <ChevronRight size={16} aria-hidden />}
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
                {filters.map((filter) => (
                  <li key={filter.id}>
                    <button
                      type="button"
                      className={styles.row}
                      onClick={() => setActiveView({ type: 'filter', id: filter.id })}
                    >
                      <Droplet size={16} aria-hidden style={{ color: colorVar(filter.color) }} />
                      <span className={styles.name}>{filter.name}</span>
                      {filterCounts.get(filter.id) ? (
                        <span className={styles.count}>{filterCounts.get(filter.id)}</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section aria-labelledby="filters-labels-labels">
            <div className={styles.groupHeader}>
              <button
                type="button"
                className={styles.toggle}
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
                {labels.map((label) => (
                  <li key={label.id}>
                    <button
                      type="button"
                      className={styles.row}
                      onClick={() => setActiveView({ type: 'label', id: label.id })}
                    >
                      <Tag size={16} aria-hidden style={{ color: colorVar(label.color) }} />
                      <span className={styles.name}>{label.name}</span>
                      {labelCounts.get(label.id) ? <span className={styles.count}>{labelCounts.get(label.id)}</span> : null}
                    </button>
                  </li>
                ))}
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
    </div>
  )
}
