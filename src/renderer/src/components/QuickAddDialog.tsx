import { projectCaption, sectionCaption } from '../lib/moveTargets'
import { placeCaret, RichField } from './RichField'
import { tokenRanges } from '@shared/quick-add-highlight'
import { LIMITS } from '@shared/limits'
import type { CommandId } from '../lib/commands'
import { hint } from './CommandHint'
import { LimitCounter } from './LimitCounter'
import { useEffect, useState, useMemo, useRef, useId, useImperativeHandle, type RefObject } from 'react'
import { ArrowUp, Inbox, Paperclip, Plus, Text, X } from 'lucide-react'
import { QUICK_ADD_ACTIONS, type QuickAddAction } from '@shared/quick-add-actions'
import { QUICK_ADD_ICONS } from './QuickAddActions'
import { useT } from '../lib/useT'
import { dueTone, formatDue } from '../lib/format'
import { useClock } from '../lib/clock'
import { useSubmission } from '../lib/useSubmission'
import { useAutoFocus } from '../lib/hooks'
import { useQuickAdd } from '../lib/useQuickAdd'
import { useTaskCreation, useTasksCreation } from '../lib/useTaskCreation'
import { useAppStore, type QuickAddDefaults } from '../store/appStore'
import { useInlineDraft } from '../lib/drafts'
import { useLayer } from '../lib/layers'
import type { Task } from '@shared/types'
import type { PickedFile } from '@shared/api'
import { QuickAddDescription, titleKeyHandler } from './QuickAddDescription'
import { usePasteLines } from './QuickAddPaste'
import { useTriggerPicker } from './QuickAddPicker'
import { QuickAddPreview } from './QuickAddPreview'
import { ConfirmDialog } from './ConfirmDialog'
import { dismissOverlay } from '../lib/overlayMotion'
import { Dialog } from './Dialog'
import { ReminderPicker, PendingAlarms } from './ReminderPicker'
import { QuickAddSchedule } from './QuickAddSchedule'
import { Menu } from './Menu'
import { LabelPicker } from './LabelPicker'
import { MoveTaskDialog } from './MoveTaskDialog'
import { PriorityPicker } from './PriorityPicker'
import { PRIORITY_COLORS } from '../lib/colors'
import { appendToken } from '../lib/quickAddInsert'
import styles from './QuickAddDialog.module.css'

const shortcutCommands: Partial<Record<QuickAddAction, CommandId>> = {
  project: 'quickAddProject', labels: 'quickAddLabel', reminders: 'quickAddReminder', deadline: 'quickAddDeadline'
}

export function QuickAddDialog(): React.JSX.Element {
  const defaults = useAppStore((state) => state.quickAddDefaults)
  const close = useAppStore((state) => state.closeQuickAdd)
  // The OS can supply additional files while the dialog is already open.
  const updateFiles = (update: UpdateFiles): void => useAppStore.setState(({ quickAddDefaults }) => ({
    quickAddDefaults: { ...quickAddDefaults, attachments: update(quickAddDefaults.attachments ?? []) }
  }))
  return <QuickAddEditor defaults={defaults} onCancel={close} onFilesChange={updateFiles} />
}

export type NextPosition = 'next' | 'below' | 'above'

export type EditorGuard = RefObject<((proceed: () => void) => void) | null>
type UpdateFiles = (files: PickedFile[]) => PickedFile[]
type Destination = 'close' | 'customize' | (() => void)

/** Keep the input state mounted while its parent task is unavailable. */
export type RecoverCreation = (draft: { text: string; files: PickedFile[]; busy: boolean }) => React.JSX.Element

interface EditorProps {
  recover?: RecoverCreation
  guardRef?: EditorGuard
  defaults: QuickAddDefaults
  parentId?: string | null
  inlineClassName?: string
  autoFocus?: boolean
  placeholder?: string
  keepOpen?: boolean
  onCreated?: (task: Task, place: NextPosition) => void
  onFilesChange?: (update: UpdateFiles) => void
  onCancel: () => void
}

