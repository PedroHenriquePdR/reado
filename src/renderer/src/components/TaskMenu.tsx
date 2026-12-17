import { useEffect, useRef, useState, type RefObject } from 'react'
import {
  AlarmClock,
  ExternalLink,
  Archive,
  Ban,
  CalendarArrowUp,
  CalendarCheck,
  FolderOpen,
  MoreHorizontal,
  Pencil,
  Sofa,
  Sun,
  ArrowDownToLine,
  ArrowUpToLine,
  CalendarClock,
  ClipboardCopy,
  CheckCheck,
  Copy,
  Flag,
  FolderInput,
  Link,
  Target,
  Trash2
} from 'lucide-react'
import { parseDateKey } from '@shared/date'
import { QUICK_SCHEDULES, quickScheduleDate } from '@shared/schedule'
import type { Task } from '@shared/types'
import { useClock } from '../lib/clock'
import { PRIORITY_COLORS } from '../lib/colors'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { ConfirmDialog } from './ConfirmDialog'
import { DueDatePicker } from './DueDatePicker'
import { Menu, type MenuEntry } from './Menu'
import styles from './Menu.module.css'
import { MoveTaskDialog } from './MoveTaskDialog'
import { isUncompletable } from '@shared/postpone'
import { taskAsText } from '../lib/taskText'

const QUICK_KEYS = {
  today: 'dueDatePicker.quick.today',
  tomorrow: 'dueDatePicker.quick.tomorrow',
  weekend: 'dueDatePicker.quick.weekend',
  nextWeek: 'dueDatePicker.quick.nextWeek',
  none: 'dueDatePicker.quick.none'
} as const

interface TaskMenuProps {
  onEdit?: () => void
  task: Task
  open: boolean
  onClose: () => void
  /** The "Mais ações" button, or the row/card for a context menu. */
  anchorRef: RefObject<HTMLElement | null>
  /** Context menu: where the pointer was. */
  point?: { x: number; y: number } | null
  /** In a list or a project board: "Adicionar acima/abaixo". */
  onAddAt?: (position: 'above' | 'below') => void
  /**
   * The menu and the dialogs it opened are all closed: the owner unmounts
   * it. Rows mount the menu only while used — 200 idle menus subscribed to
   * the store made every change slow.
   */
  onIdle?: () => void
  /** Opens straight on one of its dialogs (keys D, M, Delete; the palette). */
  startWith?: 'schedule' | 'move' | 'delete' | 'priority' | 'deadline'
}

/**
 * Actions of a task (plan E11), the same in lists, the board and the
 * table and calendar: schedule, priority, move, duplicate, copy link,
 * add above/below, archive, delete.
 */
