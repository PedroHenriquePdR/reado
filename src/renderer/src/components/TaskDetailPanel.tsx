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
import type { ApiResult, NewReminder, PickedFile } from '@shared/api'
import { taskDisplayContent } from '@shared/postpone'
import { rruleProblem } from '@shared/recurrence'
import { describeSpec, rruleToSpec } from '@shared/recurrence-spec'
import { ReminderPicker } from './ReminderPicker'
import type { Attachment, Comment, Reminder, Task } from '@shared/types'
import { leaveDrafts, useInlineDraft } from '../lib/drafts'
import { useCommentDiscard } from './CommentDiscard'
import { useCommentFiles } from '../lib/useCommentFiles'
import { useComments } from '../lib/useComments'
import { useSubmission } from '../lib/useSubmission'
import { useDetailEditor } from '../lib/useDetailText'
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
import { TaskCheck } from './TaskCheck'
import { TaskComposer } from './TaskComposer'
import type { RecoverCreation } from './QuickAddDialog'
import { RecoverText } from './RecoverText'
import { TASK_FOCUS, taskIdAt, taskTarget } from '../lib/taskKeys'
import { TaskRow } from './TaskRow'
import styles from './TaskDetailPanel.module.css'
import { RichText } from './RichText'
import { appendOverflow, prepareTitlePaste, RichField } from './RichField'
import { AttachmentIcon, AttachmentThumbnail, AttachmentViewer, formatFileSize } from './AttachmentViewer'
import { intlLocale } from '../lib/locale'

interface CommentAttempt {
  text: string
  files: PickedFile[]
  response: Promise<ApiResult<Comment>> | null
}

// A window can visit another task before the IPC reply. Keep only pending
// requests and failures that have not yet returned to their own editor.
const commentAttempts = new Map<string, CommentAttempt>()

/** Read the view after React committed it. Changes from another window
 * can reorder or hide rows without causing the detail panel to render. */
