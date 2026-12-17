import { projectCaption, sectionCaption } from '../lib/moveTargets'
import { useEffect, useId, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { Bell, Inbox, Plus, Repeat2, Text, X } from 'lucide-react'
import type { ReminderEdits } from '@shared/api'
import { QUICK_ADD_ACTIONS, type QuickAddAction } from '@shared/quick-add-actions'
import { describeSpec, rruleToSpec } from '@shared/recurrence-spec'
import { planReminderShift } from '@shared/reminders'
import type { Reminder, Task } from '@shared/types'
import { useClock } from '../lib/clock'
import { PRIORITY_COLORS } from '../lib/colors'
import { deadlineText, deadlineTone } from '../lib/deadline'
import { dueTone, formatDue } from '../lib/format'
import { formatRelativeReminder, formatReminder } from '../lib/reminders'
import { applySchedule } from '../lib/taskEdit'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { DueDatePicker } from './DueDatePicker'
import { Menu, type MenuEntry } from './Menu'
import { MoveTaskDialog } from './MoveTaskDialog'
import { LabelPicker } from './LabelPicker'
import { PriorityPicker } from './PriorityPicker'
import { QUICK_ADD_ICONS } from './QuickAddActions'
import { ReminderPicker } from './ReminderPicker'
import controls from './QuickAddDialog.module.css'
import panel from './TaskDetailPanel.module.css'
import styles from './InlineTaskEditor.module.css'

type Action = Exclude<QuickAddAction, 'attachment'>
type Tray = Action | 'more'
const editable = QUICK_ADD_ACTIONS.filter((id): id is Action => id !== 'attachment')
const hints: Partial<Record<Action, string>> = { reminders: '!', labels: '@', deadline: '{' }

interface EditActionsProps {
  base: Task
  task: Task
  change: (patch: Partial<Task>) => void
  describe: () => void
  describing: boolean
  newLabels: string[]
  setNewLabels: (values: string[]) => void
  reminders: ReminderEdits
  setReminders: Dispatch<SetStateAction<ReminderEdits>>
  customize: () => void
}

/** List edits never run the title through quick-add syntax. All fields are staged. */
export function TaskEditActions(props: EditActionsProps): React.JSX.Element {
  const { base, task, change, newLabels, reminders, setReminders } = props
  const t = useT()
  const now = useClock()
  const settings = useAppStore(state => state.settings)
  const { startOfWeek, timeFormat, quickAddBar } = settings
  const projects = useAppStore(state => state.projects)
  const sections = useAppStore(state => state.sections)
  const project = projects.find(item => item.id === task.projectId)
  const section = sections.find(item => item.id === task.sectionId)
  const labels = useAppStore(state => state.labels)
  // Keep the last visible name to let the user remove a deleted label.
  const known = useRef(new Map<string, string>())
  const names = new Map(labels.map(label => [label.id, label.name]))
  useEffect(() => {
    for (const id of task.labelIds) {
      const current = labels.find(label => label.id === id)
      if (current) known.current.set(id, current.name)
    }
  }, [task.labelIds, labels])
  const missing = task.labelIds.filter(id => !names.has(id)).map(id => ({ id, name: known.current.get(id) ?? '' }))
  const historySeq = useAppStore(state => state.history.undoSeq)
  const notify = useAppStore(state => state.notify)
  const anchor = useRef<HTMLButtonElement | null>(null)
  const plus = useRef<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState<Tray | null>(null)
  const [existing, setExisting] = useState<Reminder[]>([])
  const close = (): void => {
    setOpen(null)
    if ((open === 'labels' || open === 'reminders') && !values[open] && !quickAddBar.includes(open)) {
      plus.current?.focus()
    }
  }
  const shortcut = useId()

  useEffect(() => {
    let disposed = false
    let revision = 0
    const load = async (): Promise<void> => {
      const version = ++revision
      const result = await window.rea.reminders.list(task.id)
      if (disposed || revision !== version) return
      if (!result.ok) return notify(result.error)
      setExisting(result.data)
      // Another window may already have removed a staged reminder.
      const active = new Set(result.data.map(item => item.id))
      setReminders(current => {
        const remove = current.remove.filter(id => active.has(id))
        return remove.length === current.remove.length ? current : { ...current, remove }
      })
    }
    void load()
    const unsubscribe = window.rea.onRemindersChanged(ids => {
      if (ids.includes(task.id)) void load()
    })
    return () => {
      disposed = true
      unsubscribe()
    }
  }, [task.id, notify, historySeq, setReminders])

  const changedTime = task.dueDate !== base.dueDate || task.dueDatetime !== base.dueDatetime
  const shifted = changedTime ? planReminderShift(existing, base, task, now.getTime()) : null
  const visible = (shifted ?? existing).filter(item =>
    !reminders.remove.includes(item.id) && !(changedTime && !task.dueDatetime && item.source === 'auto')
  )
  const alarms = [
    ...visible.map(item => ({
      key: 'id-' + item.id,
      text: item.relativeMinutes === null
        ? formatReminder(item.remindAt, timeFormat) : formatRelativeReminder(item.relativeMinutes, t),
      status: item.relativeMinutes !== null && !task.dueDatetime ? t('reminders.suspended')
        : item.firedAt ? t('reminders.fired') : '',
      remove: () => setReminders({ ...reminders, remove: [...reminders.remove, item.id] })
    })),
    ...reminders.add.map((item, index) => ({
      key: 'new-' + index,
      text: 'remindAt' in item ? formatReminder(item.remindAt, timeFormat) : formatRelativeReminder(item.relativeMinutes, t),
      status: 'relativeMinutes' in item && !task.dueDatetime ? t('reminders.needsTime') : '',
      remove: () => setReminders({ ...reminders, add: reminders.add.filter((_, i) => i !== index) })
    }))
  ]
  const repeat = task.recurrence ? rruleToSpec(task.recurrence) : null
  const values: Record<Action, string | null> = {
    project: [project ? projectCaption(projects, project) : t('sidebar.inbox'), section && sectionCaption(sections, section)]
      .filter(Boolean).join(' / '),
    date: formatDue(task, now, timeFormat),
    priority: task.priority < 4 ? t('taskPanel.priorityShort', { priority: task.priority }) : null,
    labels: [...task.labelIds.map(id => names.get(id) ?? t('taskPanel.missingLabel', {
      name: known.current.get(id) ?? t('taskPanel.labels')
    })), ...newLabels].join(', '),
    reminders: alarms.map(item => item.text).join(', '),
    deadline: deadlineText(task.deadline, now, timeFormat)
  }
  const bar = new Set(quickAddBar.filter((id): id is Action => id !== 'attachment'))
  if (task.projectId !== base.projectId || task.sectionId !== base.sectionId) bar.add('project')
  for (const id of editable) {
    if ((values[id] && id !== 'project') || (open === id && (id === 'labels' || id === 'reminders'))) bar.add(id)
  }
  const clear: Partial<Record<Action, () => void>> = {
    date: () => change(applySchedule(task, { dueDate: null })),
    priority: () => change({ priority: 4 }),
    deadline: () => change({ deadline: null })
  }
  const more: MenuEntry[] = []
  if (!props.describing) more.push({
    id: 'description', label: t('quickAdd.action.description'), hint: '↓',
    icon: <Text size={20} aria-hidden />, onSelect: props.describe
  })
  for (const id of editable) {
    if (bar.has(id)) continue
    const Icon = QUICK_ADD_ICONS[id]
    more.push({
      id, label: t(`quickAdd.action.${id}`), icon: <Icon size={20} aria-hidden />,
      hint: hints[id], onSelect: () => setOpen(id)
    })
  }
  if (more.length) more.push({ id: 'divider', separator: true })
  more.push({ id: 'customize', label: t('quickAdd.action.customize'), onSelect: props.customize })

  return (
    <div className={controls.actionsAndPreview}>
      <button
        type="button" ref={plus} className={controls.plusButton}
        aria-label={t('preferences.quickAdd.more')} title={t('preferences.quickAdd.more')}
        aria-haspopup="menu" aria-expanded={open === 'more'}
        onClick={event => {
          anchor.current = event.currentTarget
          setOpen(open === 'more' ? null : 'more')
        }}
      >
        <Plus size={16} aria-hidden />
      </button>
      {[...bar].map(id => {
        const Icon = id === 'project' && !task.projectId ? Inbox : QUICK_ADD_ICONS[id]
        const label = t(`quickAdd.action.${id}`)
        const value = values[id]
        const remove = value && clear[id]
        const clearLabel = id === 'priority' ? t('taskEdit.clearPriority') : t('taskEdit.remove', { field: label })
        const tone = id === 'date' && value ? dueTone(task, now)
          : id === 'deadline' && task.deadline ? deadlineTone(task.deadline, now) : undefined
        return (
          <span key={id} className={controls.shortcut}>
            <span className={controls.shortcutItem} data-tone={tone}>
              <button
                type="button" title={value ? label + ' · ' + value : label} aria-label={label}
                aria-describedby={value ? shortcut + id : undefined}
                aria-haspopup="dialog"
                aria-expanded={open === id}
                onClick={event => {
                  anchor.current = event.currentTarget
                  setOpen(open === id ? null : id)
                }}
              >
                <Icon size={16} aria-hidden style={id === 'priority' ? { color: PRIORITY_COLORS[task.priority] } : undefined}
                  fill={id === 'priority' && task.priority < 4 ? 'currentColor' : 'none'} />
                {value ? null : <span>{label}</span>}
              </button>
              {value ? (
                <span id={shortcut + id}>
                  {value}
                  {id === 'date' && task.recurrence ? <Repeat2 className={styles.repeat} size={13} aria-hidden /> : null}
                </span>
              ) : null}
            </span>
            {remove ? (
              <button type="button" className={controls.undoDate} onClick={() => {
                remove()
                plus.current?.focus()
              }} title={clearLabel} aria-label={clearLabel}>
                <X size={16} aria-hidden />
              </button>
            ) : null}
          </span>
        )
      })}
      <Menu open={open === 'more'} label={t('preferences.quickAdd.more')} anchorRef={anchor} items={more} onClose={close} />
      <PriorityPicker open={open === 'priority'} onClose={close} anchorRef={anchor}
        value={task.priority} onChange={priority => change({ priority })} />
      <MoveTaskDialog
        open={open === 'project'} anchorRef={anchor} onClose={close}
        current={{ projectId: task.projectId, sectionId: task.sectionId }}
        onChoose={({ projectId, sectionId }) => change({ projectId, sectionId })}
      />
      <DueDatePicker
        open={open === 'date'} anchorRef={anchor} onClose={close}
        due={task} now={now} startOfWeek={startOfWeek} timeFormat={timeFormat}
        repeatLabel={repeat ? describeSpec(repeat, t) : t('recurrenceEditor.field')}
        onApply={value => change(applySchedule(task, value))}
      />
      <DueDatePicker
        open={open === 'deadline'} anchorRef={anchor} onClose={close}
        due={{ dueDate: task.deadline, dueDatetime: null, dueString: null }}
        now={now} startOfWeek={startOfWeek} timeFormat={timeFormat} dayOnly
        onApply={value => change({ deadline: value.dueDate ?? null })}
      />
      <LabelPicker open={open === 'labels'} anchorRef={anchor} onClose={close}
        ids={task.labelIds} names={newLabels} missing={missing}
        onToggle={(id, name, selected) => {
          if (id) change({ labelIds: selected ? [...task.labelIds, id] : task.labelIds.filter(value => value !== id) })
          else props.setNewLabels(selected ? [...newLabels, name] : newLabels.filter(value => value !== name))
        }} />
      <ReminderPicker
        key={task.dueDatetime ?? task.dueDate ?? 'none'} task={task} open={open === 'reminders'}
        existing={[...visible, ...reminders.add]}
        anchorRef={anchor} onClose={close} onAdd={item => {
          setReminders({ ...reminders, add: [...reminders.add, item] })
          return true
        }}
      >
        {alarms.length ? (
          <div className={panel.reminderColumn}>
            {alarms.map(alarm => (
              <span className={panel.reminderItem} key={alarm.key}>
                <Bell size={12} aria-hidden />
                <span>{alarm.text}</span>
                {alarm.status ? <span className={panel.firedBadge}>{alarm.status}</span> : null}
                <button type="button" className={panel.reminderRemove} onClick={alarm.remove} aria-label={t('reminders.remove')}>
                  <X size={12} aria-hidden />
                </button>
              </span>
            ))}
          </div>
        ) : null}
      </ReminderPicker>
    </div>
  )
}
