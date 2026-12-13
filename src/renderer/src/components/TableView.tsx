import { Fragment } from 'react'
import { Check, ChevronDown, ChevronRight, ListTree, Plus } from 'lucide-react'
import { isUncompletable, taskDisplayContent } from '@shared/postpone'
import { deadlineText } from '../lib/deadline'
import { formatDue } from '../lib/format'
import type { TaskNode, ViewGroup } from '../lib/selectors'
import { subtaskStats } from '../lib/subtaskStats'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { useTaskMenu } from './TaskMenuArea'
import { RichText } from './RichText'
import styles from './TableView.module.css'

/**
 * The "Tabela" layout, as the original's (plan E80): Tarefa | Data | Prazo,
 * subtasks under their parent behind a "done/total" toggle, and "Adicionar
 * tarefa" at the end. Kept in the view's options, like the calendar.
 */
export function TableView({
  groups,
  now,
  timeFormat,
  addDefaults
}: {
  groups: ViewGroup[]
  now: Date
  timeFormat: '12' | '24'
  addDefaults: { projectId?: string | null }
}): React.JSX.Element {
  const t = useT()
  const openQuickAdd = useAppStore((state) => state.openQuickAdd)
  const showGroupTitles = groups.length > 1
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
        {groups.map((group) => (
          <Fragment key={group.id}>
            {showGroupTitles ? (
              <tr className={styles.groupRow}>
                <th scope="colgroup" colSpan={3}>
                  {group.title}
                </th>
              </tr>
            ) : null}
            {group.tasks.map((task) => (
              <TableTaskRows key={task.id} task={task} depth={0} now={now} timeFormat={timeFormat} />
            ))}
          </Fragment>
        ))}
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

function TableTaskRows({
  task,
  depth,
  now,
  timeFormat
}: {
  task: TaskNode
  depth: number
  now: Date
  timeFormat: '12' | '24'
}): React.JSX.Element {
  const t = useT()
  const openTask = useAppStore((state) => state.openTask)
  const toggleTask = useAppStore((state) => state.toggleTask)
  const stats = useAppStore((state) => subtaskStats(state.tasks).get(task.id))
  const { done, total } = stats ?? { done: 0, total: 0 }
  const open = useAppStore((state) => !state.collapsedTaskIds.includes(task.id))
  const toggleSubtasks = (): void => {
    if (task.children.length) useAppStore.getState().toggleCollapsed(task.id)
  }
  const { areaProps, menu } = useTaskMenu(task, undefined, { toggleSubtasks })
  const content = taskDisplayContent(task.content)
  return (
    <>
      <tr className={styles.row} data-table-task={task.id} {...areaProps}>
        <td>
          <div className={styles.taskCell} style={{ paddingLeft: depth * 24 }}>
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
            <button type="button" className={styles.title} data-task-title="" data-task-focus={task.id} onClick={() => openTask(task.id)}>
              <RichText text={content} mode="inline" />
            </button>
            {total > 0 ? (
              <button
                type="button"
                className={styles.subtasks}
                aria-expanded={open}
                aria-label={t('board.subtasksDone', { done, total })}
                onClick={toggleSubtasks}
              >
                <ListTree size={11} aria-hidden />
                {done}/{total}
                {open ? <ChevronDown size={11} aria-hidden /> : <ChevronRight size={11} aria-hidden />}
              </button>
            ) : null}
          </div>
          {menu}
        </td>
        <td className={styles.dateCell}>{formatDue(task, now, timeFormat) ?? ''}</td>
        <td className={styles.dateCell}>{deadlineText(task.deadline, now, timeFormat)}</td>
      </tr>
      {open
        ? task.children.map((child) => (
            <TableTaskRows key={child.id} task={child} depth={depth + 1} now={now} timeFormat={timeFormat} />
          ))
        : null}
    </>
  )
}
