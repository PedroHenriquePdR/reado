import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import {
  CalendarClock,
  Archive,
  CalendarDays,
  CheckCircle2,
  Copy,
  Flag,
  FolderInput,
  ListChecks,
  MoreHorizontal,
  Tag,
  Target,
  Trash2,
  X
} from 'lucide-react'
import { LIMITS } from '@shared/limits'
import type { BulkTaskAction } from '@shared/api'
import { useClock } from '../lib/clock'
import { PRIORITY_COLORS } from '../lib/colors'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { BulkLabelsDialog, BulkMoveDialog } from './BulkDialogs'
import { ConfirmDialog } from './ConfirmDialog'
import { DueDatePicker } from './DueDatePicker'
import { Menu, type MenuEntry } from './Menu'
import styles from './BulkActionBar.module.css'

type BulkPanel = 'more' | 'date' | 'deadline' | 'move' | 'labels' | 'delete'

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
  const inFlight = useRef(false)
  const [panel, setPanel] = useState<BulkPanel | null>(null)
  const moreRef = useRef<HTMLButtonElement>(null)
  const dateRef = useRef<HTMLButtonElement>(null)
  const clearRef = useRef<HTMLButtonElement>(null)
  const deleteRef = useRef<HTMLButtonElement>(null)
  const retryRef = useRef<HTMLButtonElement | null>(null)
  const countId = useId()
  const closePanel = useCallback(() => setPanel(null), [])
  const overLimit = selectedIds.length > LIMITS.bulkIds

  // Selecting everything from the menu can remove its trigger. During
  // a write, disabling that trigger also causes Chromium to blur it.
  useLayoutEffect(() => {
    if (busy) return
    const target = overLimit ? clearRef.current : retryRef.current
    if (document.activeElement === document.body) target?.focus()
    retryRef.current = null
  }, [overLimit, busy])

  const now = useClock()
  const t = useT()
  const startOfWeek = useAppStore((state) => state.settings.startOfWeek)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)

  const selected = new Set(selectedIds)
  const selectedTasks = tasks.filter((task) => selected.has(task.id))
  if (selectedIds.length === 0) return null

  const clear = (
    <button
      type="button"
      ref={clearRef}
      className={styles.clear}
      onClick={onExit}
      aria-label={t('bulk.exit')}
      aria-describedby={countId}
      title={t('bulk.exit')}
    >
      <X size={24} aria-hidden />
      <span id={countId} aria-live="polite">{t('bulk.selected', { count: selectedIds.length })}</span>
    </button>
  )
  if (overLimit) {
    return (
      <div className={styles.dock}>
        <div className={`${styles.bar} ${styles.limit}`} role="toolbar" aria-label={t('bulk.actions')} data-bulk-bar="">
          {clear}
          <span role="alert">{t('bulk.limit', { count: LIMITS.bulkIds.toLocaleString(t.language) })}</span>
        </div>
      </div>
    )
  }

  const allCompleted = selectedTasks.every((task) => task.isCompleted)
  const firstDeadline = selectedTasks[0]?.deadline ?? null
  const deadline = selectedTasks.every((task) => task.deadline === firstDeadline) ? firstDeadline : null

  const execute = async (input: BulkTaskAction): Promise<boolean> => {
    if (inFlight.current) return false
    inFlight.current = true
    setBusy(true)
    const success = await bulkTasks(input)
    inFlight.current = false
    if (success) onExit()
    else if (input.action === 'schedule') retryRef.current = dateRef.current
    else if (input.action === 'delete') retryRef.current = deleteRef.current
    else if (panel === 'more' || panel === 'deadline') retryRef.current = moreRef.current
    setBusy(false)
    return success
  }

  const actions: MenuEntry[] = [
    { id: 'priorities', label: t('taskPanel.priority'), heading: true },
    ...([1, 2, 3, 4] as const).map((priority) => ({
      id: 'p' + priority,
      label: t('taskMenu.priorityItem', { priority }),
      icon: <Flag size={18} fill={priority < 4 ? 'currentColor' : 'none'} style={{ color: PRIORITY_COLORS[priority] }} />,
      compact: true,
      current: selectedTasks.every(task => task.priority === priority),
      onSelect: () => void execute({ action: 'priority', ids: selectedIds, priority })
    })),
    { id: 'separator', separator: true },
    {
      id: 'deadline',
      label: t('deadline.field'),
      icon: <Target size={18} />,
      onSelect: () => setPanel('deadline')
    },
    {
      id: 'complete',
      label: allCompleted ? t('bulk.reopen') : t('bulk.complete'),
      icon: <CheckCircle2 size={18} />,
      onSelect: () => void execute({ action: 'complete', ids: selectedIds, completed: !allCompleted })
    },
    {
      id: 'duplicate',
      label: t('taskMenu.duplicate'),
      icon: <Copy size={18} />,
      onSelect: () => void execute({ action: 'duplicate', ids: selectedIds })
    },
    {
      id: 'postpone',
      label: t('reschedule.postpone'),
      icon: <CalendarClock size={18} />,
      onSelect: () => void execute({ action: 'postpone', ids: selectedIds })
    },
    {
      id: 'archive',
      label: t('bulk.archive'),
      icon: <Archive size={18} />,
      onSelect: () => void execute({ action: 'archive', ids: selectedIds })
    }
  ]
  const canSelectAll = selectedIds.length < allIds.length
  if (canSelectAll) {
    actions.push({ id: 'all', label: t('bulk.selectAll'), icon: <ListChecks size={18} />, onSelect: onSelectAll })
  }

  return (
    <>
      <div className={styles.dock}>
        <div className={styles.bar} role="toolbar" aria-label={t('bulk.actions')} data-bulk-bar="">
          {clear}
          <span className={styles.divider} />
          <button
            type="button"
            ref={dateRef}
            data-bulk-primary=""
            onClick={() => setPanel((current) => current === 'date' ? null : 'date')}
            disabled={busy}
            aria-label={t('reschedule.bulk')}
            title={t('reschedule.bulk')}
            aria-haspopup="dialog"
            aria-expanded={panel === 'date'}
          >
            <CalendarDays size={24} strokeWidth={1.5} aria-hidden />
            <span className={styles.caption}>{t('reschedule.bulk')}</span>
          </button>
          <button
            type="button"
            onClick={() => setPanel('move')}
            disabled={busy}
            aria-label={t('taskMenu.move')}
            title={t('taskMenu.move')}
            aria-haspopup="dialog"
          >
            <FolderInput size={24} strokeWidth={1.5} aria-hidden />
            <span className={styles.caption}>{t('taskMenu.move')}</span>
          </button>
          <button
            type="button"
            onClick={() => setPanel('labels')}
            disabled={busy}
            aria-label={t('taskPanel.labels')}
            title={t('taskPanel.labels')}
            aria-haspopup="dialog"
          >
            <Tag size={24} strokeWidth={1.5} aria-hidden />
            <span className={styles.caption}>{t('taskPanel.labels')}</span>
          </button>
          <button
            type="button"
            ref={deleteRef}
            className={styles.danger}
            onClick={() => setPanel('delete')}
            disabled={busy}
            aria-label={t('bulk.delete')}
            title={t('bulk.delete')}
            aria-haspopup="dialog"
          >
            <Trash2 size={24} strokeWidth={1.5} aria-hidden />
            <span className={styles.caption}>{t('bulk.delete')}</span>
          </button>
          <button
            type="button"
            className={styles.more}
            ref={moreRef}
            onClick={() => setPanel((current) => current === 'more' ? null : 'more')}
            disabled={busy}
            aria-label={t('taskPanel.more')}
            title={t('taskPanel.more')}
            aria-haspopup="menu"
            aria-expanded={panel === 'more'}
          >
            <MoreHorizontal size={24} aria-hidden />
          </button>
        </div>
      </div>

      <Menu
        className={canSelectAll ? styles.moreWithSelectAll : styles.moreMenu}
        open={panel === 'more'}
        label={t('bulk.actions')}
        anchorRef={moreRef}
        placement="bottom-center"
        items={actions}
        onClose={closePanel}
      />
      <DueDatePicker
        open={panel === 'date'}
        className={styles.bulkPicker}
        scheduleDays
        onClose={closePanel}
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
        open={panel === 'deadline'}
        dayOnly
        className={styles.bulkPicker}
        scheduleDays
        onClose={closePanel}
        anchorRef={moreRef}
        due={{ dueDate: deadline, dueDatetime: null, dueString: null }}
        now={now}
        startOfWeek={startOfWeek}
        timeFormat={timeFormat}
        onApply={(change) => {
          if (change.dueDate !== undefined) void execute({ action: 'deadline', ids: selectedIds, deadline: change.dueDate })
        }}
      />
      <BulkMoveDialog
        open={panel === 'move'}
        onCancel={closePanel}
        onApply={async (projectId, sectionId) => {
          const success = await execute({
            action: 'move',
            ids: selectedIds,
            expected: selectedTasks.map(({ id, parentId, projectId, sectionId }) => ({ id, parentId, projectId, sectionId })),
            projectId,
            sectionId
          })
          if (success) closePanel()
        }}
      />
      <BulkLabelsDialog
        open={panel === 'labels'}
        tasks={selectedTasks}
        onCancel={closePanel}
        onApply={async (addLabelIds, removeLabelIds) => {
          const success = await execute({
            action: 'labels',
            ids: selectedIds,
            addLabelIds,
            removeLabelIds
          })
          if (success) closePanel()
        }}
      />
      <ConfirmDialog
        open={panel === 'delete'}
        title={t('bulk.deleteTitle', { count: selectedIds.length })}
        description={t('bulk.deleteDescription')}
        confirmLabel={t('bulk.delete')}
        danger
        onCancel={closePanel}
        onConfirm={async () => {
          closePanel()
          await execute({ action: 'delete', ids: selectedIds })
        }}
      />
    </>
  )
}
