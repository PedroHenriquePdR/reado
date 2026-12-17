import { Fragment, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ListTree, Plus } from 'lucide-react'
import { taskDisplayContent } from '@shared/postpone'
import type { ViewOptions } from '@shared/view-options'
import { useLayer } from '../lib/layers'
import { TaskCheck } from './TaskCheck'
import { deadlineText } from '../lib/deadline'
import { formatDue } from '../lib/format'
import { taskTarget } from '../lib/taskKeys'
import { groupRowLimits, type FlatRow } from '../lib/taskTree'
import { subtaskStats } from '../lib/subtaskStats'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { useTaskSelection } from './TaskSelection'
import { useTaskMenu } from './TaskMenuArea'
import { RichText } from './RichText'
import listStyles from './MainView.module.css'
import styles from './TableView.module.css'

// Moving a task to another group remounts its row. Keep the edited
// column, or the next visible cell when the task leaves the filter.
function useTableFocus(
  groups: { rows: FlatRow[] }[],
  limit: number,
  pageSize: number,
  setLimit: (size: number) => void
) {
  const table = useRef<HTMLTableElement>(null)
  const last = useRef<{ cell: HTMLElement; id: string; column: number; index: number } | null>(null)
  useLayoutEffect(() => {
    const remember = (event: FocusEvent) => {
      last.current = null
      const cell = event.target
      const root = table.current
      if (!(cell instanceof HTMLElement) || !root?.contains(cell)) return
      if (cell.matches(':focus-visible')) cell.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      const column = cell.closest('td')?.cellIndex
      const row = cell.closest<HTMLTableRowElement>('tr[data-table-task]')
      if (!column || !row) return
      last.current = {
        cell, id: row.dataset.tableTask!, column,
        index: Array.from(root.querySelectorAll('[data-table-task]')).indexOf(row)
      }
    }
    document.addEventListener('focusin', remember, true)
    return () => document.removeEventListener('focusin', remember, true)
  }, [])
  useLayoutEffect(() => {
    const origin = last.current
    const root = table.current
    if (!origin || !root || root.closest('[inert]')) return
    if (document.activeElement !== origin.cell &&
        (origin.cell.isConnected || document.activeElement !== document.body)) return
    const index = groups.flatMap(group => group.rows).findIndex(row => row.node.id === origin.id)
    if (index >= limit) {
      setLimit((Math.floor(index / pageSize) + 1) * pageSize)
      return
    }
    if (origin.cell === document.activeElement && index === origin.index) return
    const rows = root.querySelectorAll<HTMLTableRowElement>('[data-table-task]')
    const current = index >= 0 ? index : Math.min(origin.index, rows.length - 1)
    const target = rows[current]?.cells[origin.column]?.querySelector('button') ??
      root.querySelector<HTMLButtonElement>('[data-table-add]')
    origin.index = current
    target?.focus()
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [groups, limit, pageSize, setLimit])
  return table
}

/**
 * The "Tabela" layout, as the original's (plan E80): Tarefa | Data | Prazo,
 * subtasks under their parent behind a "done/total" toggle, and "Adicionar
 * tarefa" at the end. Kept in the view's options, like the calendar.
 */
export function TableView({
  groups,
  pageSize,
  now,
  timeFormat,
  options,
  onChange,
  addDefaults
}: TableOptions & {
  groups: { id: string; title: string; rows: FlatRow[] }[]
  pageSize: number
  now: Date
  timeFormat: '12' | '24'
  addDefaults: { projectId?: string | null }
}): React.JSX.Element {
  const t = useT()
  const openQuickAdd = useAppStore((state) => state.openQuickAdd)
  const showGroupTitles = groups.length > 1
  const [limit, setLimit] = useState(pageSize)
  const table = useTableFocus(groups, limit, pageSize, setLimit)
  const counts = useMemo(() => groups.map((group) => group.rows.length), [groups])
  const total = counts.reduce((sum, n) => sum + n, 0)
  const limits = groupRowLimits(counts, limit)
  const revealId = useAppStore((state) => state.revealTaskId)
  useLayoutEffect(() => {
    if (!revealId) return
    let offset = 0
    for (const group of groups) {
      const index = group.rows.findIndex((row) => row.node.id === revealId)
      if (index < 0) {
        offset += group.rows.length
        continue
      }
      if (offset + index >= limit) {
        setLimit((Math.floor((offset + index) / pageSize) + 1) * pageSize)
        return
      }
      const target = taskTarget(revealId)
      target?.focus()
      target?.scrollIntoView({ block: 'nearest' })
      useAppStore.getState().clearReveal()
      return
    }
  }, [revealId, groups, limit, pageSize])
  return (
    <table ref={table} className={styles.table}>
      <TableHead options={options} onChange={onChange} />
      <tbody>
        {groups.map((group, index) => limits[index] > 0 && (
          <Fragment key={group.id}>
            {showGroupTitles ? (
              <tr className={styles.groupRow}>
                <th scope="colgroup" colSpan={3}>
                  {group.title}
                </th>
              </tr>
            ) : null}
            {group.rows.slice(0, limits[index]).map((row) => (
              <TableTaskRow key={row.node.id} row={row} now={now} timeFormat={timeFormat} />
            ))}
          </Fragment>
        ))}
        {limit < total ? (
          <tr>
            <td colSpan={3}>
              <div className={listStyles.loadMoreWrap}>
                <button className={listStyles.loadMore} type="button" onClick={() => setLimit((n) => n + pageSize)}>
                  {t('mainView.showMore')}
                  <span>{t('mainView.showMoreCount', { shown: limit, total })}</span>
                </button>
              </div>
            </td>
          </tr>
        ) : null}
        <tr>
          <td colSpan={3}>
            <button type="button" data-table-add="" className={styles.add} onClick={() => openQuickAdd(addDefaults)}>
              <Plus size={16} aria-hidden />
              {t('tableView.addTask')}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  )
}

type TableSort = 'name' | 'dueDate' | 'deadline'
interface TableOptions {
  options: ViewOptions
  onChange: (edit: (current: ViewOptions) => ViewOptions) => void
}

function TableHead({ options, onChange }: TableOptions) {
  const t = useT()
  const columns = [
    ['name', t('tableView.task')],
    ['dueDate', t('tableView.date')],
    ['deadline', t('tableView.deadline')]
  ] as const
  const sort = (key: TableSort): void => {
    onChange(current => {
      if (current.sortBy !== key) return { ...current, sortBy: key, sortDirection: 'asc' }
      if (current.sortDirection === 'asc') return { ...current, sortDirection: 'desc' }
      return { ...current, sortBy: 'manual', sortDirection: 'asc' }
    })
  }
  return (
    <thead>
      <tr>
        {columns.map(([key, label]) => {
          const sorted = options.sortBy === key
          const descending = sorted && options.sortDirection === 'desc'
          const Arrow = descending ? ArrowDown : ArrowUp
          return (
            <th key={key} scope="col" aria-sort={sorted ? descending ? 'descending' : 'ascending' : undefined}>
              <button type="button" className={styles.sort} onClick={() => sort(key)}>
                {label}
                <Arrow size={14} aria-hidden />
              </button>
              {key !== 'deadline' ? <ColumnHandle column={key} label={label} /> : null}
            </th>
          )
        })}
      </tr>
    </thead>
  )
}

/** Widths belong to this mounted view. Keep pointer movement and the
 * ResizeObserver local to the header instead of rendering every task. */
function ColumnHandle({ column, label }: { column: 'name' | 'dueDate'; label: string }) {
  const t = useT()
  const minimum = column === 'name' ? 360 : 110
  const maximum = 4096
  const property = column === 'name' ? '--task-width' : '--date-width'
  const ref = useRef<HTMLSpanElement>(null)
  const [width, setWidth] = useState(minimum)
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ x: number; width: number; original: string; id: number } | null>(null)
  useLayoutEffect(() => {
    const cell = ref.current!.closest('th')!
    const read = () => setWidth(cell.offsetWidth)
    read()
    const observer = new ResizeObserver(read)
    observer.observe(cell)
    return () => observer.disconnect()
  }, [])
  const resize = (value: number | string) => {
    const table = ref.current?.closest('table')
    const next = typeof value === 'string' ? value : Math.min(maximum, Math.max(minimum, Math.round(value))) + 'px'
    table?.style.setProperty(property, next)
  }
  const finish = (cancel: boolean) => {
    if (!drag.current) return
    const { id, original } = drag.current
    drag.current = null
    if (cancel) resize(original)
    if (ref.current?.hasPointerCapture(id)) ref.current.releasePointerCapture(id)
    setDragging(false)
  }
  useLayer(dragging, 'popover', () => finish(true))
  return (
    <span
      ref={ref}
      className={styles.handle}
      role="separator"
      aria-label={t('tableView.resize', { column: label })}
      aria-orientation="vertical"
      aria-valuemin={minimum}
      aria-valuemax={maximum}
      aria-valuenow={width}
      tabIndex={0}
      onKeyDown={event => {
        if (drag.current || event.altKey || event.metaKey || event.ctrlKey) return
        const current = event.currentTarget.closest('th')!.offsetWidth
        switch (event.key) {
          case 'ArrowLeft': resize(current - 10); break
          case 'ArrowRight': resize(current + 10); break
          case 'Home': resize(minimum); break
          case 'End': resize(maximum); break
          case 'Enter': resize(''); break
          default: return
        }
        event.preventDefault()
        event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }}
      onDoubleClick={() => resize('')}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0 || drag.current) return
        event.preventDefault()
        const handle = event.currentTarget
        handle.focus({ preventScroll: true })
        handle.setPointerCapture(event.pointerId)
        drag.current = {
          id: event.pointerId,
          x: event.clientX,
          width: handle.closest('th')!.offsetWidth,
          original: handle.closest('table')!.style.getPropertyValue(property)
        }
        setDragging(true)
      }}
      onPointerMove={event => {
        const start = drag.current
        if (start && start.id === event.pointerId) resize(start.width + event.clientX - start.x)
      }}
      onPointerUp={event => { if (drag.current?.id === event.pointerId) finish(false) }}
      onPointerCancel={event => { if (drag.current?.id === event.pointerId) finish(true) }}
      onLostPointerCapture={event => { if (drag.current?.id === event.pointerId) finish(true) }}
    />
  )
}

