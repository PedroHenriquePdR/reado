import { tokenRanges } from '@shared/quick-add-highlight'
import { LIMITS } from '@shared/limits'
import { LimitCounter } from './LimitCounter'
import { useEffect, useState, useMemo, useRef, useId } from 'react'
import { ArrowUp, Inbox, Paperclip, Plus, Text, X } from 'lucide-react'
import { QUICK_ADD_ACTIONS, type QuickAddAction } from '@shared/quick-add-actions'
import { QUICK_ADD_ICONS } from './QuickAddActions'
import { useT } from '../lib/useT'
import { dueTone, formatDue } from '../lib/format'
import { useClock } from '../lib/clock'
import { useAutoFocus } from '../lib/hooks'
import { useQuickAdd } from '../lib/useQuickAdd'
import { useTaskCreation, useTasksCreation } from '../lib/useTaskCreation'
import { useAppStore } from '../store/appStore'
import { QuickAddDescription, titleKeyHandler } from './QuickAddDescription'
import { usePasteLines } from './QuickAddPaste'
import { useTriggerPicker } from './QuickAddPicker'
import { QuickAddPreview } from './QuickAddPreview'
import { ConfirmDialog } from './ConfirmDialog'
import { Dialog } from './Dialog'
import { QuickAddSchedule } from './QuickAddSchedule'
import { Menu } from './Menu'
import { appendToken } from '../lib/quickAddInsert'
import styles from './QuickAddDialog.module.css'