export function TaskMenu({
  task,
  open,
  onClose,
  anchorRef,
  point,
  onEdit,
  onAddAt,
  onIdle,
  startWith
}: TaskMenuProps): React.JSX.Element {
  // "Próxima semana" and "Fim de semana" of the preferences (plan E50b).
  const nextWeekDay = useAppStore((state) => state.settings.nextWeekDay)
  const weekendStartDay = useAppStore((state) => state.settings.weekendStartDay)
  const schedulePrefs = { nextWeekDay, weekendStartDay }
  const t = useT()
  const now = useClock()
  const openTask = useAppStore((state) => state.openTask)
  const revealTask = useAppStore((state) => state.revealTask)
  const startOfWeek = useAppStore((state) => state.settings.startOfWeek)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const updateTask = useAppStore((state) => state.updateTask)
  const moveTasks = useAppStore((state) => state.moveTasks)
  const duplicateTask = useAppStore((state) => state.duplicateTask)
  const copyTaskLink = useAppStore((state) => state.copyTaskLink)
  const archiveTasks = useAppStore((state) => state.archiveTasks)
  const deleteTask = useAppStore((state) => state.deleteTask)
  const bulkTasks = useAppStore((state) => state.bulkTasks)
  const notify = useAppStore((state) => state.notify)
  const toggleTask = useAppStore((state) => state.toggleTask)
  const [pickerOpen, setPickerOpen] = useState(startWith === 'schedule')
  const [moveOpen, setMoveOpen] = useState(startWith === 'move')
  const moveAnchor = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open && moveAnchor.current) {
      moveAnchor.current = null
      setMoveOpen(false)
    }
  }, [open])
  const [confirmDelete, setConfirmDelete] = useState(startWith === 'delete')
  // Key y (plan E41a): only the priorities, under the task.
  const [priorityOpen, setPriorityOpen] = useState(startWith === 'priority')
  // Key d and the menu item (plan E42b): the deadline, a day only.
  const [deadlineOpen, setDeadlineOpen] = useState(startWith === 'deadline')
  const idle = !open && !pickerOpen && !moveOpen && !confirmDelete && !priorityOpen && !deadlineOpen
  useEffect(() => {
    if (idle) onIdle?.()
  }, [idle, onIdle])

  const view = useAppStore((state) => state.activeView)
  const extraControls = useAppStore((state) => state.settings.extraControls)
  const inProject = view.type === 'project' && view.id === task.projectId
  const weekday = new Intl.DateTimeFormat(t.language, { weekday: 'short' })
  const priorities: MenuEntry[] = ([1, 2, 3, 4] as const).map((priority) => ({
    id: `p${priority}`,
    label: t('taskMenu.priorityItem', { priority }),
    icon: (
      <Flag
        size={14}
        fill={priority < 4 ? 'currentColor' : 'none'}
        style={{ color: PRIORITY_COLORS[priority] }}
      />
    ),
    hint: task.priority === priority ? '✓' : undefined,
    onSelect: () => void updateTask({ id: task.id, priority })
  }))

  // As the original's task menu (plan E64): edit and go to project; the
  // date and the priority as rows of icons; deadline and reminders; then
  // move, duplicate and the content to copy; delete at the end.
  const dateIcons: Record<(typeof QUICK_SCHEDULES)[number], React.JSX.Element> = {
    today: <CalendarCheck size={18} style={{ color: 'var(--due-today, #058527)' }} />,
    tomorrow: <Sun size={18} style={{ color: 'var(--due-tomorrow, #eb8909)' }} />,
    weekend: <Sofa size={18} style={{ color: 'var(--due-week, #246fe0)' }} />,
    nextWeek: <CalendarArrowUp size={18} style={{ color: 'var(--due-next, #692ec2)' }} />,
    none: <Ban size={18} />
  }
  const recurring = task.isRecurring && !task.isCompleted
  const dated = Boolean(task.dueDate || task.dueDatetime)
  const postpone: MenuEntry = {
    id: 'postpone',
    label: t('taskMenu.postpone'),
    icon: <CalendarClock size={18} />,
    onSelect: () => void bulkTasks({ action: 'postpone', ids: [task.id] })
  }
  // The last date action depends on the task (E105). Putting "Sem data"
  // on a recurring task would remove its recurrence instead of postponing it.
  const schedule: MenuEntry[] = QUICK_SCHEDULES
    .filter((option) => option !== 'none' || (dated && !recurring))
    .map((option) => ({ option, day: quickScheduleDate(option, now, startOfWeek, schedulePrefs) }))
    .sort((a, b) => (a.day && b.day ? a.day.localeCompare(b.day) : 0))
    .map(({ option, day }) => ({
      id: option,
      label: day ? `${t(QUICK_KEYS[option])} · ${weekday.format(parseDateKey(day)).replace('.', '')}` : t(QUICK_KEYS[option]),
      icon: dateIcons[option],
      onSelect: () => void updateTask({ id: task.id, dueDate: day })
    }))
  if (recurring) schedule.push(postpone)
  schedule.push({
    id: 'pick',
    label: t('taskMenu.schedulePick'),
    icon: <MoreHorizontal size={18} />,
    onSelect: () => setPickerOpen(true)
  })
  // Today has its own order. Keep its list-only actions with ReaDo's extras.
  const addItems: MenuEntry[] = onAddAt && (view.type !== 'today' || extraControls) ? [
    {
      id: 'above',
      label: t('taskMenu.addAbove'),
      icon: <ArrowUpToLine size={14} />,
      onSelect: () => onAddAt('above')
    },
    {
      id: 'below',
      label: t('taskMenu.addBelow'),
      icon: <ArrowDownToLine size={14} />,
      onSelect: () => onAddAt('below')
    }
  ] : []
  const items: MenuEntry[] = [
    ...(inProject && addItems.length > 0 ? [...addItems, { id: 'separator-3', separator: true }] : []),
    {
      id: 'edit',
      label: t('taskMenu.edit'),
      icon: <Pencil size={14} />,
      hint: 'Ctrl+E',
      onSelect: onEdit ?? (() => openTask(task.id, { focus: 'title' }))
    },
    ...(!inProject ? [{
      id: 'goProject',
      label: t('taskMenu.goProject'),
      icon: <FolderOpen size={14} />,
      hint: task.projectId ? 'Shift+G' : undefined,
      onSelect: () => revealTask(task)
    }] : []),
    { id: 'separator-0', separator: true },
    { id: 'dateHeading', heading: true, label: t('taskMenu.date'), hint: 'T' },
    ...schedule.map((entry) => ({ ...entry, compact: true })),
    { id: 'priorityHeading', heading: true, label: t('taskMenu.priority'), hint: 'Y' },
    ...priorities.map((entry) => ({
      ...entry,
      compact: true,
      current: entry.hint === '✓',
      hint: undefined,
      icon: <Flag size={18} fill={entry.id === 'p4' ? 'none' : 'currentColor'} style={{ color: PRIORITY_COLORS[Number(entry.id.slice(1)) as 1 | 2 | 3 | 4] }} />
    })),
    { id: 'separator-1', separator: true },
    { id: 'deadline', label: t('deadline.field'), icon: <Target size={14} />, hint: 'D', onSelect: () => setDeadlineOpen(true) },
    {
      id: 'reminders',
      label: t('reminders.label'),
      icon: <AlarmClock size={14} />,
      onSelect: () => openTask(task.id, { focus: 'reminders' })
    },
    { id: 'separator-2', separator: true },
    ...(recurring
      ? [
          {
            id: 'completeForever',
            label: t('taskMenu.completeForever'),
            icon: <CheckCheck size={14} />,
            disabled: isUncompletable(task.content),
            onSelect: () => void toggleTask(task.id, true, true)
          }
        ]
      : []),
    // Preserve the ReaDo-only action for non-recurring tasks with a date.
    ...(dated && !recurring && extraControls ? [postpone] : []),
    {
      id: 'move',
      label: t('taskMenu.move'),
      icon: <FolderInput size={14} />,
      hint: 'V',
      dialog: {
        open: moveOpen,
        show: button => {
          moveAnchor.current = button
          setMoveOpen(value => !value)
        }
      }
    },
    {
      id: 'duplicate',
      label: t('taskMenu.duplicate'),
      icon: <Copy size={14} />,
      onSelect: () => void duplicateTask(task.id)
    },
    // "Conteúdo" (plan E64): the link and the text, as the original's submenu.
    {
      id: 'content',
      label: t('taskMenu.content'),
      icon: <ClipboardCopy size={14} />,
      items: [
        {
          id: 'link',
          label: t('taskMenu.copyLink'),
          hint: 'Shift+Ctrl+C',
          icon: <Link size={14} />,
          onSelect: () => void copyTaskLink(task.id)
        },
        // "Copiar como texto" (plan E40e): title and description, as in the original.
        {
          id: 'copyText',
          label: t('taskMenu.copyText'),
          icon: <ClipboardCopy size={14} />,
          onSelect: () =>
            void window.rea.desktop.copyText(taskAsText(task)).then((result) => {
              if (result.ok) notify(t('taskMenu.textCopied'), 'success')
              else notify(result.error)
            })
        }
      ]
    },
    // As the original: the task in another window (plan E70).
    {
      id: 'newWindow',
      label: t('menus.newWindow'),
      hint: 'Ctrl+Shift+N',
      icon: <ExternalLink size={14} />,
      onSelect: () => void window.rea.desktop.openWindow(`task/${task.id}`)
    },
    ...(!inProject && addItems.length > 0 ? [{ id: 'separator-3', separator: true }, ...addItems] : []),
    { id: 'separator-4', separator: true },
    {
      id: 'archive',
      label: t('taskMenu.archive'),
      icon: <Archive size={14} />,
      onSelect: () => void archiveTasks([task.id])
    },
    { id: 'separator-5', separator: true },
    {
      id: 'delete',
      label: t('taskMenu.delete'),
      icon: <Trash2 size={14} />,
      hint: `Shift+${t('common.delete')}`,
      danger: true,
      onSelect: () => setConfirmDelete(true)
    }
  ]

  return (
    <>
      <Menu
        open={open}
        onClose={onClose}
        anchorRef={anchorRef}
        point={point}
        className={styles.taskMenu}
        placement={point ? 'bottom-center' : 'bottom-end'}
        label={t('taskMenu.label')}
        items={items}
      />
      <DueDatePicker
        open={deadlineOpen}
        onClose={() => setDeadlineOpen(false)}
        anchorRef={anchorRef}
        due={{ id: task.id, isCompleted: task.isCompleted, dueDate: task.deadline, dueDatetime: null, dueString: null }}
        now={now}
        startOfWeek={startOfWeek}
        timeFormat={timeFormat}
        dayOnly
        onApply={(change, expected) => {
          anchorRef.current?.focus()
          return updateTask({ id: task.id, expected, deadline: change.dueDate ?? null }).then(Boolean)
        }}
      />
      <Menu
        open={priorityOpen}
        onClose={() => setPriorityOpen(false)}
        anchorRef={anchorRef}
        placement="bottom-end"
        label={t('taskMenu.priority')}
        items={priorities}
      />
      <DueDatePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        anchorRef={anchorRef}
        due={task}
        now={now}
        startOfWeek={startOfWeek}
        timeFormat={timeFormat}
        onApply={(change, expected) => {
          anchorRef.current?.focus()
          return updateTask({ id: task.id, expected, ...change }).then(Boolean)
        }}
      />
      <MoveTaskDialog
        open={moveOpen && (!moveAnchor.current || open)}
        anchorRef={moveAnchor.current ? moveAnchor : undefined}
        onClose={() => setMoveOpen(false)}
        current={{ projectId: task.projectId, sectionId: task.sectionId }}
        onChoose={target => {
          if (open) onClose()
          anchorRef.current?.focus()
          void moveTasks({
            ids: [task.id], projectId: target.projectId, sectionId: target.sectionId,
            expected: [{ id: task.id, parentId: task.parentId, projectId: task.projectId, sectionId: task.sectionId }]
          })
        }}
      />
      <ConfirmDialog
        open={confirmDelete}
        title={t('taskMenu.deleteTitle')}
        description={t('taskMenu.deleteDescription', { content: task.content })}
        confirmLabel={t('taskMenu.deleteConfirm')}
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false)
          await deleteTask(task.id)
        }}
      />
    </>
  )
}