function TableTaskRow({
  row,
  now,
  timeFormat
}: {
  row: FlatRow
  now: Date
  timeFormat: '12' | '24'
}): React.JSX.Element {
  const t = useT()
  const { node: task, depth, collapsed } = row
  const selection = useTaskSelection(task.id)
  const due = formatDue(task, now, timeFormat)
  const deadline = deadlineText(task.deadline, now, timeFormat)
  const stats = useAppStore((state) => subtaskStats(state.tasks).get(task.id))
  const { done, total } = stats ?? { done: 0, total: 0 }
  const open = !collapsed
  const toggleSubtasks = (): void => {
    if (task.children.length) useAppStore.getState().toggleCollapsed(task.id)
  }
  const { areaProps, menu, openAction } = useTaskMenu(task, undefined, { toggleSubtasks })
  const content = taskDisplayContent(task.content)
  return (
    <tr className={styles.row} data-table-task={task.id} data-selected={selection.selected} {...areaProps}>
      <td>
        <div className={styles.taskCell} style={{ '--depth': depth } as CSSProperties}>
          {selection.control}
          <TaskCheck
            task={task}
            label={t(task.isCompleted ? 'board.reopenNamed' : 'board.completeNamed', { name: content })}
          />
          <button type="button" className={styles.title} title={content} data-task-title="" data-task-focus={task.id} onClick={selection.open}>
            <RichText text={content} mode="inline" />
          </button>
          {total > 0 ? (
            <button
              type="button"
              className={styles.subtasks}
              aria-expanded={open}
              disabled={!row.hasChildren}
              aria-label={t('board.subtasksDone', { done, total })}
              onClick={toggleSubtasks}
            >
              <ListTree size={11} aria-hidden />
              <span>{done}/{total}</span>
              {open ? <ChevronDown size={11} aria-hidden /> : <ChevronRight size={11} aria-hidden />}
            </button>
          ) : null}
        </div>
        {menu}
      </td>
      <td>
        <button
          type="button"
          className={styles.dateCell}
          aria-haspopup="dialog"
          aria-label={t('dueDatePicker.trigger', { value: due || t('dueDatePicker.noDate') })}
          data-empty-cell={due ? undefined : ''}
          onClick={event => openAction('schedule', event.currentTarget)}
        >
          {due || <Plus size={16} aria-hidden />}
        </button>
      </td>
      <td>
        <button
          type="button"
          className={styles.dateCell}
          aria-haspopup="dialog"
          aria-label={t('deadline.trigger', { value: deadline || t('deadline.none') })}
          data-empty-cell={deadline ? undefined : ''}
          onClick={event => openAction('deadline', event.currentTarget)}
        >
          {deadline || <Plus size={16} aria-hidden />}
        </button>
      </td>
    </tr>
  )
}
