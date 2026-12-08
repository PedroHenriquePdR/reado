import { tokenRanges } from '@shared/quick-add-highlight'
import { LIMITS } from '@shared/limits'
import { LimitCounter } from './LimitCounter'
import { useEffect, useState, useMemo, useRef } from 'react'
import { ArrowUp, AtSign, Bell, CalendarDays, Flag, Hash, Paperclip, Plus, Target, Text, X } from 'lucide-react'
import { useT } from '../lib/useT'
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
import { DueDatePicker } from './DueDatePicker'
import { Menu } from './Menu'
import { appendToken, dueChangeText } from '../lib/quickAddInsert'
import styles from './QuickAddDialog.module.css'

export function QuickAddDialog(): React.JSX.Element {
  const defaults = useAppStore((state) => state.quickAddDefaults)
  const closeQuickAdd = useAppStore((state) => state.closeQuickAdd)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const now = useClock()
  const createTaskFromParsed = useTaskCreation()
  const inputRef = useAutoFocus<HTMLInputElement>()

  const quickAdd = useQuickAdd(defaults)
  const { value, parsed, project } = quickAdd
  const picker = useTriggerPicker(quickAdd, inputRef, defaults.projectId ?? null)
  const createMany = useTasksCreation()
  const paste = usePasteLines(quickAdd, (parsedList) => {
    void createMany(parsedList, defaults).then((tasks) => {
      if (tasks) closeQuickAdd()
    })
  })
  const [busy, setBusy] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const t = useT()

  const submit = async (): Promise<void> => {
    if (busy || !parsed.content.trim()) return
    setBusy(true)
    const task = await createTaskFromParsed(parsed, defaults, { description: quickAdd.description ?? undefined })
    setBusy(false)
    if (task) closeQuickAdd()
  }

  // As the original: closing with text asks before throwing it away.
  const requestClose = (): void => {
    if (value.trim() || quickAdd.description) setConfirmDiscard(true)
    else closeQuickAdd()
  }

  const controls = (
    <span className={styles.controls}>
      <button type="button" className={styles.close} onClick={requestClose} aria-label={t('common.cancel')}>
        <X size={18} aria-hidden />
      </button>
      <button
        type="submit"
        className={styles.send}
        disabled={busy || !parsed.content.trim()}
        aria-label={t('mainView.addTask')}
        title={t('mainView.addTask')}
      >
        <ArrowUp size={18} aria-hidden />
      </button>
    </span>
  )

  const plusRef = useRef<HTMLButtonElement>(null)
  const [plusOpen, setPlusOpen] = useState(false)
  const [dateOpen, setDateOpen] = useState(false)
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
  const plusItems = [
    {
      id: 'description',
      label: t('quickAdd.action.description'),
      hint: '↓',
      icon: <Text size={14} />,
      onSelect: () => {
        if (quickAdd.description === null) quickAdd.setDescription('')
      }
    },
    { id: 'project', label: t('quickAdd.action.project'), icon: <Hash size={14} />, onSelect: () => insert('#') },
    { id: 'date', label: t('quickAdd.action.date'), icon: <CalendarDays size={14} />, onSelect: () => setDateOpen(true) },
    { id: 'attachment', label: t('quickAdd.action.attachment'), icon: <Paperclip size={14} />, onSelect: () => void attach() },
    { id: 'priority', label: t('quickAdd.action.priority'), hint: '!!', icon: <Flag size={14} />, onSelect: () => insert('!!') },
    { id: 'reminders', label: t('quickAdd.action.reminders'), hint: '!', icon: <Bell size={14} />, onSelect: () => insert('!') },
    { id: 'labels', label: t('quickAdd.action.labels'), hint: '@', icon: <AtSign size={14} />, onSelect: () => insert('@') },
    { id: 'deadline', label: t('quickAdd.action.deadline'), hint: '{', icon: <Target size={14} />, onSelect: () => insert('{}', 1) }
  ]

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
        <div className={styles.inputRow}>
          {/* As the original (plan E85): the "+" opens the task's actions. */}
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
            <Plus size={18} aria-hidden />
          </button>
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
          {value.trim() ? null : controls}
        </div>
        {picker.list}
        <Menu
          open={plusOpen}
          onClose={() => setPlusOpen(false)}
          anchorRef={plusRef}
          label={t('quickAdd.actions')}
          items={plusItems}
        />
        <DueDatePicker
          open={dateOpen}
          onClose={() => setDateOpen(false)}
          anchorRef={plusRef}
          due={{ dueDate: null, dueDatetime: null, dueString: null }}
          now={now}
          startOfWeek={settings.startOfWeek}
          timeFormat={settings.timeFormat}
          onApply={(change) => {
            setDateOpen(false)
            const text = dueChangeText(change, settings.dateFormat)
            if (text) insert(text)
          }}
        />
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

        {value.trim() ? (
          // As the original: the recognized parts as chips, then × and ↑.
          <div className={styles.chipsRow}>
            <QuickAddPreview
              parsed={parsed}
              project={project}
              now={now}
              timeFormat={timeFormat}
              className={styles.preview}
              onKeepDateInTitle={quickAdd.keepDatesInTitle}
            />
            {controls}
          </div>
        ) : null}
      </form>
    </Dialog>
    <ConfirmDialog
      open={confirmDiscard}
      title={t('quickAddText.discardTitle')}
      description={t('quickAddText.discardDescription')}
      confirmLabel={t('quickAddText.discard')}
      danger
      onCancel={() => setConfirmDiscard(false)}
      onConfirm={() => {
        setConfirmDiscard(false)
        closeQuickAdd()
      }}
    />
    </>
  )
}
