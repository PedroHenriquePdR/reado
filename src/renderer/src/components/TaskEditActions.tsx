import { useEffect, useId, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { Bell, Flag, Inbox, Plus, Repeat2, Tag, Text, X } from 'lucide-react'
import type { ReminderEdits } from '@shared/api'
import { LIMITS } from '@shared/limits'
import { QUICK_ADD_ACTIONS, type QuickAddAction } from '@shared/quick-add-actions'
import { firstOccurrenceOnOrAfter } from '@shared/recurrence'
import { describeSpec, rruleToSpec } from '@shared/recurrence-spec'
import { planReminderShift } from '@shared/reminders'
import { normalizeText } from '@shared/text'
import type { Reminder, Task } from '@shared/types'
import { useClock } from '../lib/clock'
import { colorVar, PRIORITY_COLORS } from '../lib/colors'
import { deadlineText, deadlineTone } from '../lib/deadline'
import { dueTone, formatDue } from '../lib/format'
import { formatRelativeReminder, formatReminder } from '../lib/reminders'
import { applySchedule } from '../lib/taskEdit'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { DueDatePicker } from './DueDatePicker'
import { Menu, type MenuEntry } from './Menu'
import { MoveTaskDialog } from './MoveTaskDialog'
import { Popover } from './Popover'
import { QUICK_ADD_ICONS } from './QuickAddActions'
import { RecurrenceEditor } from './RecurrenceEditor'
import { ReminderPicker } from './ReminderPicker'
import controls from './QuickAddDialog.module.css'
import panel from './TaskDetailPanel.module.css'
import styles from './InlineTaskEditor.module.css'

type Action = Exclude<QuickAddAction, 'attachment'>
type Tray = Action | 'repeat' | 'more'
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

function EditLabels({ task, change, newLabels, setNewLabels }: Pick<EditActionsProps,
  'task' | 'change' | 'newLabels' | 'setNewLabels'>): React.JSX.Element {
  const t = useT()
  const labels = useAppStore(state => state.labels)
  const [search, setSearch] = useState('')
  const query = normalizeText(search.trim())
  const full = task.labelIds.length + newLabels.length >= LIMITS.labelsPerTask
  const options = [
    ...labels.map(({ id, name, color }) => ({ id, name, color: colorVar(color), selected: task.labelIds.includes(id) })),
    ...newLabels.map(name => ({ id: null, name, color: undefined, selected: true }))
  ]
  const exact = options.find(item => normalizeText(item.name) === query)
  const toggle = ({ id, name, selected }: typeof options[number]): void => {
    if (!id) setNewLabels(newLabels.filter(value => value !== name))
    else if (selected) change({ labelIds: task.labelIds.filter(value => value !== id) })
    else if (!full) change({ labelIds: [...task.labelIds, id] })
  }
  const commit = (): void => {
    if (!query || (!exact?.selected && full)) return
    if (exact) toggle(exact)
    else setNewLabels([...newLabels, search.trim()])
    setSearch('')
  }
  return (
    <>
      <input
        className={panel.pickerSearch}
        aria-label={t('taskPanel.addLabel')}
        placeholder={t('taskPanel.labelSearch')}
        maxLength={LIMITS.name}
        value={search}
        onChange={event => setSearch(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault()
            commit()
          }
        }}
      />
      <ul className={panel.pickerList}>
        {options.filter(item => normalizeText(item.name).includes(query)).map(item => (
          <li key={item.id ? 'id-' + item.id : 'new-' + item.name}>
            <label className={panel.pickerOption}>
              <Tag size={14} aria-hidden style={{ color: item.color }} />
              <span className={panel.pickerName}>{item.name}</span>
              <input
                type="checkbox" checked={item.selected} disabled={full && !item.selected}
                onChange={() => toggle(item)}
              />
            </label>
          </li>
        ))}
      </ul>
      {query && !exact ? (
        <button type="button" className={panel.pickerCreate} onClick={commit} disabled={full}>
          <Plus size={14} aria-hidden />
          {t('taskPanel.createLabel', { name: search.trim() })}
        </button>
      ) : null}
    </>
  )
}

