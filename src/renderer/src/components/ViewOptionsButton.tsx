import { useId, useRef, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import {
  DEFAULT_VIEW_OPTIONS,
  SORTS,
  groupingsFor,
  isDefaultViewOptions,
  isManualOrder,
  type GroupBy,
  type ListViewType,
  type SortBy,
  type ViewOptions
} from '@shared/view-options'
import { useT } from '../lib/useT'
import { Popover } from './Popover'
import styles from './ViewOptionsButton.module.css'

interface ViewOptionsButtonProps {
  viewType: ListViewType
  options: ViewOptions
  onChange: (options: ViewOptions) => void
}

/** "Opções de visão": sort and group the current list (plan E17a). */
export function ViewOptionsButton({
  viewType,
  options,
  onChange
}: ViewOptionsButtonProps): React.JSX.Element {
  const t = useT()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const groupId = useId()
  const sortId = useId()
  const directionId = useId()
  const groupings = groupingsFor(viewType)

  const groupLabel = (group: GroupBy): string =>
    group === 'default' ? t(`viewOptions.defaultGroup.${viewType}`) : t(`viewOptions.groups.${group}`)
  const sortLabel = (sort: SortBy): string => t(`viewOptions.sorts.${sort}`)

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={styles.trigger}
        data-active={!isDefaultViewOptions(options)}
        onClick={() => setOpen((value) => !value)}
        aria-label={t('viewOptions.button')}
        title={t('viewOptions.button')}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <SlidersHorizontal size={15} />
      </button>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={triggerRef}
        label={t('viewOptions.title')}
        placement="bottom-end"
        className={styles.popover}
      >
        <h2 className={styles.title}>{t('viewOptions.title')}</h2>
        {groupings.length > 1 ? (
          <div className={styles.field}>
            <label htmlFor={groupId}>{t('viewOptions.groupBy')}</label>
            <select
              id={groupId}
              value={options.groupBy}
              onChange={(event) => onChange({ ...options, groupBy: event.target.value as GroupBy })}
            >
              {groupings.map((group) => (
                <option key={group} value={group}>
                  {groupLabel(group)}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div className={styles.field}>
          <label htmlFor={sortId}>{t('viewOptions.sortBy')}</label>
          <select
            id={sortId}
            value={options.sortBy}
            onChange={(event) => onChange({ ...options, sortBy: event.target.value as SortBy })}
          >
            {SORTS.map((sort) => (
              <option key={sort} value={sort}>
                {sortLabel(sort)}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.field}>
          <label htmlFor={directionId}>{t('viewOptions.direction')}</label>
          <select
            id={directionId}
            value={options.sortDirection}
            disabled={options.sortBy === 'manual'}
            onChange={(event) =>
              onChange({ ...options, sortDirection: event.target.value === 'desc' ? 'desc' : 'asc' })
            }
          >
            <option value="asc">{t('viewOptions.asc')}</option>
            <option value="desc">{t('viewOptions.desc')}</option>
          </select>
        </div>
        {!isManualOrder(options) ? <p className={styles.hint}>{t('viewOptions.dragHint')}</p> : null}
        {!isDefaultViewOptions(options) ? (
          <button
            type="button"
            className={styles.reset}
            onClick={() => onChange(DEFAULT_VIEW_OPTIONS)}
          >
            {t('viewOptions.reset')}
          </button>
        ) : null}
      </Popover>
    </>
  )
}