function useVisibleNeighbors(id: string | undefined) {
  const [neighbors, setNeighbors] = useState<{ previousId?: string; nextId?: string }>({})
  useLayoutEffect(() => {
    const view = document.querySelector('[data-region="view"]')
    if (!view || !id) return
    const read = () => {
      const ids = [...new Set(Array.from(view.querySelectorAll<HTMLElement>(TASK_FOCUS), taskIdAt))]
      const index = ids.indexOf(id)
      const previousId = ids[index - 1]
      const nextId = index >= 0 ? ids[index + 1] : undefined
      setNeighbors(current => current.previousId === previousId && current.nextId === nextId
        ? current
        : { previousId, nextId })
    }
    read()
    const observer = new MutationObserver(read)
    observer.observe(view, {
      subtree: true, childList: true, attributeFilter: ['data-task-id', 'data-task-focus', 'data-row-focus']
    })
    return () => observer.disconnect()
  }, [id])
  return neighbors
}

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
  // The project and priority fields open a popover and a menu (plan E61).
  const projectButtonRef = useRef<HTMLButtonElement | null>(null)
  const [projectOpen, setProjectOpen] = useState(false)
  const priorityButtonRef = useRef<HTMLButtonElement | null>(null)
  const labelsButtonRef = useRef<HTMLButtonElement | null>(null)
  const remindersButtonRef = useRef<HTMLButtonElement | null>(null)
  // A shortcut that opens the panel on labels or reminders opens their popover.
  const [labelsOpen, setLabelsOpen] = useState(panelFocus === 'labels')
  const [remindersOpen, setRemindersOpen] = useState(false)
  const [priorityOpen, setPriorityOpen] = useState(false)
  const notify = useAppStore((state) => state.notify)
  const notifyUndoable = useAppStore((state) => state.notifyUndoable)
  const refreshHistoryStatus = useAppStore((state) => state.refreshHistoryStatus)

  const live = tasks.find((item) => item.id === selectedTaskId)
  const [labelInput, setLabelInput] = useState('')
  // Keep the subtask editor mounted behind the recovery dialog so Undo
  // can restore the parent's draft, chosen date and attachment tokens.
  const [addingFor, setAddingFor] = useState<Task | null>(null)
  const task = live ?? (addingFor?.id === selectedTaskId ? addingFor : undefined)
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
  const historySeq = useAppStore((state) => state.history.undoSeq)
  const { comments, loading: commentsLoading, change: changeComments } = useComments('task', live?.id, historySeq)
  const [commentText, setCommentText] = useState('')
  const [pendingFiles, setPendingFiles] = useState<PickedFile[]>([])
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [remindersLoading, setRemindersLoading] = useState(false)
  // The write can finish before the list following it. Block only the
  // additions already confirmed, including after reopening the picker.
  const [confirmedAlarms, setConfirmedAlarms] = useState<NewReminder[]>([])
  const [remindersVersion, setRemindersVersion] = useState(0)
  const remindersLoadedFor = useRef<string | null>(null)
  const labelInputRef = useRef<HTMLInputElement | null>(null)
  const commentInputRef = useRef<HTMLDivElement | null>(null)
  // The first reminder control: the "Data e hora" tab (key Shift+!, E41a).
  const reminderFocusRef = useRef<HTMLButtonElement | null>(null)
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const mainRef = useRef<HTMLDivElement>(null)
  const sideRef = useRef<HTMLElement>(null)
  const subtasksRef = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    mainRef.current?.scrollTo(0, 0)
    sideRef.current?.scrollTo(0, 0)
    setScrolled(false)
    // A child action can reuse the already open dialog (E119).
    setDueOpen(false)
    setDeadlineOpen(false)
    setComposerOpen(panelFocus === 'comment')
    setLabelsOpen(panelFocus === 'labels')
    setRemindersOpen(panelFocus === 'reminders')
  }, [selectedTaskId, panelFocus])
  useLayoutEffect(() => {
    setConfirmedAlarms([])
    setReminders([])
  }, [selectedTaskId])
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
    // C on a child can reuse an already open composer on the parent.
    if (panelFocus === 'comment') {
      const input = commentInputRef.current
      if (input?.closest('[inert]')) {
        // The discard dialog can still cover the new task until commit.
        const frame = requestAnimationFrame(() => input.focus())
        return () => cancelAnimationFrame(frame)
      }
      input?.focus()
    }
    if (panelFocus && typeof panelFocus === 'object' && subtasksRef.current) {
      taskTarget(panelFocus.subtask, subtasksRef.current)?.focus()
    }
  }, [panelFocus, task?.id])
  // RichField autofocus runs before Dialog records the return target.
  // Let the dialog focus the initial composer, then handle later openings.
  useEffect(() => {
    if (composerOpen) commentInputRef.current?.focus()
  }, [composerOpen])
  const editor = useDetailEditor(live)
  const { content, description, recovery } = editor
  // Editing a comment in place (plan E19a).
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const [commentDraft, setCommentDraft] = useState('')
  // Attachments marked with the bin while editing (plan E68).
  const [removedInEdit, setRemovedInEdit] = useState<string[]>([])
  const commentEditRef = useRef<HTMLDivElement>(null)
  const posting = useSubmission(selectedTaskId, commentInputRef)
  const editing = useSubmission(selectedTaskId, commentEditRef)
  const picking = useCommentFiles(selectedTaskId ?? undefined, commentInputRef, posting.locked, pendingFiles, setPendingFiles)
  const { protect, confirmation } = useCommentDiscard()
  const pill = useRef<HTMLButtonElement>(null)
  const activeComment = comments.find(item => item.id === editingCommentId)
  const editDraft = editingCommentId && (activeComment?.content !== commentDraft || removedInEdit.length)
    ? commentEditRef : null
  const unsent = !posting.busy && (commentText.trim() || pendingFiles.length) ? commentInputRef : null
  const switchingBlocked = editing.busy || picking.busy
  const detachedEdit = live && editingCommentId && !commentsLoading && !activeComment
  const recoverComment = !live && Boolean(editDraft || unsent || switchingBlocked || posting.busy)
  useInlineDraft(Boolean(switchingBlocked || editDraft || unsent || recoverComment || (!live && addingFor)), proceed => {
    if (switchingBlocked || !live || detachedEdit) return
    protect(() => {
      // A second draft begun while another guard is waiting for IPC
      // needs its own confirmation, even in the same field.
      if (editDraft) setEditingCommentId(null)
      if (unsent) {
        setCommentText('')
        setPendingFiles([])
      }
      proceed()
    }, editDraft, unsent)
  })

  const collapseComment = (): void => {
    picking.cancel()
    setCommentText('')
    setPendingFiles([])
    setComposerOpen(false)
    requestAnimationFrame(() => pill.current?.focus())
  }

  const watchPost = (id: string, attempt: CommentAttempt): void => {
    const response = attempt.response
    if (!response) {
      commentAttempts.delete(id)
      return
    }
    void posting.run(() => response, result => {
      if (!result.ok) {
        if (commentAttempts.get(id) === attempt) commentAttempts.delete(id)
        return
      }
      const comment = result.data
      changeComments(current => current.some(item => item.id === comment.id) ? current : [...current, comment])
      setCommentText('')
      setPendingFiles([])
    })
  }
  // A comment with attachments asks before deleting (decision 12).
  const [confirmComment, setConfirmComment] = useState<Comment | null>(null)

  useEffect(() => {
    if (selectedTaskId && !task && recovery === null && !recoverComment) closeTask()
  }, [selectedTaskId, task, closeTask, recovery, recoverComment])

  useLayoutEffect(() => {
    setEditingCommentId(null)
    setConfirmComment(null)
    setCommentDraft('')
    const attempt = task && commentAttempts.get(task.id)
    setCommentText(attempt?.text ?? '')
    setPendingFiles(attempt?.files ?? [])
    if (task && attempt) {
      setComposerOpen(true)
      watchPost(task.id, attempt)
    }
  }, [selectedTaskId])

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
      if (result.ok) {
        setReminders(result.data)
        // Never clear an acknowledgement newer than this read.
        if (confirmedAlarms.length) setConfirmedAlarms(current => current.filter(item => !confirmedAlarms.includes(item)))
      } else notify(result.error)
    })
    return () => {
      cancelled = true
    }
  }, [task?.id, task?.dueDate, task?.dueDatetime, remindersVersion, historySeq, notify])

  const recover = (creation?: Parameters<RecoverCreation>[0]): React.JSX.Element => (
    <RecoverText
      drafts={[
        { label: t('taskEdit.recover'), value: recovery },
        { label: t('taskPanel.addSubtask'), value: creation?.text || null },
        { label: t('comments.editLabel'), value: editDraft ? commentDraft : null },
        { label: t('taskPanel.addComment'), value: commentText || null }
      ]}
      files={[...pendingFiles, ...(creation?.files ?? [])]}
      busy={editor.saving || switchingBlocked || posting.busy || Boolean(creation?.busy)}
      discard={() => {
        editor.discard()
        setAddingFor(null)
        setEditingCommentId(null)
        setCommentText('')
        setPendingFiles([])
      }}
    />
  )
  const { previousId, nextId } = useVisibleNeighbors(task?.id)
  if (!task) return recovery === null && !recoverComment ? null : recover()

  const project = task.projectId
    ? projects.find((item) => item.id === task.projectId)
    : undefined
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

  // The panel draft guard waits for pending saves before closing or navigating.
  const closePanel = (): void => {
    if (!posting.locked() && !editing.locked() && !picking.locked()) closeTask()
  }

  /** Esc in the title or description discards that edit and keeps the panel (E31a). */
  const onEscape = (): void => {
    const active = document.activeElement
    if (editing.locked()) return
    if (editingCommentId !== null && active === commentEditRef.current) {
      // Esc discards only the comment edit (plan E19a).
      setEditingCommentId(null)
      return
    }
    if (editor.escape()) return
    if (composerOpen && active === commentInputRef.current) {
      if (!posting.locked() && !picking.locked()) protect(collapseComment, unsent)
      return
    }
    closePanel()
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

  const canPost = !posting.busy && !picking.busy && Boolean(commentText.trim() || pendingFiles.length)
  const submitComment = (): void => {
    if (!canPost || posting.locked() || picking.locked()) return
    const id = task.id
    const attempt: CommentAttempt = { text: commentText, files: pendingFiles, response: null }
    commentAttempts.set(id, attempt)
    attempt.response = window.rea.comments.create({
      taskId: id, content: commentText.trim(),
      attachments: pendingFiles.length > 0 ? pendingFiles : undefined
    }).catch((): ApiResult<Comment> => ({ ok: false, error: t('errors.generic') })).then(result => {
      if (result.ok) commentAttempts.delete(id)
      else {
        attempt.response = null
        notify(result.error)
      }
      return result
    })
    watchPost(id, attempt)
  }

  const addReminder = async (input: NewReminder, base: Pick<Task, 'dueDate' | 'dueDatetime'>): Promise<boolean> => {
    const confirmed = () => {
      if (useAppStore.getState().selectedTaskId !== task.id) return
      setConfirmedAlarms(current => [...current, input])
      setRemindersVersion(version => version + 1)
    }
    if ('relativeMinutes' in input) {
      const result = await updateTask({
        id: task.id, expected: { dueDate: base.dueDate, dueDatetime: base.dueDatetime },
        reminderEdits: { add: [input], remove: [] }
      })
      if (result) confirmed()
      return Boolean(result)
    }
    const result = await window.rea.reminders.create({ taskId: task.id, ...input })
    if (!result.ok) {
      notify(result.error)
      return false
    }
    // A pending reply can arrive after switching tasks or after an alarm fired.
    confirmed()
    return true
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
      changeComments((current) => current.filter((comment) => comment.id !== id))
      // Undoable (plan E19f/E24c): the toast brings the comment back.
      void notifyUndoable(t('comments.deleted'))
    } else {
      notify(result.error)
    }
  }

  const requestRemoval = (comment: Comment): void => {
    protect(() => {
      if (editingCommentId === comment.id) setEditingCommentId(null)
      void removeComment(comment.id)
    }, editingCommentId === comment.id ? editDraft : null)
  }

  const canUpdate = (comment: Comment): boolean => !editing.busy && Boolean(
    commentDraft.trim() || comment.attachments.some(item => !removedInEdit.includes(item.id))
  )

  const saveCommentEdit = (comment: Comment): void => {
    if (editingCommentId !== comment.id || !canUpdate(comment)) return
    void editing.invoke(() => window.rea.comments.update({
      id: comment.id,
      content: commentDraft,
      ...(removedInEdit.length ? { removeAttachmentIds: removedInEdit } : {})
    }), updated => {
      changeComments(current => current.map(item => item.id === comment.id ? updated : item))
      setEditingCommentId(null)
      void refreshHistoryStatus()
    })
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
            ? editor.title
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
                <RichText className={styles.compactTitle} text={taskDisplayContent(task.content)} mode="inline" />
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
            disabled={!previousId || switchingBlocked}
            aria-label={t('taskPanel.previous')}
            title={t('taskPanel.previous')}
          >
            <ChevronUp size={24} aria-hidden />
          </button>
          <button
            className={styles.headerIcon}
            onClick={() => nextId && openTask(nextId)}
            disabled={!nextId || switchingBlocked}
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
            disabled={posting.busy || switchingBlocked}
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
                <RichText className={styles.parentName} text={taskDisplayContent(parentTask.content)} mode="inline" />
                <span className={styles.parentCount}>
                  <CornerDownRight size={13} aria-hidden />
                  {parentChildCount}
                  <ChevronRight size={14} aria-hidden />
                </span>
              </button>
            ) : null}
            <div className={styles.titleRow}>
              <TaskCheck task={task} />
              <RichField
                key={task.id}
                ref={editor.title}
                maxLength={LIMITS.taskContent}
                className={styles.content}
                value={content}
                onFocus={editor.begin}
                onChange={content => editor.change({ content })}
                onPaste={event => {
                  const paste = prepareTitlePaste(event.currentTarget, event.clipboardData.getData('text'))
                  if (!paste) return
                  const split = splitPastedTitle({
                    value: '', start: 0, end: 0,
                    pasted: paste.text,
                    limit: LIMITS.taskContent,
                    markdown: true
                  })
                  if (!split.overflow) return
                  event.preventDefault()
                  const next = description + split.overflow
                  if (!split.title.trim() || next.length > LIMITS.taskDescription) {
                    notify(t('format.limit', { count: !split.title.trim() ? LIMITS.taskContent : LIMITS.taskDescription }))
                    return
                  }
                  paste.insert(false, split.title)
                  if (editor.note.current) appendOverflow(editor.note.current, next)
                  else editor.change({ description: next })
                  notify(t('quickAdd.paste.overflow'), 'success')
                }}
                onBlur={editor.leave}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    if (editor.editing) editor.submit()
                    else editor.begin()
                  }
                }}
                aria-label={t('taskPanel.content')}
              />
            </div>
            <LimitCounter length={content.length} limit={LIMITS.taskContent} />

            {!editor.editing && description.trim() ? (
              <div className={styles.descriptionView}>
                <div
                  className={styles.description}
                  onClick={(event) => {
                    if ((event.target as HTMLElement).closest('a')) return
                    editor.edit('description')
                  }}
                >
                  <RichText text={description} mode="block" />
                </div>
                <button
                  type="button"
                  className={styles.commentDelete}
                  onClick={() => editor.edit('description')}
                  aria-label={t('panel.editDescription')}
                  title={t('panel.editDescription')}
                >
                  <Pencil size={12} />
                </button>
              </div>
            ) : (
              <>
                <RichField
                  key={task.id}
                  blocks
                  ref={editor.note}
                  maxLength={LIMITS.taskDescription}
                  className={clsx(styles.description, editor.editing && styles.editingNote)}
                  value={description}
                  onFocus={editor.begin}
                  onChange={description => editor.change({ description })}
                  onBlur={editor.leave}
                  placeholder={t('taskPanel.addDescription')}
                  aria-label={t('taskPanel.description')}
                />
                <LimitCounter length={description.length} limit={LIMITS.taskDescription} />
              </>
            )}
            {editor.editing ? (
              <div ref={editor.actions} className={styles.textActions} onBlur={event => editor.leave(event.relatedTarget)}>
                <button type="button" className={styles.commentCancel} disabled={editor.saving} onClick={editor.cancel}>
                  {t('common.cancel')}
                </button>
                {/* Disabling the focused button during IPC fires blur with
                    no target. Keep focus and block repeated submissions. */}
                <button
                  type="button"
                  className={styles.commentSubmit}
                  disabled={!content.trim()}
                  aria-disabled={editor.saving || undefined}
                  onClick={editor.saving ? undefined : editor.submit}
                >
                  {t('common.save')}
                </button>
              </div>
            ) : null}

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
                    repeatLabel={task.recurrence ? repeatText : t('recurrenceEditor.field')}
                    onApply={(change, expected) => updateTask({ id: task.id, expected, ...change }).then(Boolean)}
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
                    due={{ id: task.id, isCompleted: task.isCompleted, dueDate: task.deadline, dueDatetime: null, dueString: null }}
                    now={now}
                    startOfWeek={startOfWeek}
                    timeFormat={timeFormat}
                    dayOnly
                    onApply={(change, expected) =>
                      updateTask({ id: task.id, expected, deadline: change.dueDate ?? null }).then(Boolean)}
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
                  <ReminderPicker
                    key={task.id}
                    task={task}
                    open={remindersOpen}
                    existing={[...reminders, ...confirmedAlarms]}
                    onClose={() => setRemindersOpen(false)}
                    anchorRef={remindersButtonRef}
                    reminderFocusRef={reminderFocusRef}
                    onAdd={addReminder}
                  />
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
              {addingFor?.id === task.id ? (
                <TaskComposer
                  recover={live ? undefined : recover}
                  key={task.id}
                  autoFocus
                  defaults={{ projectId: task.projectId, sectionId: task.sectionId }}
                  parentId={task.id}
                  placeholder={t('taskPanel.addSubtaskPlaceholder')}
                  keepOpen={false}
                  onCancel={() => setAddingFor(null)}
                />
              ) : (
                <button className={styles.addSubtask} onClick={() => setAddingFor(task)}>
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
                          <div className={styles.commentMeta} inert={editing.busy}>
                            <span className={styles.commentAuthor}>{t('taskPanel.you')}</span>
                            <span className={styles.commentTime}>{formatCommentTime(comment.postedAt, timeFormat)}</span>
                            {comment.edited ? <span className={styles.commentTime}>{t('comments.edited')}</span> : null}
                            {/* As the original (plan E63): "···" with Editar, Copiar texto, Excluir. */}
                            <CommentMenu
                              label={t('comments.more')}
                              onEdit={() => {
                                if (editingCommentId === comment.id) commentEditRef.current?.focus()
                                else protect(() => {
                                  setEditingCommentId(comment.id)
                                  setCommentDraft(comment.content)
                                  setRemovedInEdit([])
                                }, editDraft)
                              }}
                              onCopy={() =>
                                void window.rea.desktop.copyText(comment.content).then((result) => {
                                  if (result.ok) notify(t('comments.textCopied'), 'success')
                                })
                              }
                              onDelete={() => {
                                if (comment.attachments.length > 0) setConfirmComment(comment)
                                else requestRemoval(comment)
                              }}
                            />
                          </div>
                          {editingCommentId === comment.id ? (
                            // As the original: the comment becomes a box like the one to comment,
                            // with "Cancelar" and "Atualizar"; Ctrl+Enter saves, Esc gives up.
                            <div className={styles.commentBox} aria-busy={editing.busy} inert={editing.busy}>
                              <RichField
                                blocks
                                ref={commentEditRef}
                                className={styles.commentInput}
                                value={commentDraft}
                                maxLength={LIMITS.comment}
                                autoFocus
                                aria-label={t('comments.editLabel')}
                                placeholder={t('taskPanel.commentPlaceholder')}
                                onChange={setCommentDraft}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                                    event.preventDefault()
                                    saveCommentEdit(comment)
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
                                  onClick={() => saveCommentEdit(comment)}
                                  disabled={!canUpdate(comment)}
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
                  <div className={styles.pendingFiles} inert={posting.busy}>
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
            aria-busy={posting.busy}
            inert={posting.busy}
            onDragOver={(event) => {
              if (event.dataTransfer.types.includes('Files')) event.preventDefault()
            }}
            onDrop={(event) => {
              if (event.dataTransfer.files.length === 0) return
              event.preventDefault()
              setComposerOpen(true)
              picking.stage([...event.dataTransfer.files])
            }}
            onPaste={(event) => {
              if (event.clipboardData.files.length === 0) return
              event.preventDefault()
              picking.stage([...event.clipboardData.files])
            }}
          >
            {composerOpen ? (
              <div className={styles.commentBox}>
                <RichField
                  key={task.id}
                  blocks
                  maxLength={LIMITS.comment}
                  ref={commentInputRef}
                  className={styles.commentInput}
                  value={commentText}
                  onChange={setCommentText}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      void submitComment()
                    }
                  }}
                  placeholder={t('taskPanel.commentPlaceholder')}
                  aria-label={t('taskPanel.addComment')}
                />
                <div className={styles.commentFooter}>
                  <button
                    className={styles.attachButton}
                    onClick={() => picking.stage()}
                    disabled={picking.busy}
                    aria-label={t('taskPanel.attachFile')}
                    title={t('taskPanel.attachFile')}
                  >
                    <Paperclip size={16} />
                  </button>
                  <span className={styles.commentSpacer} />
                  <button
                    type="button"
                    className={styles.commentCancel}
                    onClick={collapseComment}
                  >
                    {t('taskPanel.cancelComment')}
                  </button>
                  <button
                    type="button"
                    className={styles.commentSubmit}
                    onClick={() => {
                      commentInputRef.current?.focus()
                      submitComment()
                    }}
                    disabled={!canPost}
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
                <button ref={pill} type="button" className={styles.commentPillButton} onClick={() => setComposerOpen(true)}>
                  {t('taskPanel.commentPlaceholder')}
                </button>
                <button
                  className={styles.attachButton}
                  onClick={() => {
                    setComposerOpen(true)
                    picking.stage()
                  }}
                  disabled={picking.busy}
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

      {confirmation}
      {detachedEdit ? (
        <RecoverText
          comment
          drafts={[{ label: t('comments.editLabel'), value: commentDraft }]}
          files={[]}
          busy={editing.busy}
          discard={() => setEditingCommentId(null)}
        />
      ) : null}
      <AttachmentViewer attachment={viewing} onClose={() => setViewing(null)} />

      <ConfirmDialog
        open={confirmComment !== null}
        title={t('comments.confirmTitle')}
        description={t('comments.confirmDescription', { count: confirmComment?.attachments.length ?? 0 })}
        confirmLabel={t('comments.confirmDelete')}
        danger
        onCancel={() => setConfirmComment(null)}
        onConfirm={() => {
          if (confirmComment) requestRemoval(confirmComment)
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
        onConfirm={() => {
          setConfirmDelete(false)
          if (!posting.locked()) leaveDrafts(() => void deleteTask(task.id), 'panel')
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
