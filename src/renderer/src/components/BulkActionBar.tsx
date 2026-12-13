import { useCallback, useRef, useState } from 'react'
import {
  CalendarClock,
  Archive,
  CalendarDays,
  CheckCircle2,
  Flag,
  FolderInput,
  Tag,
  Target,
  Trash2,
  X
} from 'lucide-react'
import { LIMITS } from '@shared/limits'
import type { BulkTaskAction } from '@shared/api'
import { useClock } from '../lib/clock'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { BulkLabelsDialog, BulkMoveDialog } from './BulkDialogs'
import { ConfirmDialog } from './ConfirmDialog'
import { DueDatePicker } from './DueDatePicker'
import styles from './BulkActionBar.module.css'

interface BulkActionBarProps {
  selectedIds: string[]
  allIds: string[]
  onSelectAll: () => void
  onExit: () => void
}

export function BulkActionBar({
  selectedIds,
  allIds,
  onSelectAll,
  onExit
}: BulkActionBarProps): React.JSX.Element | null {
  const tasks = useAppStore((state) => state.tasks)
  const bulkTasks = useAppStore((state) => state.bulkTasks)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [moveOpen, setMoveOpen] = useState(false)
  const [labelsOpen, setLabelsOpen] = useState(false)
  const [deadlineOpen, setDeadlineOpen] = useState(false)
  const deadlineRef = useRef<HTMLButtonElement | null>(null)
  const closeDeadline = useCallback(() => setDeadlineOpen(false), [])
  const [dateOpen, setDateOpen] = useState(false)
  const dateRef = useRef<HTMLButtonElement | null>(null)
  const closeDate = useCallback(() => setDateOpen(false), [])
  const now = useClock()
  const t = useT()
  const startOfWeek = useAppStore((state) => state.settings.startOfWeek)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)

  const selected = new Set(selectedIds)
  const selectedTasks = tasks.filter((task) => selected.has(task.id))
  if (selectedIds.length === 0) return null
  if (selectedIds.length > LIMITS.bulkIds) {
    return (
      <div className={styles.bar} role="toolbar" aria-label={t('bulk.actions')} data-bulk-bar="">
        <span className={styles.count}>{t('bulk.selected', { count: selectedIds.length })}</span>
        <span role="alert">{t('bulk.limit', { count: LIMITS.bulkIds.toLocaleString(t.language) })}</span>
        <button className={styles.close} onClick={onExit} aria-label={t('bulk.exit')}>
          <X size={15} />
        </button>
      </div>
    )
  }

  const allCompleted = selectedTasks.every((task) => task.isCompleted)
  const firstDeadline = selectedTasks[0]?.deadline ?? null
  const deadline = selectedTasks.every((task) => task.deadline === firstDeadline) ? firstDeadline : null

  const execute = async (input: BulkTaskAction): Promise<boolean> => {
    setBusy(true)
    const success = await bulkTasks(input)
    setBusy(false)
    if (success) onExit()
    return success
  }

  return (
    <>
      <div className={styles.bar} role="toolbar" aria-label={t('bulk.actions')} data-bulk-bar="">
        <span className={styles.count}>{t('bulk.selected', { count: selectedIds.length })}</span>
        {selectedIds.length < allIds.length ? (
          <button className={styles.textButton} onClick={onSelectAll}>
            {t('bulk.selectAll')}
          </button>
        ) : null}
        <span className={styles.divider} />
        <button
          className={styles.action}
          onClick={() =>
            void execute({
              action: 'complete',
              ids: selectedIds,
              completed: !allCompleted
            })
          }
          disabled={busy}
        >
          <CheckCircle2 size={15} />
          {allCompleted ? t('bulk.reopen') : t('bulk.complete')}
        </button>
        <button
          className={styles.action}
          onClick={() => void execute({ action: 'postpone', ids: selectedIds })}
          disabled={busy}
        >
          <CalendarClock size={15} />
          {t('reschedule.postpone')}
        </button>
        <label className={styles.priorityControl}>
          <Flag size={15} />
          <select
            className={styles.prioritySelect}
            value=""
            onChange={(event) => {
              if (!event.target.value) return
              void execute({
                action: 'priority',
                ids: selectedIds,
                priority: Number(event.target.value) as 1 | 2 | 3 | 4
              })
            }}
            disabled={busy}
            aria-label={t('taskPanel.priority')}
          >
            <option value="">{t('taskPanel.priority')}</option>
            {([1, 2, 3, 4] as const).map((priority) => (
              <option key={priority} value={priority}>
                {t('taskMenu.priorityItem', { priority })}
              </option>
            ))}
          </select>
        </label>
        <button className={styles.action} onClick={() => setLabelsOpen(true)} disabled={busy}>
          <Tag size={15} />
          {t('taskPanel.labels')}
        </button>
        <button
          ref={dateRef}
          className={styles.action}
          onClick={() => setDateOpen((open) => !open)}
          disabled={busy}
          aria-haspopup="dialog"
          aria-expanded={dateOpen}
        >
          <CalendarDays size={15} />
          {t('reschedule.bulk')}
        </button>
        <button
          ref={deadlineRef}
          className={styles.action}
          onClick={() => setDeadlineOpen((open) => !open)}
          disabled={busy}
          aria-haspopup="dialog"
          aria-expanded={deadlineOpen}
        >
          <Target size={15} />
          {t('deadline.field')}
        </button>
        <button className={styles.action} onClick={() => setMoveOpen(true)} disabled={busy}>
          <FolderInput size={15} />
          {t('bulk.move')}
        </button>
        <button
          className={styles.action}
          onClick={() => void execute({ action: 'archive', ids: selectedIds })}
          disabled={busy}
        >
          <Archive size={15} />
          {t('bulk.archive')}
        </button>
        <button
          className={`${styles.action} ${styles.danger}`}
          onClick={() => setConfirmDelete(true)}
          disabled={busy}
        >
          <Trash2 size={15} />
          {t('bulk.delete')}
        </button>
        <button className={styles.close} onClick={onExit} aria-label={t('bulk.exit')}>
          <X size={15} />
        </button>
      </div>

      <DueDatePicker
        open={dateOpen}
        scheduleDays
        onClose={closeDate}
        anchorRef={dateRef}
        due={{ dueDate: null, dueDatetime: null, dueString: null }}
        now={now}
        startOfWeek={startOfWeek}
        timeFormat={timeFormat}
        onApply={(change) => {
          // Only the day: each task keeps its own time (E12d).
          if (change.dueDate === undefined) return
          void execute({ action: 'schedule', ids: selectedIds, dueDate: change.dueDate })
        }}
      />
      <DueDatePicker
        open={deadlineOpen}
        dayOnly
        scheduleDays
        onClose={closeDeadline}
        anchorRef={deadlineRef}
        due={{ dueDate: deadline, dueDatetime: null, dueString: null }}
        now={now}
        startOfWeek={startOfWeek}
        timeFormat={timeFormat}
        onApply={(change) => {
          if (change.dueDate !== undefined) void execute({ action: 'deadline', ids: selectedIds, deadline: change.dueDate })
        }}
      />
      <BulkMoveDialog
        open={moveOpen}
        onCancel={() => setMoveOpen(false)}
        onApply={async (projectId, sectionId) => {
          const success = await execute({
            action: 'move',
            ids: selectedIds,
            projectId,
            sectionId
          })
          if (success) setMoveOpen(false)
        }}
      />
      <BulkLabelsDialog
        open={labelsOpen}
        tasks={selectedTasks}
        onCancel={() => setLabelsOpen(false)}
        onApply={async (addLabelIds, removeLabelIds) => {
          const success = await execute({
            action: 'labels',
            ids: selectedIds,
            addLabelIds,
            removeLabelIds
          })
          if (success) setLabelsOpen(false)
        }}
      />
      <ConfirmDialog
        open={confirmDelete}
        title={t('bulk.deleteTitle', { count: selectedIds.length })}
        description={t('bulk.deleteDescription')}
        confirmLabel={t('bulk.delete')}
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false)
          await execute({ action: 'delete', ids: selectedIds })
        }}
      />
    </>
  )
}
