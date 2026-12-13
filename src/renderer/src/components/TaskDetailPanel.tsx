import { LIMITS, splitPastedTitle } from '@shared/limits'
import { LimitCounter } from './LimitCounter'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import clsx from 'clsx'
import {
  Bell,
  Copy,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CornerDownRight,
  PanelTop,
  Inbox,
  MoreHorizontal,
  Calendar,
  FileText,
  Flag,
  Hash,
  MessageSquare,
  Paperclip,
  Plus,
  Repeat2,
  Target,
  Tag,
  Pencil,
  Trash2,
  User,
  X
} from 'lucide-react'
import type { CreateReminderInput, PickedFile } from '@shared/api'
import { rruleProblem } from '@shared/recurrence'
import { describeSpec, rruleToSpec } from '@shared/recurrence-spec'
import { formatDateKey, pad2, parseDateKey } from '@shared/date'
import { RELATIVE_REMINDER_MINUTES } from '@shared/reminders'
import type { Attachment, Comment, Reminder, Task } from '@shared/types'
import { useClock } from '../lib/clock'
import { colorVar, PRIORITY_COLORS } from '../lib/colors'
import { formatDue } from '../lib/format'
import { buildTaskTree } from '../lib/selectors'
import { descendantsOf } from '../lib/taskTree'
import { useT } from '../lib/useT'
import { deadlineText, deadlineTone } from '../lib/deadline'
import { formatRelativeReminder, formatReminder } from '../lib/reminders'
import { useAppStore } from '../store/appStore'
import { TaskActivity } from './TaskActivity'
import { ConfirmDialog } from './ConfirmDialog'
import { Dialog } from './Dialog'
import { Menu } from './Menu'
import { MoveTaskDialog } from './MoveTaskDialog'
import { Popover } from './Popover'
import { DueDatePicker } from './DueDatePicker'
import { RecurrenceEditor } from './RecurrenceEditor'
import { TaskCheck } from './TaskCheck'
import { TaskComposer } from './TaskComposer'
import { taskTarget } from '../lib/taskKeys'
import { TaskRow } from './TaskRow'
import styles from './TaskDetailPanel.module.css'
import { RichText } from './RichText'
import { AttachmentIcon, AttachmentThumbnail, AttachmentViewer, formatFileSize } from './AttachmentViewer'
import { intlLocale } from '../lib/locale'

