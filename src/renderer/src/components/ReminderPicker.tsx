import { useState, type ReactNode, type RefObject } from 'react'
import type { NewReminder } from '@shared/api'
import { formatDateKey, pad2, parseDateKey } from '@shared/date'
import { RELATIVE_REMINDER_MINUTES } from '@shared/reminders'
import type { Task } from '@shared/types'
import { formatRelativeReminder } from '../lib/reminders'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Popover } from './Popover'
import styles from './TaskDetailPanel.module.css'

interface ReminderPickerProps {
  task: Task
  open: boolean
  onClose: () => void
  anchorRef: RefObject<HTMLElement | null>
  reminderFocusRef?: RefObject<HTMLButtonElement | null>
  onAdd: (reminder: NewReminder) => boolean | Promise<boolean>
  children?: ReactNode
}

/** One picker for immediate additions in details and staged changes in the list. */
export function ReminderPicker({
  task, open, onClose, anchorRef, reminderFocusRef, onAdd, children
}: ReminderPickerProps): React.JSX.Element {
  const t = useT()
  const notify = useAppStore(state => state.notify)
  const [reminderAt, setReminderAt] = useState(() => defaultReminderValue(task))
  const [reminderMode, setReminderMode] = useState<'at' | 'before'>('at')
  const [beforeMinutes, setBeforeMinutes] = useState(30)
  const [pending, setPending] = useState(false)
  const add = async (): Promise<void> => {
    if (pending) return
    let input: NewReminder
    if (reminderMode === 'before') {
      if (!task.dueDatetime) return
      input = { relativeMinutes: beforeMinutes }
    } else {
      if (!reminderAt) return
      const date = new Date(reminderAt)
      if (Number.isNaN(date.getTime())) {
        notify(t('taskPanel.invalidReminderDate'))
        return
      }
      input = { remindAt: date.toISOString() }
    }
    setPending(true)
    try {
      if (await onAdd(input)) setReminderAt(defaultReminderValue(task))
    } finally {
      setPending(false)
    }
  }

  return (
    <Popover
      open={open}
      onClose={onClose}
      anchorRef={anchorRef}
      label={t('reminders.label')}
      placement="bottom-end"
      className={styles.reminderPopover}
    >
      <h3 className={styles.reminderTitle}>{t('reminders.label')}</h3>
      <div className={styles.reminderModes} role="group" aria-label={t('reminders.modeGroup')}>
        {(['at', 'before'] as const).map((mode) => (
          <button
            key={mode}
            ref={mode === 'at' ? reminderFocusRef : undefined}
            type="button"
            className={styles.reminderMode}
            aria-pressed={reminderMode === mode}
            onClick={() => setReminderMode(mode)}
          >
            {t(mode === 'at' ? 'reminders.modeAt' : 'reminders.modeBefore')}
          </button>
        ))}
      </div>
      {reminderMode === 'before' && !task.dueDatetime ? (
        <span className={styles.reminderEmpty}>{t('reminders.needsTime')}</span>
      ) : (
        <div className={styles.reminderComposer}>
          {reminderMode === 'at' ? (
            <input
              type="datetime-local"
              className={styles.reminderInput}
              value={reminderAt}
              onChange={(event) => setReminderAt(event.target.value)}
              aria-label={t('reminders.dateLabel')}
            />
          ) : (
            <select
              className={styles.reminderInput}
              value={beforeMinutes}
              onChange={(event) => setBeforeMinutes(Number(event.target.value))}
              aria-label={t('reminders.before')}
            >
              {RELATIVE_REMINDER_MINUTES.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {formatRelativeReminder(minutes, t)}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      {reminderMode === 'before' && !task.dueDatetime ? null : (
        <button
          type="button"
          className={styles.reminderSubmit}
          onClick={() => void add()}
          disabled={pending || (reminderMode === 'at' && !reminderAt)}
        >
          {t('reminders.add')}
        </button>
      )}
      {children}
    </Popover>
  )
}

function defaultReminderValue(task: Task): string {
  let candidate: Date | null = null
  if (task.dueDatetime) {
    const date = new Date(task.dueDatetime)
    if (!Number.isNaN(date.getTime())) candidate = date
  } else if (task.dueDate) {
    candidate = parseDateKey(task.dueDate)
    candidate.setHours(9, 0, 0, 0)
  }

  if (candidate && candidate.getTime() > Date.now()) {
    return dateInputValue(candidate)
  }

  const date = new Date()
  date.setMinutes(0, 0, 0)
  date.setHours(date.getHours() + 1)
  return dateInputValue(date)
}

function dateInputValue(date: Date): string {
  return `${formatDateKey(date)}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}