export function QuickAddDialog(): React.JSX.Element {
  const defaults = useAppStore((state) => state.quickAddDefaults)
  const closeQuickAdd = useAppStore((state) => state.closeQuickAdd)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const now = useClock()
  const createTaskFromParsed = useTaskCreation()
  const [confirmDiscard, setConfirmDiscard] = useState<'close' | 'customize' | null>(null)
  const inputRef = useAutoFocus<HTMLInputElement>()

  const quickAdd = useQuickAdd(defaults)
  const { value, parsed } = quickAdd
  // A typed, not-yet-created project takes precedence over the current view.
  const project = parsed.projectName && !parsed.projectId ? undefined : quickAdd.project
  const picker = useTriggerPicker(quickAdd, inputRef, defaults.projectId ?? null)
  const createMany = useTasksCreation()
  const paste = usePasteLines(quickAdd, (parsedList) => {
    void createMany(parsedList, defaults, { childOrder: defaults.childOrder }).then((tasks) => {
      if (tasks) closeQuickAdd()
    })
  })
  const [busy, setBusy] = useState(false)
  const openPreferences = useAppStore((state) => state.openPreferences)
  const t = useT()

  const submit = async (): Promise<void> => {
    if (busy || !parsed.content.trim()) return
    setBusy(true)
    const task = await createTaskFromParsed(parsed, defaults, {
      description: quickAdd.description ?? undefined,
      childOrder: defaults.childOrder
    })
    setBusy(false)
    if (task) closeQuickAdd()
  }

  // Both routes out of the dialog protect the current draft.
  const leave = (destination: 'close' | 'customize'): void => {
    if (destination === 'customize') openPreferences('quickAdd')
    else closeQuickAdd()
  }
  const requestLeave = (destination: 'close' | 'customize'): void => {
    if (value.trim() || quickAdd.description || quickAdd.selectedDue?.dueDate || defaults.attachments?.length) setConfirmDiscard(destination)
    else leave(destination)
  }
  const requestClose = (): void => requestLeave('close')

  const controls = (
    <span className={styles.controls}>
      <button type="button" className={styles.close} onClick={requestClose} aria-label={t('common.cancel')}>
        <X size={24} strokeWidth={1.5} aria-hidden />
      </button>
      <button
        type="submit"
        className={styles.send}
        disabled={busy || !parsed.content.trim()}
        aria-label={t('mainView.addTask')}
        title={t('mainView.addTask')}
      >
        <ArrowUp size={24} aria-hidden />
      </button>
    </span>
  )

  const plusRef = useRef<HTMLButtonElement>(null)
  const [plusOpen, setPlusOpen] = useState(false)
  const dateRef = useRef<HTMLButtonElement>(null)
  const [dateOpen, setDateOpen] = useState<'menu' | 'bar' | null>(null)
  const settings = useAppStore((state) => state.settings)
  const openQuickAdd = useAppStore((state) => state.openQuickAdd)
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
    input.focus()
    input.setSelectionRange(pendingCaret, pendingCaret)
    picker.syncCaret(pendingCaret)
    setPendingCaret(null)
  }, [pendingCaret, plusOpen, dateOpen, value, inputRef, picker])
  const attach = async (): Promise<void> => {
    const result = await window.rea.attachments.pickFiles()
    if (!result.ok) {
      notify(result.error)
      return
    }
    if (result.data.length === 0) return
    openQuickAdd({ ...defaults, attachments: [...(defaults.attachments ?? []), ...result.data] })
  }
  const handlers: Record<QuickAddAction, () => void> = {
    project: () => insert('#'),
    date: () => setDateOpen('menu'),
    attachment: () => void attach(),
    priority: () => insert('!!'),
    reminders: () => insert('!'),
    labels: () => insert('@'),
    deadline: () => insert('{}', 1)
  }
  const hints: Partial<Record<QuickAddAction, string>> = { priority: '!!', reminders: '!', labels: '@', deadline: '{' }
  const action = (id: QuickAddAction) => {
    const Icon = QUICK_ADD_ICONS[id]
    return { id, label: t(`quickAdd.action.${id}`), icon: <Icon size={20} aria-hidden />, hint: hints[id], onSelect: handlers[id] }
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

  const expanded = Boolean(value.trim() || quickAdd.selectedDue?.dueDate)
  const plus = (
    <button
      ref={plusRef}
      type="button"
      className={styles.plusButton}
      onClick={() => setPlusOpen((open) => !open)}
      aria-label={t('quickAdd.actions')}
      title={t('quickAdd.actions')}
      aria-haspopup="menu"
      aria-expanded={plusOpen}
    >
      <Plus size={16} aria-hidden />
    </button>
  )
  const destination = project?.name ?? (parsed.projectName
    ? t('quickAdd.preview.newProject', { name: parsed.projectName })
    : t('sidebar.inbox'))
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
                ref={id === 'date' ? dateRef : undefined}
                onClick={id === 'date' ? () => setDateOpen('bar') : item.onSelect}
                aria-label={item.label}
                aria-describedby={value ? descriptionId : undefined}
                title={item.label}
              >
                <Icon size={16} aria-hidden />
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

  const mirrorRef = useRef<HTMLDivElement>(null)
  const highlighted = useMemo(() => {
    const ranges = tokenRanges(value, quickAdd.parsed.content)
    const parts: React.ReactNode[] = []
    let at = 0
    for (const [start, end] of ranges) {
      parts.push(value.slice(at, start), <mark key={start}>{value.slice(start, end)}</mark>)
      at = end
    }
    parts.push(value.slice(at))
    return parts
  }, [value, quickAdd.parsed.content])

  return (
    <>
    <Dialog
      open
      onClose={requestClose}
      label={t('mainView.addTask')}
      overlayClassName={styles.overlay}
      className={styles.dialog}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <div className={styles.inputRow} data-expanded={expanded || undefined}>
          {expanded ? null : plus}
          {/* The recognized parts highlighted behind the text, as the original (plan E82). */}
          <div className={styles.inputWrap}>
          <div ref={mirrorRef} className={styles.inputMirror} aria-hidden>
            {highlighted}
          </div>
          <input
            ref={inputRef}
            className={styles.input}
            value={value}
            onScroll={(event) => {
              if (mirrorRef.current) mirrorRef.current.scrollLeft = event.currentTarget.scrollLeft
            }}
            onChange={(event) => {
              quickAdd.setValue(event.target.value)
              picker.syncCaret(event.target.selectionStart)
            }}
            onKeyDown={(event) => {
              if (picker.handleKey(event)) return
              titleKeyHandler(quickAdd)(event)
            }}
            onSelect={(event) => picker.syncCaret(event.currentTarget.selectionStart)}
            onPaste={paste.onPaste}
            {...picker.inputProps}
            placeholder={t('quickAddText.placeholder')}
            aria-label={t('mainView.addTask')}
          />
          </div>
          <LimitCounter length={value.length} limit={LIMITS.taskContent} />
          {expanded ? null : controls}
        </div>
        {picker.list}
        <Menu
          open={plusOpen}
          placement="bottom-start"
          onClose={() => setPlusOpen(false)}
          anchorRef={plusRef}
          label={t('quickAdd.actions')}
          items={plusItems}
        />
        {dateOpen ? (
          <QuickAddSchedule
            state={quickAdd}
            anchorRef={dateOpen === 'bar' ? dateRef : plusRef}
            now={now}
            onClose={() => setDateOpen(null)}
            onApplied={() => setPendingCaret(value.length)}
          />
        ) : null}
        {paste.dialog}
        <QuickAddDescription state={quickAdd} titleRef={inputRef} onSubmit={() => void submit()} />
        {defaults.attachments && defaults.attachments.length > 0 ? (
          <ul className={styles.attachments} aria-label={t('quickAdd.attachments')}>
            {defaults.attachments.map((file) => (
              <li key={file.token} className={styles.attachment}>
                <Paperclip size={12} aria-hidden />
                {file.name}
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
    </Dialog>
    <ConfirmDialog
      open={confirmDiscard !== null}
      title={t('quickAddText.discardTitle')}
      description={t('quickAddText.discardDescription')}
      confirmLabel={t('quickAddText.discard')}
      danger
      onCancel={() => {
        setConfirmDiscard(null)
        // The underlying dialog is still inert until the top layer unmounts.
        window.requestAnimationFrame(() => inputRef.current?.focus())
      }}
      onConfirm={() => leave(confirmDiscard ?? 'close')}
    />
    </>
  )
}