/** One editor for Q and the six inline creation sites. Position stays with the caller. */
export function QuickAddEditor({
  defaults, parentId, guardRef, inlineClassName, recover, autoFocus = true, placeholder, keepOpen, onCreated, onCancel, onFilesChange
}: EditorProps): React.JSX.Element {
  const inline = Boolean(inlineClassName)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const now = useClock()
  const createTaskFromParsed = useTaskCreation()
  const createMany = useTasksCreation()
  const [confirmDiscard, setConfirmDiscard] = useState<{ destination: Destination } | null>(null)
  const [localFiles, setLocalFiles] = useState<PickedFile[]>([])
  const files = onFilesChange ? defaults.attachments ?? [] : localFiles
  const setFiles = onFilesChange ?? setLocalFiles
  const [picking, setPicking] = useState(false)
  const openPreferences = useAppStore((state) => state.openPreferences)
  const inputRef = useAutoFocus<HTMLDivElement>(autoFocus && !recover)
  const { run, busy, locked } = useSubmission(parentId, inputRef)
  const t = useT()
  const quickAdd = useQuickAdd(defaults, Boolean(parentId))
  const { value, parsed } = quickAdd
  const project = parsed.projectName && !parsed.projectId ? undefined : quickAdd.project
  const picker = useTriggerPicker(quickAdd, inputRef, defaults.projectId ?? null)

  const finish = (saved: Task[], place: NextPosition): void => {
    // A redirected line must not decide the position in the original column.
    const sibling = [...saved].reverse().find((task) =>
      task.parentId === (parentId ?? null) &&
      task.projectId === (defaults.projectId ?? null) &&
      task.sectionId === (defaults.sectionId ?? null)
    )
    if (sibling) onCreated?.(sibling, place)
    if (onFilesChange) {
      // A file received from the OS during IPC wasn't sent with this task.
      const state = useAppStore.getState()
      const sent = new Set(files.map(file => file.token))
      const next = state.quickAddDefaults.attachments?.filter(file => !sent.has(file.token))
      if (next?.length) {
        quickAdd.reset()
        state.openQuickAdd({ attachments: next })
        return
      }
    }
    if (!keepOpen) {
      onCancel()
      return
    }
    quickAdd.reset()
    setFiles(() => [])
  }

  const paste = usePasteLines(quickAdd, lines => {
    if (busy || picking) return
    void run(() => createMany(lines, defaults, {
      parentId, childOrder: defaults.childOrder, description: quickAdd.description ?? undefined
    }), tasks => {
      if (tasks.length) finish(tasks, 'next')
    })
  }, files.length > 0)

  const missingTime = !parsed.dueDatetime && quickAdd.alarms.some(item => 'relativeMinutes' in item)
  const valid = Boolean(parsed.content.trim()) && !picking && !busy && !missingTime
  const submit = (place: NextPosition = 'next'): void => {
    if (!valid) return
    void run(() => createTaskFromParsed(parsed, { ...defaults, attachments: files }, {
      parentId, description: quickAdd.description ?? undefined, childOrder: defaults.childOrder
    }), task => finish([task], place))
  }

  const leave = (destination: Destination): void => {
    onCancel()
    if (destination === 'customize') openPreferences('quickAdd')
    else if (typeof destination === 'function') destination()
  }
  const requestLeave = (destination: Destination): void => {
    // The store can publish the task before React clears its title.
    // Keep this render blocked even after the IPC ticket was released.
    if (busy || locked() || picking) return
    if (value.trim() || quickAdd.hasChoices || quickAdd.description || quickAdd.selectedDue?.dueDate || quickAdd.alarms.length || parsed.durationAmount || files.length) setConfirmDiscard({ destination })
    else if (!inline && destination === 'close') dismissOverlay(inputRef, onCancel)
    else leave(destination)
  }
  useInlineDraft(inline && !recover, requestLeave)
  useImperativeHandle(guardRef, () => requestLeave)
  const requestClose = (): void => requestLeave('close')
  // Inside task details, Escape belongs to the focused editor before the parent dialog.
  const [editing, setEditing] = useState(false)
  useLayer(inline && editing && !recover, 'panel', requestClose)

  const controls = (
    <span className={styles.controls}>
      <button type="button" className={styles.close} onClick={requestClose} aria-label={t('common.cancel')}>
        <X size={24} viewBox="-1 -1 26 26" strokeWidth={1.5} aria-hidden />
      </button>
      <button
        type="submit"
        className={styles.send}
        disabled={busy || picking || (inline && !valid)}
        aria-disabled={!valid || undefined}
        aria-label={t('mainView.addTask')}
        {...hint(t('mainView.addTask'))}
      >
        <ArrowUp size={24} viewBox="0 -2 24 28" preserveAspectRatio="none" aria-hidden />
      </button>
    </span>
  )

  const plusRef = useRef<HTMLButtonElement>(null)
  const projectRef = useRef<HTMLButtonElement>(null)
  const priorityRef = useRef<HTMLButtonElement>(null)
  const labelsRef = useRef<HTMLButtonElement>(null)
  type Tray = 'project' | 'priority' | 'labels'
  const [tray, setTray] = useState<{ id: Tray; origin: 'menu' | 'bar' } | null>(null)
  const [plusOpen, setPlusOpen] = useState(false)
  const dateRef = useRef<HTMLButtonElement>(null)
  const remindersRef = useRef<HTMLButtonElement>(null)
  const [remindersOpen, setRemindersOpen] = useState<'menu' | 'bar' | null>(null)
  const [dateOpen, setDateOpen] = useState<'menu' | 'bar' | null>(null)
  const settings = useAppStore((state) => state.settings)
  const notify = useAppStore((state) => state.notify)
  // A trigger after the text, the caret where it should be, and the pickers that follow it (plan E85).
  const [pendingCaret, setPendingCaret] = useState<number | null>(null)
  const insert = (token: string, caretFromEnd = 0): void => {
    const next = appendToken(value, token, caretFromEnd)
    quickAdd.setValue(next.value)
    setPendingCaret(next.caret)
  }
  // After the menu has closed (it gives the focus back to the "+"), the field takes it.
  useEffect(() => {
    if (pendingCaret === null || plusOpen || dateOpen) return
    const input = inputRef.current
    if (!input) return
    const restore = () => {
      if (!input.isConnected) return
      input.focus()
      placeCaret(input, pendingCaret)
      picker.syncCaret(pendingCaret)
      setPendingCaret(null)
    }
    // The recurrence dialog releases the modal underneath in the next render.
    if (input.closest('[inert]')) {
      const timer = window.setTimeout(restore, 0)
      return () => window.clearTimeout(timer)
    }
    restore()
  }, [pendingCaret, plusOpen, dateOpen, value, inputRef, picker])
  const attach = async (): Promise<void> => {
    if (picking || busy || files.length >= LIMITS.attachments) return
    setPicking(true)
    const result = await window.rea.attachments.pickFiles()
    setPicking(false)
    if (!result.ok) {
      notify(result.error)
      return
    }
    if (result.data.length === 0) return
    const room = LIMITS.attachments - files.length
    if (result.data.length > room) {
      notify(t('quickAdd.attachmentLimit', { count: LIMITS.attachments }))
    }
    setFiles((current) => [...current, ...result.data].slice(0, LIMITS.attachments))
    inputRef.current?.focus()
  }
  const handlers: Record<QuickAddAction, () => void> = {
    project: () => setTray({ id: 'project', origin: 'menu' }),
    date: () => setDateOpen('menu'),
    attachment: () => void attach(),
    priority: () => setTray({ id: 'priority', origin: 'menu' }),
    reminders: () => setRemindersOpen('menu'),
    labels: () => setTray({ id: 'labels', origin: 'menu' }),
    deadline: () => insert('{}', 1)
  }
  const hints: Partial<Record<QuickAddAction, string>> = { priority: '!!', reminders: '!', labels: '@', deadline: '{' }
  const action = (id: QuickAddAction) => {
    const Icon = QUICK_ADD_ICONS[id]
    const disabled = (id === 'project' && Boolean(parentId)) ||
      (id === 'attachment' && (picking || files.length >= LIMITS.attachments))
    return { id, disabled, label: t(`quickAdd.action.${id}`), icon: <Icon size={24} strokeWidth={1.5} aria-hidden />, hint: hints[id], onSelect: handlers[id] }
  }
  const plusItems = [
    {
      id: 'description',
      label: t('quickAdd.action.description'),
      hint: '↓',
      icon: <Text size={20} aria-hidden />,
      onSelect: () => {
        if (quickAdd.description === null) quickAdd.setDescription('')
      }
    },
    ...QUICK_ADD_ACTIONS.map(action),
    { id: 'customize-separator', separator: true },
    { id: 'customize', label: t('quickAdd.action.customize'), onSelect: () => requestLeave('customize') }
  ]

  const expanded = inline || Boolean(value.trim() || quickAdd.hasChoices || quickAdd.selectedDue?.dueDate || quickAdd.alarms.length || parsed.durationAmount)
  const plus = (
    <button
      ref={plusRef}
      type="button"
      className={styles.plusButton}
      onClick={() => setPlusOpen((open) => !open)}
      aria-label={t('quickAdd.actions')}
      {...hint(t('quickAdd.actions'))}
      aria-haspopup="menu"
      aria-expanded={plusOpen}
    >
      <Plus size={16} viewBox="-1 -1 26 26" aria-hidden />
    </button>
  )
  const projects = useAppStore(state => state.projects)
  const sections = useAppStore(state => state.sections)
  const section = parsed.sectionId ? sections.find(item => item.id === parsed.sectionId) : undefined
  const currentProject = project ? projectCaption(projects, project) : (parsed.projectName
    ? t('quickAdd.preview.newProject', { name: parsed.projectName })
    : t('sidebar.inbox'))
  const destination = parsed.destinationSelected && parsed.sectionName
    ? currentProject + ' / ' + (section ? sectionCaption(sections, section) : parsed.sectionName) : currentProject
  const undoDate = (): void => {
    if (quickAdd.pickedDate) quickAdd.applyDue({ dueDate: null })
    else quickAdd.keepDatesInTitle()
    inputRef.current?.focus()
  }
  const shortcutId = useId()
  const due = { ...parsed, isCompleted: false }
  const date = formatDue(due, now, timeFormat)
  const shortcuts = settings.quickAddBar.length > 0 ? (
    <div className={styles.shortcuts} role="group" aria-label={t('preferences.quickAdd.bar')}>
      {settings.quickAddBar.map((id) => {
        const item = action(id)
        const Icon = id === 'project' && !project && !parsed.projectName ? Inbox : QUICK_ADD_ICONS[id]
        const value = id === 'project' ? destination : id === 'date' ? date : null
        const keep = id === 'date' && date
          ? quickAdd.pickedDate ? t('quickAdd.preview.removeDate') : t('quickAdd.preview.keepDate', { value: date })
          : null
        const descriptionId = `${shortcutId}-${id}`
        // Project and Date have a fixed action name and a changing value. The icon
        // button spans the value as well, which is announced as its description.
        return (
          <span key={id} className={styles.shortcut}>
            <span className={styles.shortcutItem} data-tone={keep ? dueTone(due, now) : undefined}>
              <button
                type="button"
                ref={id === 'date' ? dateRef : id === 'reminders' ? remindersRef : id === 'project'
                  ? projectRef : id === 'priority' ? priorityRef : id === 'labels' ? labelsRef : undefined}
                aria-haspopup={id === 'attachment' || id === 'deadline' ? undefined : 'dialog'}
                aria-expanded={id === 'attachment' || id === 'deadline' ? undefined :
                  id === 'date' ? Boolean(dateOpen) : id === 'reminders' ? Boolean(remindersOpen) :
                  tray?.origin === 'bar' && tray.id === id}
                onClick={id === 'date' ? () => setDateOpen('bar')
                  : id === 'reminders' ? () => setRemindersOpen('bar')
                    : id === 'project' || id === 'priority' || id === 'labels'
                      ? () => setTray({ id, origin: 'bar' }) : item.onSelect}
                disabled={item.disabled}
                aria-label={item.label}
                aria-describedby={value ? descriptionId : undefined}
                data-has-value={value ? true : undefined}
                {...hint(
                  id === 'attachment' && item.disabled ? t('quickAdd.attachmentLimit', { count: LIMITS.attachments }) : item.label,
                  item.disabled ? undefined : shortcutCommands[id]
                )}
              >
                <Icon size={16} aria-hidden style={id === 'priority' && parsed.priority
                  ? { color: PRIORITY_COLORS[parsed.priority] } : undefined} />
                {value ? null : <span>{item.label}</span>}
              </button>
              {value ? <span id={descriptionId}>{value}</span> : null}
            </span>
            {keep ? (
              <button
                type="button"
                className={styles.undoDate}
                onClick={undoDate}
                aria-label={keep}
                title={keep}
              >
                <X size={16} aria-hidden />
              </button>
            ) : null}
          </span>
        )
      })}
    </div>
  ) : null

  const highlighted = useMemo(() => tokenRanges(value, parsed.content), [value, parsed.content])

  const form = (
    <form
      className={inlineClassName}
      data-inline-composer={inline || undefined}
      inert={busy}
      aria-busy={busy}
      onFocusCapture={(event) => {
        if (inline && event.currentTarget.contains(event.target)) setEditing(true)
      }}
      onBlurCapture={(event) => {
        if (inline && !event.currentTarget.contains(event.relatedTarget)) setEditing(false)
      }}
      onSubmit={(event) => {
        event.preventDefault()
        // Keep the aria-disabled button in the tab order. Return to the
        // title only when a valid submission is about to disable the button.
        if (valid && document.activeElement === (event.nativeEvent as SubmitEvent).submitter) {
          inputRef.current?.focus()
        }
        void submit()
      }}
    >
      <div className={styles.inputRow} data-expanded={expanded || undefined}>
        {expanded ? null : plus}
        <div className={styles.inputWrap}>
          <RichField
            singleLine
            ref={inputRef}
            className={styles.input}
            value={value}
            highlights={highlighted}
            onChange={quickAdd.setValue}
            onCaret={picker.syncCaret}
            onKeyDown={(event, selection) => {
              if (picker.handleKey(event)) return
              if (inline && event.key === 'Escape') {
                event.preventDefault()
                requestClose()
                return
              }
              if (inline && event.key === 'Enter' && (event.shiftKey || event.ctrlKey || event.metaKey)) {
                event.preventDefault()
                void submit(event.shiftKey ? 'below' : 'above')
                return
              }
              if (event.key === 'Enter') {
                event.preventDefault()
                void submit()
                return
              }
              titleKeyHandler(quickAdd)(event, selection)
            }}
            onPaste={paste.onPaste}
            {...picker.inputProps}
            placeholder={placeholder ?? t(inline ? 'composer.placeholder' : 'quickAddText.placeholder')}
            aria-label={t(inline ? 'composer.newTask' : 'mainView.addTask')}
          />
        </div>
        <LimitCounter length={value.length} limit={LIMITS.taskContent} />
        {expanded ? null : controls}
      </div>
      {recover ? null : picker.list}
      <Menu
        open={plusOpen && !recover}
        placement="bottom-start"
        onClose={() => setPlusOpen(false)}
        anchorRef={plusRef}
        label={t('quickAdd.actions')}
        items={plusItems}
      />
      {tray?.id === 'project' && !recover && (
        <MoveTaskDialog open current={quickAdd.destination} onClose={() => setTray(null)}
          anchorRef={tray.origin === 'bar' && expanded && settings.quickAddBar.includes('project') ? projectRef : plusRef}
          onChoose={({ projectId, sectionId }) => {
            quickAdd.chooseProject({ projectId, sectionId })
            setPendingCaret(value.length)
          }}
          onCreate={projectName => {
            quickAdd.chooseProject({ projectId: null, sectionId: null, projectName })
            setPendingCaret(value.length)
          }} />
      )}
      {tray?.id === 'priority' && !recover && (
        <PriorityPicker open returnRef={inputRef} onClose={() => setTray(null)}
          anchorRef={tray.origin === 'bar' && expanded && settings.quickAddBar.includes('priority') ? priorityRef : plusRef}
          value={parsed.priority ?? defaults.priority ?? 4} onChange={quickAdd.choosePriority} />
      )}
      {tray?.id === 'labels' && !recover && (
        <LabelPicker open onClose={() => setTray(null)}
          anchorRef={tray.origin === 'bar' && expanded && settings.quickAddBar.includes('labels') ? labelsRef : plusRef}
          ids={quickAdd.labelIds} names={quickAdd.labelNames} missing={quickAdd.missingLabels} onToggle={quickAdd.toggleLabel} />
      )}
      {dateOpen && !recover ? (
        <QuickAddSchedule
          state={quickAdd}
          anchorRef={dateOpen === 'bar' ? dateRef : plusRef}
          now={now}
          onClose={() => setDateOpen(null)}
          onApplied={() => setPendingCaret(value.length)}
        />
      ) : null}
      {remindersOpen && !recover ? (
        <ReminderPicker
          open
          task={parsed}
          existing={parsed.reminders}
          onClose={() => setRemindersOpen(null)}
          anchorRef={remindersOpen === 'bar' ? remindersRef : plusRef}
          onAdd={item => {
            quickAdd.setAlarms([...quickAdd.alarms, item])
            return true
          }}
        >
          <PendingAlarms reminders={quickAdd.alarms}
            remove={index => quickAdd.setAlarms(quickAdd.alarms.filter((_, i) => i !== index))} />
        </ReminderPicker>
      ) : null}
      {missingTime && <span role="alert" className={styles.alarmWarning}>{t('reminders.needsTime')}</span>}
      {/* A suspended paste owns a selection in this editor. Keep the
          fields mounted while the recovery dialog covers the task. */}
      {recover ? null : paste.dialog}
      <QuickAddDescription state={quickAdd} titleRef={inputRef} onSubmit={() => void submit()} />
      {files.length > 0 ? (
        <ul className={styles.attachments} aria-label={t('quickAdd.attachments')}>
          {files.map((file) => (
            <li key={file.token} className={styles.attachment}>
              <Paperclip size={12} aria-hidden />
              {file.name}
              <button
                type="button"
                className={styles.removeFile}
                aria-label={t('taskPanel.removeFile', { name: file.name })}
                onClick={() => {
                  setFiles((items) => items.filter((item) => item.token !== file.token))
                  inputRef.current?.focus()
                }}
              >
                <X size={14} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {expanded ? (
        <div className={styles.chipsRow}>
          <div className={styles.actionsAndPreview}>
            {plus}
            {shortcuts}
            <QuickAddPreview
              parsed={parsed}
              project={project}
              showProject={!settings.quickAddBar.includes('project')}
              showDate={!settings.quickAddBar.includes('date')}
              now={now}
              timeFormat={timeFormat}
              className={styles.preview}
              onKeepDateInTitle={undoDate}
              pickedDate={quickAdd.pickedDate}
            />
          </div>
          {controls}
        </div>
      ) : null}
    </form>
  )
  return (
    <>
      {inline ? form : (
        <Dialog
          open
          motion="zoom"
          onClose={requestClose}
          label={t('mainView.addTask')}
          initialFocusRef={inputRef}
          overlayClassName={styles.overlay}
          className={styles.dialog}
        >
          {form}
        </Dialog>
      )}
      <ConfirmDialog
        open={confirmDiscard !== null && !recover}
        title={t('quickAddText.discardTitle')}
        description={t('quickAddText.discardDescription')}
        confirmLabel={t('quickAddText.discard')}
        danger
        onCancel={() => {
          setConfirmDiscard(null)
          // The underlying dialog is still inert until the top layer unmounts.
          window.requestAnimationFrame(() => inputRef.current?.focus())
        }}
        onConfirm={() => leave(confirmDiscard?.destination ?? 'close')}
      />
      {recover?.({ text: [value, quickAdd.description].filter(Boolean).join('\n\n'), files, busy: busy || picking })}
    </>
  )
}