export function TaskDetailPanel(): React.JSX.Element | null {
  const selectedTaskId = useAppStore((state) => state.selectedTaskId)
  const tasks = useAppStore((state) => state.tasks)
  const projects = useAppStore((state) => state.projects)
  const openTask = useAppStore((state) => state.openTask)
  const sections = useAppStore((state) => state.sections)
  const labels = useAppStore((state) => state.labels)
  const updateTask = useAppStore((state) => state.updateTask)
  const deleteTask = useAppStore((state) => state.deleteTask)
  const closeTask = useAppStore((state) => state.closeTask)
  const panelFocus = useAppStore((state) => state.panelFocus)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const startOfWeek = useAppStore((state) => state.settings.startOfWeek)
  const now = useClock()
  const t = useT()
  const [dueOpen, setDueOpen] = useState(false)
  const dueButtonRef = useRef<HTMLButtonElement | null>(null)
  const closeDue = useCallback(() => setDueOpen(false), [])
  // The deadline (plan E42b): a day only, independent of the due date.
  const [deadlineOpen, setDeadlineOpen] = useState(false)
  const deadlineButtonRef = useRef<HTMLButtonElement | null>(null)
  const closeDeadline = useCallback(() => setDeadlineOpen(false), [])
  const [repeatOpen, setRepeatOpen] = useState(false)
  // The project and priority fields open a popover and a menu (plan E61).
  const projectButtonRef = useRef<HTMLButtonElement | null>(null)
  const [projectOpen, setProjectOpen] = useState(false)
  const priorityButtonRef = useRef<HTMLButtonElement | null>(null)
  const labelsButtonRef = useRef<HTMLButtonElement | null>(null)
  const remindersButtonRef = useRef<HTMLButtonElement | null>(null)
  // A shortcut that opens the panel on labels or reminders opens their popover.
  const [labelsOpen, setLabelsOpen] = useState(panelFocus === 'labels')
  const [remindersOpen, setRemindersOpen] = useState(panelFocus === 'reminders')
  const [priorityOpen, setPriorityOpen] = useState(false)
  const closeRepeat = useCallback(() => setRepeatOpen(false), [])
  const notify = useAppStore((state) => state.notify)
  const notifyUndoable = useAppStore((state) => state.notifyUndoable)
  const refreshHistoryStatus = useAppStore((state) => state.refreshHistoryStatus)

  const task = tasks.find((item) => item.id === selectedTaskId)
  const [content, setContent] = useState(task?.content ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [labelInput, setLabelInput] = useState('')
  const [addingFor, setAddingFor] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  // The comment box opens from the pill, or straight away from "c" (plan E63).
  const [composerOpen, setComposerOpen] = useState(panelFocus === 'comment')
  const [subtasksCollapsed, setSubtasksCollapsed] = useState(false)
  const [hideDone, setHideDone] = useState(false)
  // The attachment opened in the in-app viewer (plan E60).
  const [viewing, setViewing] = useState<Attachment | null>(null)
  const moreRef = useRef<HTMLButtonElement>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [commentText, setCommentText] = useState('')
  const [pendingFiles, setPendingFiles] = useState<PickedFile[]>([])
  const [pickingFiles, setPickingFiles] = useState(false)
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [sendingComment, setSendingComment] = useState(false)
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [reminderAt, setReminderAt] = useState('')
  // "Data e hora" or "Antes da tarefa" (plan E21a).
  const [reminderMode, setReminderMode] = useState<'at' | 'before'>('at')
  const [beforeMinutes, setBeforeMinutes] = useState(30)
  const [remindersLoading, setRemindersLoading] = useState(false)
  const [remindersVersion, setRemindersVersion] = useState(0)
  const remindersLoadedFor = useRef<string | null>(null)
  const labelInputRef = useRef<HTMLInputElement | null>(null)
  const commentInputRef = useRef<HTMLTextAreaElement | null>(null)
  // The first reminder control: the "Data e hora" tab (key Shift+!, E41a).
  const reminderFocusRef = useRef<HTMLButtonElement | null>(null)
  const titleRef = useRef<HTMLTextAreaElement | null>(null)
  const descriptionRef = useRef<HTMLTextAreaElement | null>(null)
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const mainRef = useRef<HTMLDivElement>(null)
  const sideRef = useRef<HTMLElement>(null)
  const subtasksRef = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    mainRef.current?.scrollTo(0, 0)
    sideRef.current?.scrollTo(0, 0)
    setScrolled(false)
    // A child action can reuse the already open dialog (E119).
    setComposerOpen(panelFocus === 'comment')
    setLabelsOpen(panelFocus === 'labels')
    setRemindersOpen(panelFocus === 'reminders')
  }, [task?.id, panelFocus])
  useLayoutEffect(() => {
    const reveal = (): void => {
      const active = document.activeElement
      if (active instanceof HTMLElement && mainRef.current?.contains(active)) {
        active.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }
    }
    window.addEventListener('resize', reveal)
    return () => window.removeEventListener('resize', reveal)
  }, [])
  useEffect(() => {
    if (panelFocus && typeof panelFocus === 'object' && subtasksRef.current) {
      taskTarget(panelFocus.subtask, subtasksRef.current)?.focus()
    }
  }, [panelFocus])
  // Last values sent: closing right after a blur does not save twice.
  const savedRef = useRef({ content: task?.content ?? '', description: task?.description ?? '' })
  // Esc in a field discards it: the blur that follows must not save.
  const discardRef = useRef(false)
  const [editingDescription, setEditingDescription] = useState(false)
  // Editing a comment in place (plan E19a).
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const [commentDraft, setCommentDraft] = useState('')
  // Attachments marked with the bin while editing (plan E68).
  const [removedInEdit, setRemovedInEdit] = useState<string[]>([])
  const commentEditRef = useRef<HTMLTextAreaElement>(null)
  // A comment with attachments asks before deleting (decision 12).
  const [confirmComment, setConfirmComment] = useState<Comment | null>(null)

  useEffect(() => {
    if (!task) return
    setContent(task.content)
    setDescription(task.description)
    savedRef.current = { content: task.content, description: task.description }
  }, [task?.id, task?.updatedAt])

  useEffect(() => {
    if (selectedTaskId && !task) closeTask()
  }, [selectedTaskId, task, closeTask])

  useEffect(() => {
    if (!task) return
    let cancelled = false
    setCommentsLoading(true)
    setCommentText('')
    setPendingFiles([])
    void window.rea.comments.list(task.id).then((result) => {
      if (cancelled) return
      setCommentsLoading(false)
      if (result.ok) setComments(result.data)
      else notify(result.error)
    })
    return () => {
      cancelled = true
    }
  }, [task?.id, notify])

  // Undo/redo can bring a comment back or take an edit away (plan E19f):
  // reload the list quietly when the history moves, keeping the composer.
  const historySeq = useAppStore((state) => state.history.undoSeq)
  const historyLoadedFor = useRef<number | null | undefined>(undefined)
  useEffect(() => {
    if (!task) return
    if (historyLoadedFor.current === undefined) {
      historyLoadedFor.current = historySeq
      return
    }
    if (historyLoadedFor.current === historySeq) return
    historyLoadedFor.current = historySeq
    void window.rea.comments.list(task.id).then((result) => {
      if (result.ok) setComments(result.data)
    })
    // Reminders too: deleting one is undoable (plan E24).
    setRemindersVersion((version) => version + 1)
  }, [historySeq, task?.id])

  // The composer starts from the task's due time, once per task: a reload
  // below must not wipe what the user is typing.
  useEffect(() => {
    if (task) setReminderAt(defaultReminderValue(task))
  }, [task?.id])

  // Reminders went off or moved in the main process (E21).
  useEffect(() => {
    if (!task) return
    const id = task.id
    return window.rea.onRemindersChanged((taskIds) => {
      if (taskIds.includes(id)) setRemindersVersion((version) => version + 1)
    })
  }, [task?.id])

  // Loaded per task, and again when the date moves them or one goes off.
  useEffect(() => {
    if (!task) return
    let cancelled = false
    if (remindersLoadedFor.current !== task.id) setRemindersLoading(true)
    void window.rea.reminders.list(task.id).then((result) => {
      if (cancelled) return
      remindersLoadedFor.current = task.id
      setRemindersLoading(false)
      if (result.ok) setReminders(result.data)
      else notify(result.error)
    })
    return () => {
      cancelled = true
    }
  }, [task?.id, task?.dueDate, task?.dueDatetime, remindersVersion, notify])

  if (!task) return null

  const project = task.projectId
    ? projects.find((item) => item.id === task.projectId)
    : undefined
  // ↑ ↓ as the original: the tasks in the order the view shows them.
  const visibleIds = Array.from(
    document.querySelectorAll<HTMLElement>('[data-region="view"] [data-task-id]')
  ).map((element) => element.dataset.taskId ?? '')
  const position = visibleIds.indexOf(task.id)
  const previousId = position > 0 ? visibleIds[position - 1] : null
  const nextId = position >= 0 && position < visibleIds.length - 1 ? visibleIds[position + 1] : null
  const nodeLabels = task.labelIds
    .map((id) => labels.find((label) => label.id === id))
    .filter((label): label is NonNullable<typeof label> => Boolean(label))
  // The whole subtree, not only the first level (E14c).
  const children = buildTaskTree(descendantsOf(tasks, task.id))
  const openChildren = children.filter((child) => !child.isCompleted)
  const doneChildren = children.filter((child) => child.isCompleted)
  // A subtask shows its parent on top, as the original (plan E60).
  const parentTask = task.parentId ? tasks.find((item) => item.id === task.parentId) : undefined
  const parentChildCount = parentTask ? tasks.filter((item) => item.parentId === parentTask.id).length : 0
  const section = task.sectionId ? sections.find((item) => item.id === task.sectionId) : undefined
  const projectValue = project ? (section ? `${project.name} / ${section.name}` : project.name) : t('sidebar.inbox')
  const dueDateValue = task.dueDate ?? ''
  const dueText = formatDue(task, now, timeFormat) ?? t('dueDatePicker.noDate')
  // An invalid stored rule is shown, not hidden (E8f).
  const repeatInvalid = Boolean(task.recurrence && rruleProblem(task.recurrence))
  const repeatSpec = task.recurrence && !repeatInvalid ? rruleToSpec(task.recurrence) : null
  const repeatText = !task.recurrence
    ? t('recurrenceEditor.none')
    : repeatInvalid
      ? t('recurrenceEditor.invalid')
      : repeatSpec
        ? [
            describeSpec(repeatSpec, t),
            task.recurrenceMode === 'completion' ? t('recurrenceEditor.fromCompletionShort') : null
          ]
            .filter(Boolean)
            .join(' · ')
        : t('recurrenceEditor.custom')

  const saveContent = async (): Promise<void> => {
    const next = content.trim()
    if (!next) {
      setContent(task.content)
      return
    }
    if (next !== savedRef.current.content) {
      savedRef.current.content = next
      await updateTask({ id: task.id, content: next })
    }
  }

  const saveDescription = async (): Promise<void> => {
    if (description !== savedRef.current.description) {
      savedRef.current.description = description
      await updateTask({ id: task.id, description })
    }
  }

  /** Closing by Esc, the X or a click outside keeps what was typed (E31b). */
  const closePanel = (): void => {
    void saveContent()
    void saveDescription()
    closeTask()
  }

  /** Esc in the title or description discards that edit and keeps the panel (E31a). */
  const onEscape = (): void => {
    const active = document.activeElement
    if (editingCommentId !== null && active === commentEditRef.current) {
      // Esc discards only the comment edit (plan E19a).
      setEditingCommentId(null)
      return
    }
    if (active === titleRef.current || active === descriptionRef.current) {
      discardRef.current = true
      setContent(savedRef.current.content)
      setDescription(savedRef.current.description)
      ;(active as HTMLElement).blur()
      return
    }
    closePanel()
  }

  const onFieldBlur = (save: () => Promise<void>): void => {
    if (discardRef.current) {
      discardRef.current = false
      return
    }
    void save()
  }

  const addLabel = async (): Promise<void> => {
    const name = labelInput.trim()
    if (!name) return
    setLabelInput('')
    await updateTask({
      id: task.id,
      labelIds: task.labelIds,
      labelNames: [name]
    })
  }

  const pickFiles = async (): Promise<void> => {
    if (pickingFiles) return
    setPickingFiles(true)
    const result = await window.rea.attachments.pickFiles()
    setPickingFiles(false)
    if (!result.ok) {
      notify(result.error)
      return
    }
    addPending(result.data)
  }

  const addPending = (files: PickedFile[]): void => {
    setPendingFiles((current) => {
      // Picking the same file twice gives a new token: dedupe by name + size.
      const byFile = new Map(current.map((file) => [`${file.name}|${file.size}`, file]))
      for (const file of files) byFile.set(`${file.name}|${file.size}`, file)
      return [...byFile.values()].slice(0, 5)
    })
  }

  /**
   * Files dropped on the composer, or pasted into it (plan E19b): files on
   * disk go by path (taken by the preload), pasted images by their bytes.
   */
  const stageDropped = async (files: File[]): Promise<void> => {
    if (files.length === 0) return
    const onDisk = await window.rea.attachments.stageFiles(files)
    const staged: PickedFile[] = onDisk.ok ? [...onDisk.data] : []
    if (!onDisk.ok) notify(onDisk.error)
    // An image copied from another app has no file on disk: send its bytes.
    if (staged.length === 0) {
      for (const file of files.filter((item) => item.type.startsWith('image/')).slice(0, 5)) {
        const image = await window.rea.attachments.stageImage(file)
        if (image.ok && image.data) staged.push(image.data)
        else if (!image.ok) notify(image.error)
      }
    }
    addPending(staged)
  }

  const submitComment = async (): Promise<void> => {
    const content = commentText.trim()
    if ((!content && pendingFiles.length === 0) || sendingComment) return
    setSendingComment(true)
    const result = await window.rea.comments.create({
      taskId: task.id,
      content,
      attachments: pendingFiles.length > 0 ? pendingFiles : undefined
    })
    setSendingComment(false)
    if (result.ok) {
      setComments((current) => [...current, result.data])
      setCommentText('')
      setPendingFiles([])
    } else {
      notify(result.error)
    }
  }


  const addReminder = async (): Promise<void> => {
    let input: CreateReminderInput
    if (reminderMode === 'before') {
      input = { taskId: task.id, relativeMinutes: beforeMinutes }
    } else {
      if (!reminderAt) return
      const date = new Date(reminderAt)
      if (Number.isNaN(date.getTime())) {
        notify(t('taskPanel.invalidReminderDate'))
        return
      }
      input = { taskId: task.id, remindAt: date.toISOString() }
    }
    const result = await window.rea.reminders.create(input)
    if (result.ok) {
      setReminders((current) =>
        [...current, result.data].sort((a, b) => a.remindAt.localeCompare(b.remindAt))
      )
      setReminderAt(defaultReminderValue(task))
    } else {
      notify(result.error)
    }
  }

  const removeReminder = async (id: string): Promise<void> => {
    const result = await window.rea.reminders.delete(id)
    if (result.ok) {
      setReminders((current) => current.filter((item) => item.id !== id))
      void notifyUndoable(t('reminders.deleted'))
    } else notify(result.error)
  }

  const removeComment = async (id: string): Promise<void> => {
    const result = await window.rea.comments.delete(id)
    if (result.ok) {
      setComments((current) => current.filter((comment) => comment.id !== id))
      // Undoable (plan E19f/E24c): the toast brings the comment back.
      void notifyUndoable(t('comments.deleted'))
    } else {
      notify(result.error)
    }
  }

  const saveCommentEdit = async (id: string): Promise<void> => {
    const result = await window.rea.comments.update({
      id,
      content: commentDraft,
      ...(removedInEdit.length ? { removeAttachmentIds: removedInEdit } : {})
    })
    if (result.ok) {
      setComments((current) => current.map((comment) => (comment.id === id ? result.data : comment)))
      setEditingCommentId(null)
      void refreshHistoryStatus()
    } else {
      notify(result.error)
    }
  }

  return (
    <>
      <Dialog
        open
        onClose={closePanel}
        onEscape={onEscape}
        label={t('taskPanel.title')}
        overlayClassName={styles.backdrop}
        className={styles.panel}
        initialFocusRef={
          panelFocus === 'title'
            ? titleRef
            : panelFocus === 'labels'
              ? labelInputRef
              : panelFocus === 'comment'
                ? commentInputRef
                : panelFocus === 'reminders'
                  ? reminderFocusRef
                  : closeButtonRef
        }
      >
        {/* As the original: the project, ↑ ↓ to the previous and next task,
            "···" and × (plan E54). */}
        <header className={styles.header}>
          {/* Scrolled past the title, the top shows the task, as the original (E64). */}
          {scrolled ? (
            <span className={styles.headerCompact}>
              <span className={clsx(styles.compactCircle, task.isCompleted && styles.checked)} aria-hidden />
              <span className={styles.compactText}>
                <span className={styles.compactTitle}>{task.content}</span>
                <span className={styles.compactWhere}>{t('taskPanel.inPlace', { place: projectValue })}</span>
              </span>
            </span>
          ) : null}
          <span className={styles.headerProject} hidden={scrolled}>
            {project ? (
              <>
                <Hash size={16} aria-hidden style={{ color: colorVar(project.color) }} />
                {project.name}
                {section ? (
                  <>
                    <span className={styles.headerSlash} aria-hidden>
                      /
                    </span>
                    <PanelTop size={16} aria-hidden />
                    {section.name}
                  </>
                ) : null}
              </>
            ) : (
              <>
                <Inbox size={16} aria-hidden />
                {t('sidebar.inbox')}
              </>
            )}
          </span>
          <button
            className={styles.headerIcon}
            onClick={() => previousId && openTask(previousId)}
            disabled={!previousId}
            aria-label={t('taskPanel.previous')}
            title={t('taskPanel.previous')}
          >
            <ChevronUp size={24} aria-hidden />
          </button>
          <button
            className={styles.headerIcon}
            onClick={() => nextId && openTask(nextId)}
            disabled={!nextId}
            aria-label={t('taskPanel.next')}
            title={t('taskPanel.next')}
          >
            <ChevronDown size={24} aria-hidden />
          </button>
          <button
            ref={moreRef}
            className={styles.headerIcon}
            onClick={() => setMoreOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            aria-label={t('taskPanel.more')}
            title={t('taskPanel.more')}
          >
            <MoreHorizontal size={24} aria-hidden />
          </button>
          <Menu
            open={moreOpen}
            onClose={() => setMoreOpen(false)}
            anchorRef={moreRef}
            label={t('taskPanel.more')}
            items={[
              {
                id: 'delete',
                label: t('taskPanel.deleteTask'),
                icon: <Trash2 size={16} />,
                danger: true,
                onSelect: () => setConfirmDelete(true)
              }
            ]}
          />
          <button
            ref={closeButtonRef}
            className={styles.closeButton}
            onClick={closePanel}
            aria-label={t('taskPanel.close')}
          >
            <X size={24} />
          </button>
        </header>

        <div className={styles.body}>
          <div
            ref={mainRef}
            className={styles.main}
            onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 72)}
          >
            {parentTask ? (
              <button type="button" className={styles.parentChip} onClick={() => openTask(parentTask.id)} title={t('taskPanel.openParent')}>
                <span className={styles.parentCircle} aria-hidden />
                <span className={styles.parentName}>{parentTask.content}</span>
                <span className={styles.parentCount}>
                  <CornerDownRight size={13} aria-hidden />
                  {parentChildCount}
                  <ChevronRight size={14} aria-hidden />
                </span>
              </button>
            ) : null}
            <div className={styles.titleRow}>
              <TaskCheck task={task} />
              <textarea
                ref={titleRef}
                className={styles.content}
                value={content}
                onChange={(event) => setContent(event.target.value)}
                onPaste={(event) => {
                  // Past the name's limit, the rest goes to the description (E47b).
                  const split = splitPastedTitle({
                    value: content,
                    start: event.currentTarget.selectionStart,
                    end: event.currentTarget.selectionEnd,
                    pasted: event.clipboardData.getData('text'),
                    limit: LIMITS.taskContent
                  })
                  if (!split.overflow) return
                  event.preventDefault()
                  setContent(split.title)
                  const next = `${description}${split.overflow}`
                  setDescription(next)
                  savedRef.current.description = next
                  void updateTask({ id: task.id, description: next })
                  notify(t('quickAdd.paste.overflow'), 'success')
                }}
                onBlur={() => onFieldBlur(saveContent)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    event.currentTarget.blur()
                  }
                }}
                rows={1}
                aria-label={t('taskPanel.content')}
              />
            </div>
            <LimitCounter length={content.length} limit={LIMITS.taskContent} />

            {/* The description shows its Markdown; a click (not on a link) edits it (plan E19d). */}
            {!editingDescription && description.trim() ? (
              <div className={styles.descriptionView}>
                <div
                  className={styles.description}
                  onClick={(event) => {
                    if ((event.target as HTMLElement).closest('a')) return
                    setEditingDescription(true)
                  }}
                >
                  <RichText text={description} mode="block" />
                </div>
                <button
                  type="button"
                  className={styles.commentDelete}
                  onClick={() => setEditingDescription(true)}
                  aria-label={t('panel.editDescription')}
                  title={t('panel.editDescription')}
                >
                  <Pencil size={12} />
                </button>
              </div>
            ) : (
              <>
                <textarea
                  ref={descriptionRef}
                  className={styles.description}
                  value={description}
                  autoFocus={editingDescription}
                  onChange={(event) => setDescription(event.target.value)}
                  onBlur={() => {
                    setEditingDescription(false)
                    onFieldBlur(saveDescription)
                  }}
                  placeholder={t('taskPanel.addDescription')}
                  rows={1}
                  aria-label={t('taskPanel.description')}
                />
                <LimitCounter length={description.length} limit={LIMITS.taskDescription} />
              </>
            )}

            {/* A single set of controls, in the right column or in the reading flow. */}
            <aside ref={sideRef} className={styles.side}>
              <div className={styles.fields}>
                {/* As the original (plan E61): the label, then the value as a
                    button (▾ on hover); an empty field is the label with "+". */}
                <div className={styles.field}>
                  <span className={styles.fieldLabel}>{t('taskPanel.project')}</span>
                  <button
                    ref={projectButtonRef}
                    type="button"
                    className={styles.valueButton}
                    aria-haspopup="dialog"
                    aria-expanded={projectOpen}
                    aria-label={t('taskPanel.projectTrigger', { value: projectValue })}
                    onClick={() => setProjectOpen((open) => !open)}
                  >
                    {project ? (
                      <Hash size={15} aria-hidden style={{ color: colorVar(project.color) }} />
                    ) : (
                      <Inbox size={15} aria-hidden />
                    )}
                    <span className={styles.valueText}>{projectValue}</span>
                    <ChevronDown size={15} aria-hidden className={styles.valueCaret} />
                  </button>
                  <MoveTaskDialog
                    open={projectOpen}
                    onClose={() => setProjectOpen(false)}
                    anchorRef={projectButtonRef}
                    current={{ projectId: task.projectId, sectionId: task.sectionId }}
                    onChoose={(target) =>
                      void updateTask({ id: task.id, projectId: target.projectId, sectionId: target.sectionId })
                    }
                  />
                </div>

                <div className={styles.field}>
                  {dueDateValue ? (
                    <>
                      <span className={styles.fieldLabel}>{t('taskPanel.due')}</span>
                      <button
                        ref={dueButtonRef}
                        type="button"
                        className={styles.valueButton}
                        data-invalid={repeatInvalid || undefined}
                        onClick={() => setDueOpen((open) => !open)}
                        aria-haspopup="dialog"
                        aria-expanded={dueOpen}
                        aria-label={t('dueDatePicker.trigger', { value: task.recurrence ? `${dueText}, ${repeatText}` : dueText })}
                        title={task.recurrence ? repeatText : undefined}
                      >
                        <Calendar size={15} aria-hidden />
                        <span className={styles.valueText}>{dueText}</span>
                        {task.recurrence ? <Repeat2 size={14} aria-hidden /> : null}
                        <ChevronDown size={15} aria-hidden className={styles.valueCaret} />
                      </button>
                      {repeatInvalid ? <span className={styles.valueWarning}>{repeatText}</span> : null}
                    </>
                  ) : (
                    <button
                      ref={dueButtonRef}
                      type="button"
                      className={styles.emptyField}
                      onClick={() => setDueOpen((open) => !open)}
                      aria-haspopup="dialog"
                      aria-expanded={dueOpen}
                      aria-label={t('dueDatePicker.trigger', { value: dueText })}
                    >
                      <Calendar size={18} className={styles.compactIcon} aria-hidden />
                      <span className={styles.fieldLabel}>{t('taskPanel.due')}</span>
                      <Plus size={16} aria-hidden />
                    </button>
                  )}
                  <DueDatePicker
                    open={dueOpen}
                    onClose={closeDue}
                    anchorRef={dueButtonRef}
                    due={task}
                    now={now}
                    startOfWeek={startOfWeek}
                    timeFormat={timeFormat}
                    duration={{ amount: task.durationAmount, unit: task.durationUnit }}
                    repeat={{
                      label: task.recurrence ? repeatText : t('recurrenceEditor.field'),
                      onOpen: () => {
                        closeDue()
                        setRepeatOpen(true)
                      }
                    }}
                    onApply={(change) => void updateTask({ id: task.id, ...change })}
                  />
                  <RecurrenceEditor
                    open={repeatOpen}
                    onClose={closeRepeat}
                    anchorRef={dueButtonRef}
                    rule={task.recurrence}
                    mode={task.recurrenceMode}
                    dueDate={task.dueDate}
                    now={now}
                    onApply={(change) => void updateTask({ id: task.id, ...change })}
                  />
                </div>

                <div className={styles.field}>
                  {task.deadline ? (
                    <>
                      <span className={styles.fieldLabel}>{t('deadline.field')}</span>
                      <button
                        ref={deadlineButtonRef}
                        type="button"
                        className={styles.valueButton}
                        data-tone={deadlineTone(task.deadline, now)}
                        onClick={() => setDeadlineOpen((open) => !open)}
                        aria-haspopup="dialog"
                        aria-expanded={deadlineOpen}
                        aria-label={t('deadline.trigger', { value: deadlineText(task.deadline, now, timeFormat) })}
                      >
                        <Target size={15} aria-hidden />
                        <span className={styles.valueText}>{deadlineText(task.deadline, now, timeFormat)}</span>
                        <ChevronDown size={15} aria-hidden className={styles.valueCaret} />
                      </button>
                    </>
                  ) : (
                    <button
                      ref={deadlineButtonRef}
                      type="button"
                      className={styles.emptyField}
                      onClick={() => setDeadlineOpen((open) => !open)}
                      aria-haspopup="dialog"
                      aria-expanded={deadlineOpen}
                      aria-label={t('deadline.trigger', { value: t('deadline.none') })}
                    >
                      <Target size={18} className={styles.compactIcon} aria-hidden />
                      <span className={styles.fieldLabel}>{t('deadline.field')}</span>
                      <Plus size={16} aria-hidden />
                    </button>
                  )}
                  <DueDatePicker
                    open={deadlineOpen}
                    onClose={closeDeadline}
                    anchorRef={deadlineButtonRef}
                    due={{ dueDate: task.deadline, dueDatetime: null, dueString: null }}
                    now={now}
                    startOfWeek={startOfWeek}
                    timeFormat={timeFormat}
                    dayOnly
                    onApply={(change) => void updateTask({ id: task.id, deadline: change.dueDate ?? null })}
                  />
                </div>

                <div className={styles.field}>
                  <span className={styles.fieldLabel}>{t('taskPanel.priority')}</span>
                  <button
                    ref={priorityButtonRef}
                    type="button"
                    className={styles.valueButton}
                    aria-haspopup="menu"
                    aria-expanded={priorityOpen}
                    aria-label={t('taskPanel.priorityTrigger', { value: t('taskPanel.priorityShort', { priority: task.priority }) })}
                    onClick={() => setPriorityOpen((open) => !open)}
                  >
                    <Flag
                      size={15}
                      aria-hidden
                      style={{ color: PRIORITY_COLORS[task.priority] }}
                      fill={task.priority < 4 ? 'currentColor' : 'none'}
                    />
                    <span className={styles.valueText}>{t('taskPanel.priorityShort', { priority: task.priority })}</span>
                    <ChevronDown size={15} aria-hidden className={styles.valueCaret} />
                  </button>
                  <Menu
                    open={priorityOpen}
                    onClose={() => setPriorityOpen(false)}
                    anchorRef={priorityButtonRef}
                    label={t('taskPanel.priority')}
                    items={([1, 2, 3, 4] as const).map((priority) => ({
                      id: `p${priority}`,
                      label: t('taskMenu.priorityItem', { priority }),
                      icon: (
                        <Flag
                          size={14}
                          style={{ color: PRIORITY_COLORS[priority] }}
                          fill={priority < 4 ? 'currentColor' : 'none'}
                        />
                      ),
                      checked: task.priority === priority,
                      onSelect: () => void updateTask({ id: task.id, priority })
                    }))}
                  />
                </div>

                <div className={styles.field}>
                  {/* As the original (plan E61): "+" opens a search with the
                      labels to tick; the task's labels show under it. */}
                  <button
                    ref={labelsButtonRef}
                    type="button"
                    className={styles.emptyField}
                    aria-haspopup="dialog"
                    aria-expanded={labelsOpen}
                    onClick={() => setLabelsOpen((open) => !open)}
                  >
                    <Tag size={18} className={styles.compactIcon} aria-hidden />
                    <span className={styles.fieldLabel}>{t('taskPanel.labels')}</span>
                    <Plus size={16} aria-hidden />
                  </button>
                  {nodeLabels.length > 0 ? (
                    <div className={styles.labels}>
                      {nodeLabels.map((label) => (
                        <span key={label.id} className={styles.labelChip}>
                          <span className={styles.labelDot} style={{ background: colorVar(label.color) }} />
                          {label.name}
                          <button
                            className={styles.labelRemove}
                            onClick={() =>
                              void updateTask({
                                id: task.id,
                                labelIds: task.labelIds.filter((id) => id !== label.id)
                              })
                            }
                            aria-label={t('taskPanel.removeLabel', { name: label.name })}
                          >
                            <X size={11} />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : null}
                  <Popover
                    open={labelsOpen}
                    onClose={() => {
                      setLabelsOpen(false)
                      setLabelInput('')
                    }}
                    anchorRef={labelsButtonRef}
                    label={t('taskPanel.labels')}
                    placement="bottom-end"
                    className={styles.pickerPopover}
                  >
                    <input
                      ref={labelInputRef}
                      className={styles.pickerSearch}
                      value={labelInput}
                      onChange={(event) => setLabelInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          const exact = labels.find((label) => label.name.toLowerCase() === labelInput.trim().toLowerCase())
                          if (exact) {
                            void updateTask({
                              id: task.id,
                              labelIds: task.labelIds.includes(exact.id)
                                ? task.labelIds.filter((id) => id !== exact.id)
                                : [...task.labelIds, exact.id]
                            })
                            setLabelInput('')
                          } else void addLabel()
                        }
                      }}
                      placeholder={t('taskPanel.labelSearch')}
                      aria-label={t('taskPanel.addLabel')}
                    />
                    <ul className={styles.pickerList}>
                      {labels
                        .filter((label) => label.name.toLowerCase().includes(labelInput.trim().toLowerCase()))
                        .map((label) => (
                          <li key={label.id}>
                            <label className={styles.pickerOption}>
                              <Tag size={14} aria-hidden style={{ color: colorVar(label.color) }} />
                              <span className={styles.pickerName}>{label.name}</span>
                              <input
                                type="checkbox"
                                checked={task.labelIds.includes(label.id)}
                                onChange={(event) =>
                                  void updateTask({
                                    id: task.id,
                                    labelIds: event.target.checked
                                      ? [...task.labelIds, label.id]
                                      : task.labelIds.filter((id) => id !== label.id)
                                  })
                                }
                              />
                            </label>
                          </li>
                        ))}
                    </ul>
                    {labelInput.trim() &&
                    !labels.some((label) => label.name.toLowerCase() === labelInput.trim().toLowerCase()) ? (
                      <button type="button" className={styles.pickerCreate} onClick={() => void addLabel()}>
                        <Plus size={14} aria-hidden />
                        {t('taskPanel.createLabel', { name: labelInput.trim() })}
                      </button>
                    ) : null}
                  </Popover>
                </div>

                <div className={styles.field}>
                  {/* As the original (plan E61): "+" opens the reminder form in a
                      popover; the task's reminders show under it. */}
                  <button
                    ref={remindersButtonRef}
                    type="button"
                    className={styles.emptyField}
                    aria-haspopup="dialog"
                    aria-expanded={remindersOpen}
                    onClick={() => setRemindersOpen((open) => !open)}
                  >
                    <Bell size={18} className={styles.compactIcon} aria-hidden />
                    <span className={styles.fieldLabel}>{t('reminders.label')}</span>
                    <Plus size={16} aria-hidden />
                  </button>
                  <Popover
                    open={remindersOpen}
                    onClose={() => setRemindersOpen(false)}
                    anchorRef={remindersButtonRef}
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
                        onClick={() => void addReminder()}
                        disabled={reminderMode === 'at' && !reminderAt}
                      >
                        {t('reminders.add')}
                      </button>
                    )}
                  </Popover>
                  <div className={styles.reminderColumn}>
                    {remindersLoading ? (
                      <span className={styles.reminderEmpty}>{t('reminders.loading')}</span>
                    ) : reminders.length === 0 ? null : (
                      reminders.map((reminder) => (
                        <span key={reminder.id} className={styles.reminderItem}>
                          <Bell size={12} />
                          {reminder.relativeMinutes !== null ? (
                            <span title={formatReminder(reminder.remindAt, timeFormat)}>
                              {formatRelativeReminder(reminder.relativeMinutes, t)}
                            </span>
                          ) : (
                            <span>{formatReminder(reminder.remindAt, timeFormat)}</span>
                          )}
                          {reminder.relativeMinutes !== null && !task.dueDatetime ? (
                            <span className={styles.firedBadge}>{t('reminders.suspended')}</span>
                          ) : reminder.firedAt ? (
                            <span className={styles.firedBadge}>{t('reminders.fired')}</span>
                          ) : null}
                          <button
                            className={styles.reminderRemove}
                            onClick={() => void removeReminder(reminder.id)}
                            aria-label={t('reminders.remove')}
                          >
                            <X size={11} />
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <span className={styles.created}>{t('taskPanel.createdAt', { date: formatCreatedAt(task.createdAt) })}</span>
            </aside>

            <section ref={subtasksRef} className={styles.subtasks}>
              {/* As the original (plan E60): the title only with subtasks, the
                  done/total ring, "Ocultar concluídos"; the open ones, then
                  "Adicionar subtarefa", then the done ones. */}
              {children.length > 0 ? (
                <div className={styles.subtasksTitle}>
                  <button
                    type="button"
                    className={styles.subtasksToggle}
                    aria-expanded={!subtasksCollapsed}
                    onClick={() => setSubtasksCollapsed((value) => !value)}
                  >
                    {subtasksCollapsed ? <ChevronRight size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
                    {t('taskPanel.subtasks')}
                  </button>
                  <ProgressRing done={doneChildren.length} total={children.length} />
                  <span className={styles.sectionCount}>
                    {doneChildren.length}/{children.length}
                  </span>
                  {doneChildren.length > 0 ? (
                    <button type="button" className={styles.hideDone} onClick={() => setHideDone((value) => !value)}>
                      {hideDone ? t('taskPanel.showDone') : t('taskPanel.hideDone')}
                    </button>
                  ) : null}
                </div>
              ) : null}
              {subtasksCollapsed
                ? null
                : openChildren.map((child) => (
                    <TaskRow key={child.id} node={child} now={now} timeFormat={timeFormat} showProject={false} />
                  ))}
              {addingFor === task.id ? (
                <TaskComposer
                  key={task.id}
                  autoFocus
                  defaults={{ projectId: task.projectId, sectionId: task.sectionId }}
                  parentId={task.id}
                  placeholder={t('taskPanel.addSubtaskPlaceholder')}
                  keepOpen={false}
                  onCancel={() => setAddingFor(null)}
                />
              ) : (
                <button className={styles.addSubtask} onClick={() => setAddingFor(task.id)}>
                  <Plus size={14} />
                  {t('taskPanel.addSubtask')}
                </button>
              )}
              {subtasksCollapsed || hideDone
                ? null
                : doneChildren.map((child) => (
                    <TaskRow key={child.id} node={child} now={now} timeFormat={timeFormat} showProject={false} />
                  ))}
            </section>

            {comments.length > 0 || commentsLoading || pendingFiles.length > 0 ? (
              <section className={styles.comments}>
                {/* As the original (plan E63): the title only with comments. */}
                {comments.length > 0 ? (
                  <div className={styles.sectionTitle}>
                    <MessageSquare size={14} />
                    <span>{t('taskPanel.comments')}</span>
                    <span className={styles.sectionCount}>{comments.length}</span>
                  </div>
                ) : null}

                {commentsLoading ? (
                  <p className={styles.comingSoon}>{t('taskPanel.loadingComments')}</p>
                ) : comments.length === 0 ? null : (
                  <div className={styles.commentList}>
                    {comments.map((comment) => (
                      <article key={comment.id} className={styles.comment}>
                        <span className={styles.commentAvatar} aria-hidden="true">
                          <User size={13} />
                        </span>
                        <div className={styles.commentBody}>
                          <div className={styles.commentMeta}>
                            <span className={styles.commentAuthor}>{t('taskPanel.you')}</span>
                            <span className={styles.commentTime}>{formatCommentTime(comment.postedAt, timeFormat)}</span>
                            {comment.edited ? <span className={styles.commentTime}>{t('comments.edited')}</span> : null}
                            {/* As the original (plan E63): "···" with Editar, Copiar texto, Excluir. */}
                            <CommentMenu
                              label={t('comments.more')}
                              onEdit={() => {
                                setEditingCommentId(comment.id)
                                setCommentDraft(comment.content)
                                setRemovedInEdit([])
                              }}
                              onCopy={() =>
                                void window.rea.desktop.copyText(comment.content).then((result) => {
                                  if (result.ok) notify(t('comments.textCopied'), 'success')
                                })
                              }
                              onDelete={() =>
                                comment.attachments.length > 0 ? setConfirmComment(comment) : void removeComment(comment.id)
                              }
                            />
                          </div>
                          {editingCommentId === comment.id ? (
                            // As the original: the comment becomes a box like the one to comment,
                            // with "Cancelar" and "Atualizar"; Ctrl+Enter saves, Esc gives up.
                            <div className={styles.commentBox}>
                              <textarea
                                ref={commentEditRef}
                                className={styles.commentInput}
                                value={commentDraft}
                                maxLength={LIMITS.comment}
                                autoFocus
                                aria-label={t('comments.editLabel')}
                                placeholder={t('taskPanel.commentPlaceholder')}
                                onChange={(event) => setCommentDraft(event.target.value)}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                                    event.preventDefault()
                                    void saveCommentEdit(comment.id)
                                  }
                                }}
                              />
                              {comment.attachments.length > 0 ? (
                                <div className={styles.editAttachments}>
                                  {/* As the original: each attachment with a bin (plan E68). */}
                                  {comment.attachments
                                    .filter((attachment) => !removedInEdit.includes(attachment.id))
                                    .map((attachment) => (
                                      <span key={attachment.id} className={styles.editAttachment}>
                                        <button
                                          type="button"
                                          className={styles.editAttachmentRemove}
                                          onClick={() => setRemovedInEdit((current) => [...current, attachment.id])}
                                          aria-label={t('taskPanel.removeFile', { name: attachment.fileName })}
                                          title={t('taskPanel.removeFile', { name: attachment.fileName })}
                                        >
                                          <Trash2 size={15} aria-hidden />
                                        </button>
                                        <AttachmentIcon mimeType={attachment.mimeType} />
                                        {attachment.fileName}
                                      </span>
                                    ))}
                                </div>
                              ) : null}
                              <div className={styles.commentFooter}>
                                <span className={styles.commentSpacer} />
                                <button type="button" className={styles.commentCancel} onClick={() => setEditingCommentId(null)}>
                                  {t('taskPanel.cancelComment')}
                                </button>
                                <button
                                  type="button"
                                  className={styles.commentSubmit}
                                  onClick={() => void saveCommentEdit(comment.id)}
                                  disabled={
                                    !commentDraft.trim() &&
                                    comment.attachments.every((attachment) => removedInEdit.includes(attachment.id))
                                  }
                                >
                                  {t('comments.update')}
                                </button>
                              </div>
                            </div>
                          ) : comment.content ? (
                            <RichText text={comment.content} mode="block" className={styles.commentText} />
                          ) : null}
                          {comment.attachments.length > 0 && editingCommentId !== comment.id ? (
                            <div className={styles.attachments}>
                              {comment.attachments.map((attachment) => {
                                // As the original: it opens inside the app (plan E60).
                                const chip = (
                                  <button
                                    key={attachment.id}
                                    className={styles.attachment}
                                    onClick={() => setViewing(attachment)}
                                    title={t('taskPanel.openAttachment')}
                                  >
                                    <AttachmentIcon mimeType={attachment.mimeType} />
                                    <span className={styles.attachmentName}>{attachment.fileName}</span>
                                    <span className={styles.attachmentSize}>
                                      {formatFileSize(attachment.size)}
                                    </span>
                                  </button>
                                )
                                return attachment.mimeType.startsWith('image/') ? (
                                  <AttachmentThumbnail
                                    key={attachment.id}
                                    attachment={attachment}
                                    onOpen={() => setViewing(attachment)}
                                    fallback={chip}
                                  />
                                ) : (
                                  chip
                                )
                              })}
                            </div>
                          ) : null}
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {pendingFiles.length > 0 ? (
                  <div className={styles.pendingFiles}>
                    {pendingFiles.map((file) => (
                      <span key={file.token} className={styles.pendingFile}>
                        <FileText size={12} />
                        <span className={styles.attachmentName}>{file.name}</span>
                        <span className={styles.attachmentSize}>{formatFileSize(file.size)}</span>
                        <button
                          className={styles.removeFile}
                          onClick={() =>
                            setPendingFiles((current) => current.filter((item) => item.token !== file.token))
                          }
                          aria-label={t('taskPanel.removeFile', { name: file.name })}
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}

              </section>
            ) : null}
            <TaskActivity taskId={task.id} />
          </div>
          {/* As the original (plan E63): pinned at the foot; closed, a
              "Comentar" pill with the clip; open, a box with "Cancelar" and
              "Comentar". */}
          <div
            className={styles.commentDock}
            onDragOver={(event) => {
              if (event.dataTransfer.types.includes('Files')) event.preventDefault()
            }}
            onDrop={(event) => {
              if (event.dataTransfer.files.length === 0) return
              event.preventDefault()
              setComposerOpen(true)
              void stageDropped([...event.dataTransfer.files])
            }}
            onPaste={(event) => {
              if (event.clipboardData.files.length === 0) return
              event.preventDefault()
              void stageDropped([...event.clipboardData.files])
            }}
          >
            {composerOpen ? (
              <div className={styles.commentBox}>
                <textarea
                  ref={commentInputRef}
                  className={styles.commentInput}
                  value={commentText}
                  autoFocus
                  onChange={(event) => setCommentText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      void submitComment()
                    }
                  }}
                  placeholder={t('taskPanel.commentPlaceholder')}
                  rows={2}
                  aria-label={t('taskPanel.addComment')}
                />
                <div className={styles.commentFooter}>
                  <button
                    className={styles.attachButton}
                    onClick={() => void pickFiles()}
                    disabled={pickingFiles}
                    aria-label={t('taskPanel.attachFile')}
                    title={t('taskPanel.attachFile')}
                  >
                    <Paperclip size={16} />
                  </button>
                  <span className={styles.commentSpacer} />
                  <button
                    type="button"
                    className={styles.commentCancel}
                    onClick={() => {
                      setCommentText('')
                      setPendingFiles([])
                      setComposerOpen(false)
                    }}
                  >
                    {t('taskPanel.cancelComment')}
                  </button>
                  <button
                    type="button"
                    className={styles.commentSubmit}
                    onClick={() => void submitComment()}
                    disabled={(!commentText.trim() && pendingFiles.length === 0) || sendingComment}
                  >
                    {t('taskPanel.submitComment')}
                  </button>
                </div>
              </div>
            ) : (
              <div className={styles.commentPill}>
                <span className={styles.commentAvatar} aria-hidden>
                  <User size={14} />
                </span>
                <button type="button" className={styles.commentPillButton} onClick={() => setComposerOpen(true)}>
                  {t('taskPanel.commentPlaceholder')}
                </button>
                <button
                  className={styles.attachButton}
                  onClick={() => {
                    setComposerOpen(true)
                    void pickFiles()
                  }}
                  disabled={pickingFiles}
                  aria-label={t('taskPanel.attachFile')}
                  title={t('taskPanel.attachFile')}
                >
                  <Paperclip size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      </Dialog>

      <AttachmentViewer attachment={viewing} onClose={() => setViewing(null)} />

      <ConfirmDialog
        open={confirmComment !== null}
        title={t('comments.confirmTitle')}
        description={t('comments.confirmDescription', { count: confirmComment?.attachments.length ?? 0 })}
        confirmLabel={t('comments.confirmDelete')}
        danger
        onCancel={() => setConfirmComment(null)}
        onConfirm={() => {
          if (confirmComment) void removeComment(confirmComment.id)
          setConfirmComment(null)
        }}
      />
      <ConfirmDialog
        open={confirmDelete}
        title={t('taskPanel.deleteTitle')}
        description={t('taskPanel.deleteDescription', { name: task.content })}
        confirmLabel={t('taskPanel.deleteConfirm')}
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

function formatCreatedAt(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(intlLocale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(date)
}

function formatCommentTime(value: string, timeFormat: '12' | '24'): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(intlLocale(), {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: timeFormat === '12'
  }).format(date)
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


/** The done/total ring by "Subtarefas", as the original's (plan E60). */
function ProgressRing({ done, total }: { done: number; total: number }): React.JSX.Element {
  const radius = 6
  const length = 2 * Math.PI * radius
  const part = total > 0 ? done / total : 0
  return (
    <svg width={16} height={16} viewBox="0 0 16 16" aria-hidden className={styles.ring}>
      <circle cx={8} cy={8} r={radius} fill="none" stroke="currentColor" strokeOpacity={0.25} strokeWidth={2} />
      <circle
        cx={8}
        cy={8}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeDasharray={`${length * part} ${length}`}
        transform="rotate(-90 8 8)"
      />
    </svg>
  )
}

/** A comment's "···", as the original's (plan E63). */
function CommentMenu({
  label,
  onEdit,
  onCopy,
  onDelete
}: {
  label: string
  onEdit: () => void
  onCopy: () => void
  onDelete: () => void
}): React.JSX.Element {
  const t = useT()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button
        ref={ref}
        type="button"
        className={styles.commentMore}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => setOpen((value) => !value)}
      >
        <MoreHorizontal size={16} aria-hidden />
      </button>
      <Menu
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={ref}
        label={label}
        items={[
          { id: 'edit', label: t('comments.edit'), icon: <Pencil size={14} />, onSelect: onEdit },
          { id: 'copy', label: t('comments.copyText'), icon: <Copy size={14} />, onSelect: onCopy },
          { id: 'separator', separator: true },
          { id: 'delete', label: t('taskPanel.deleteComment'), icon: <Trash2 size={14} />, danger: true, onSelect: onDelete }
        ]}
      />
    </>
  )
}
