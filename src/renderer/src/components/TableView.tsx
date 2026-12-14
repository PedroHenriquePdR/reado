import { Fragment, useLayoutEffect, useMemo, useState, type CSSProperties } from 'react'
import { Check, ChevronDown, ChevronRight, ListTree, Plus } from 'lucide-react'
import { isUncompletable, taskDisplayContent } from '@shared/postpone'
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
  addDefaults
}: {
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
    <table className={styles.table}>
      <thead>
        <tr>
          <th scope="col">{t('tableView.task')}</th>
          <th scope="col" className={styles.dateColumn}>{t('tableView.date')}</th>
          <th scope="col" className={styles.dateColumn}>{t('tableView.deadline')}</th>
        </tr>
      </thead>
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
            <button type="button" className={styles.add} onClick={() => openQuickAdd(addDefaults)}>
              <Plus size={16} aria-hidden />
              {t('tableView.addTask')}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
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
  const toggleTask = useAppStore((state) => state.toggleTask)
  const stats = useAppStore((state) => subtaskStats(state.tasks).get(task.id))
  const { done, total } = stats ?? { done: 0, total: 0 }
  const open = !collapsed
  const toggleSubtasks = (): void => {
    if (task.children.length) useAppStore.getState().toggleCollapsed(task.id)
  }
  const { areaProps, menu } = useTaskMenu(task, undefined, { toggleSubtasks })
  const content = taskDisplayContent(task.content)
  return (
    <tr className={styles.row} data-table-task={task.id} data-selected={selection.selected} {...areaProps}>
      <td>
        <div className={styles.taskCell} style={{ '--depth': depth } as CSSProperties}>
          {selection.control}
          {isUncompletable(task.content) ? null : (
            <button
              type="button"
              className={styles.checkbox}
              onClick={() => void toggleTask(task.id, !task.isCompleted)}
              aria-label={t('board.completeNamed', { name: content })}
            >
              <Check size={11} strokeWidth={3} />
            </button>
          )}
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
      <td className={styles.dateCell}>{formatDue(task, now, timeFormat) ?? ''}</td>
      <td className={styles.dateCell}>{deadlineText(task.deadline, now, timeFormat)}</td>
    </tr>
  )
}