/** List edits never run the title through quick-add syntax. All fields are staged. */
export function TaskEditActions(props: EditActionsProps): React.JSX.Element {
  const { base, task, change, newLabels, reminders, setReminders } = props
  const t = useT()
  const now = useClock()
  const settings = useAppStore(state => state.settings)
  const { startOfWeek, timeFormat, quickAddBar } = settings
  const project = useAppStore(state => state.projects.find(item => item.id === task.projectId))
  const section = useAppStore(state => state.sections.find(item => item.id === task.sectionId))
  const labels = useAppStore(state => state.labels)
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
    project: [project?.name ?? t('sidebar.inbox'), section?.name].filter(Boolean).join(' / '),
    date: formatDue(task, now, timeFormat),
    priority: task.priority < 4 ? t('taskPanel.priorityShort', { priority: task.priority }) : null,
    labels: [...task.labelIds.map(id => labels.find(item => item.id === id)?.name), ...newLabels].filter(Boolean).join(', '),
    reminders: alarms.map(item => item.text).join(', '),
    deadline: deadlineText(task.deadline, now, timeFormat)
  }
  const bar = new Set(quickAddBar.filter((id): id is Action => id !== 'attachment'))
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
                aria-haspopup={id === 'priority' ? 'menu' : 'dialog'}
                aria-expanded={open === id || (id === 'date' && open === 'repeat')}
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
      <Menu
        open={open === 'priority'} onClose={close} anchorRef={anchor} label={t('taskPanel.priority')}
        items={([1, 2, 3, 4] as const).map(priority => ({
          id: 'p' + priority, label: t('taskMenu.priorityItem', { priority }), current: task.priority === priority,
          icon: <Flag size={16} style={{ color: PRIORITY_COLORS[priority] }} fill={priority < 4 ? 'currentColor' : 'none'} aria-hidden />,
          onSelect: () => change({ priority })
        }))}
      />
      <MoveTaskDialog
        open={open === 'project'} anchorRef={anchor} onClose={close}
        current={{ projectId: task.projectId, sectionId: task.sectionId }}
        onChoose={({ projectId, sectionId }) => change({ projectId, sectionId })}
      />
      <DueDatePicker
        open={open === 'date'} anchorRef={anchor} onClose={close}
        due={task} now={now} startOfWeek={startOfWeek} timeFormat={timeFormat}
        duration={{ amount: task.durationAmount, unit: task.durationUnit }}
        repeat={{
          label: repeat ? describeSpec(repeat, t) : t('recurrenceEditor.field'),
          onOpen: () => setOpen('repeat')
        }}
        onApply={value => change(applySchedule(task, value))}
      />
      <RecurrenceEditor
        open={open === 'repeat'} anchorRef={anchor} onClose={close}
        rule={task.recurrence} mode={task.recurrenceMode} dueDate={task.dueDate} now={now}
        onApply={value => {
          const first = value.recurrence && !task.dueDate ? firstOccurrenceOnOrAfter({ rrule: value.recurrence, now }) : null
          change(applySchedule(task, first ? { ...value, dueDate: first.dueDate } : value))
        }}
      />
      <DueDatePicker
        open={open === 'deadline'} anchorRef={anchor} onClose={close}
        due={{ dueDate: task.deadline, dueDatetime: null, dueString: null }}
        now={now} startOfWeek={startOfWeek} timeFormat={timeFormat} dayOnly
        onApply={value => change({ deadline: value.dueDate ?? null })}
      />
      <Popover
        open={open === 'labels'} anchorRef={anchor} onClose={close}
        label={t('taskPanel.labels')} className={panel.pickerPopover}
      >
        <EditLabels {...props} />
      </Popover>
      <ReminderPicker
        key={task.dueDatetime ?? task.dueDate ?? 'none'} task={task} open={open === 'reminders'}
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
