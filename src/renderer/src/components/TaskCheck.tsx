import type { CSSProperties } from 'react'
import clsx from 'clsx'
import { Check } from 'lucide-react'
import { isUncompletable } from '@shared/postpone'
import type { Task } from '@shared/types'
import { PRIORITY_COLORS } from '../lib/colors'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import styles from './TaskCheck.module.css'

interface TaskCheckProps {
  task: Task
  className?: string
  tabIndex?: number
  label?: string
}

/** The list and the detail use the same completion control (E40c, E63, E119). */
export function TaskCheck({ task, className, tabIndex, label }: TaskCheckProps): React.JSX.Element {
  const t = useT()
  const toggleTask = useAppStore((state) => state.toggleTask)
  if (isUncompletable(task.content)) return <span className={clsx(styles.spacer, className)} aria-hidden />
  return (
    <button
      type="button"
      tabIndex={tabIndex}
      className={clsx(styles.checkbox, task.isCompleted && styles.checked, className)}
      data-priority={task.priority < 4 ? task.priority : undefined}
      style={task.priority < 4 ? ({ '--priority': PRIORITY_COLORS[task.priority] } as CSSProperties) : undefined}
      onClick={() => void toggleTask(task.id, !task.isCompleted)}
      aria-label={label ?? (task.isCompleted ? t('taskPanel.reopen') : t('taskPanel.complete'))}
      title={task.isRecurring ? t('taskRow.recurringHint') : undefined}
    >
      <Check className={styles.checkIcon} size={9} strokeWidth={3} />
    </button>
  )
}
