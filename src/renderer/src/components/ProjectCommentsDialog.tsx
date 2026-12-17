import { useEffect, useRef, useState } from 'react'
import { Hash, Inbox, MessageSquare, MoreHorizontal, Paperclip, Pencil, Trash2, User, X } from 'lucide-react'
import type { PickedFile } from '@shared/api'
import type { ActivityEvent, Attachment, Comment } from '@shared/types'
import { LIMITS } from '@shared/limits'
import { RichField } from './RichField'
import { EventIcon, EventSentence, useEventLabel } from './ActivityView'
import { colorVar } from '../lib/colors'
import { useComments } from '../lib/useComments'
import { useSubmission } from '../lib/useSubmission'
import { useInlineDraft } from '../lib/drafts'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { AttachmentIcon, AttachmentThumbnail, AttachmentViewer } from './AttachmentViewer'
import { Dialog } from './Dialog'
import { RecoverText } from './RecoverText'
import { useCommentDiscard } from './CommentDiscard'
import { Menu } from './Menu'
import { RichText } from './RichText'
import styles from './ProjectCommentsDialog.module.css'

/**
 * A project's comments, as the original's modal (plan E71): the project on
 * top, "Comentários | Atividade", the comments, and the box to comment at the
 * foot. `projectId` null = the Inbox's.
 */
export function ProjectCommentsDialog({
  projectId,
  onClose
}: {
  projectId: string | null
  onClose: () => void
}): React.JSX.Element {
  const t = useT()
  const eventLabel = useEventLabel()
  const notify = useAppStore((state) => state.notify)
  const project = useAppStore((state) => (projectId ? state.projects.find((item) => item.id === projectId) : undefined))
  const initialName = useRef(project?.name)
  const unavailable = projectId !== null && !project
  const [text, setText] = useState('')
  const [pending, setPending] = useState<PickedFile[]>([])
  const [viewing, setViewing] = useState<Attachment | null>(null)
  // "Atividade" inside the modal, as the original (plan E72).
  const [tab, setTab] = useState<'comments' | 'activity'>('comments')
  const [events, setEvents] = useState<ActivityEvent[] | null>(null)
  const [revision, setRevision] = useState(0)
  const { comments, loading, change: changeComments } = useComments('project', projectId, revision)
  useEffect(() => window.rea.onTasksChanged(() => {
    setEvents(null)
    setRevision((value) => value + 1)
  }), [])
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null)
  useEffect(() => {
    if (tab !== 'activity' || events) return
    let cancelled = false
    void window.rea.activity.list({ projectId: projectId ?? 'inbox', limit: 50 }).then((result) => {
      if (cancelled) return
      if (result.ok) setEvents(result.data.items)
      else notify(result.error)
    })
    return () => { cancelled = true }
  }, [tab, events, projectId, notify, revision])

  const inputRef = useRef<HTMLDivElement>(null)
  const editRef = useRef<HTMLDivElement>(null)
  const posting = useSubmission(projectId, inputRef)
  const updating = useSubmission(projectId, editRef)
  const picking = useSubmission(projectId, inputRef)

  const canUpdate = (comment: Comment): boolean => !unavailable && !updating.busy &&
    editing?.id === comment.id && Boolean(editing.text.trim() || comment.attachments.length)
  const saveEdit = (comment: Comment): void => {
    if (!editing || !canUpdate(comment)) return
    void updating.invoke(() => window.rea.comments.update({ id: editing.id, content: editing.text }), updated => {
      changeComments(current => current.map(item => item.id === updated.id ? updated : item))
      setEditing(null)
    })
  }

  const canPost = !unavailable && !posting.busy && !picking.busy && Boolean(text.trim() || pending.length)
  const submit = (): void => {
    if (!canPost || picking.locked()) return
    void posting.invoke(() => window.rea.comments.create({ projectId, content: text, attachments: pending }), comment => {
      changeComments(current => current.some(item => item.id === comment.id) ? current : [...current, comment])
      setText('')
      setPending([])
    })
  }

  const remove = async (id: string): Promise<void> => {
    if (unavailable) return
    const result = await window.rea.comments.delete(id)
    if (result.ok) {
      changeComments((current) => current.filter((comment) => comment.id !== id))
      notify(t('comments.deleted'), 'success')
    } else notify(result.error)
  }

  const pickFiles = (): void => {
    if (unavailable || posting.locked()) return
    void picking.invoke(() => window.rea.attachments.pickFiles(), files => {
      setPending(current => [...current, ...files])
    })
  }

  const { protect, confirmation } = useCommentDiscard()
  const detached = editing && !loading && (unavailable || !comments.some(item => item.id === editing.id))
  const unsent = text.trim() || pending.length ? inputRef : null
  const editDraft = editing && comments.find(item => item.id === editing.id)?.content !== editing.text ? editRef : null
  const pendingAction = (): boolean => updating.locked() || posting.locked() || picking.locked()
  const leave = (proceed: () => void): void => {
    if (pendingAction() || detached) return
    if (editDraft) setTab('comments')
    protect(() => {
      onClose()
      proceed()
    }, editDraft, unsent)
  }
  useInlineDraft(Boolean(editDraft || unsent || updating.busy || posting.busy || picking.busy), leave)
  const close = (): void => leave(() => {})
  const onEscape = (): void => {
    if (pendingAction()) return
    if (editing && editRef.current === document.activeElement) setEditing(null)
    else close()
  }

  const name = project?.name ?? initialName.current ?? (unavailable ? t('errors.project.notFound') : t('sidebar.inbox'))
  return (
    <Dialog open onClose={close} onEscape={onEscape} label={t('projectComments.title', { name })} className={styles.dialog} overlayClassName={styles.backdrop} initialFocusRef={inputRef}>
      <header className={styles.header}>
        {project ? <Hash size={18} aria-hidden style={{ color: colorVar(project.color) }} /> : <Inbox size={18} aria-hidden />}
        <h2 className={styles.name}>{name}</h2>
        <button type="button" className={styles.iconButton} onClick={close} disabled={updating.busy || posting.busy || picking.busy} aria-label={t('projectComments.close')}>
          <X size={18} aria-hidden />
        </button>
      </header>
      <div className={styles.tabs} role="tablist" aria-label={t('projectComments.tabs')}>
        <button type="button" role="tab" aria-selected={tab === 'comments'} className={styles.tab} onClick={() => setTab('comments')}>
          {t('projectComments.comments')}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'activity'} className={styles.tab} onClick={() => setTab('activity')}>
          {t('projectComments.activity')}
        </button>
      </div>
      <div className={styles.body}>
        {tab === 'activity' ? (
          events === null ? null : events.length === 0 ? (
            <div className={styles.empty}>
              <p>{t('activity.empty')}</p>
            </div>
          ) : (
            <ul className={styles.list}>
              {events.map((event) => (
                <li key={event.id} className={styles.event}>
                  <EventIcon type={event.eventType} />
                  <EventSentence item={event} label={eventLabel(event)} />
                  <time className={styles.time} dateTime={event.eventDate}>
                    {new Date(event.eventDate).toLocaleString(t.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </time>
                </li>
              ))}
            </ul>
          )
        ) : unavailable ? (
          <div className={styles.empty} role="alert">{t('projectComments.unavailable')}</div>
        ) : loading ? null : comments.length === 0 ? (
          <div className={styles.empty}>
            <MessageSquare size={44} aria-hidden />
            <p>{t('projectComments.empty')}</p>
          </div>
        ) : (
          <ul className={styles.list}>
            {comments.map((comment) => (
              <li key={comment.id} className={styles.comment}>
                <span className={styles.avatar} aria-hidden>
                  <User size={13} />
                </span>
                <div className={styles.commentBody}>
                  <div className={styles.meta} inert={updating.busy}>
                    <span className={styles.author}>{t('taskPanel.you')}</span>
                    <span className={styles.time}>{new Date(comment.postedAt).toLocaleString(t.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                    <CommentActions
                      label={t('comments.more')}
                      onEdit={() => {
                        if (editing?.id === comment.id) editRef.current?.focus()
                        else protect(() => setEditing({ id: comment.id, text: comment.content }), editDraft)
                      }}
                      onCopy={() =>
                        void window.rea.desktop.copyText(comment.content).then((result) => {
                          if (result.ok) notify(t('comments.textCopied'), 'success')
                        })
                      }
                      onDelete={() => protect(() => {
                        if (editing?.id === comment.id) setEditing(null)
                        void remove(comment.id)
                      }, editing?.id === comment.id ? editDraft : null)}
                    />
                  </div>
                  {editing?.id === comment.id ? (
                    // As the comment edit in the task panel (E63): "Cancelar" and "Atualizar".
                    <div className={styles.editBox} aria-busy={updating.busy} inert={updating.busy}>
                      <RichField
                        blocks
                        ref={editRef}
                        maxLength={LIMITS.comment}
                        className={styles.input}
                        value={editing.text}
                        autoFocus
                        aria-label={t('comments.editLabel')}
                        onChange={text => setEditing({ id: comment.id, text })}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                            event.preventDefault()
                            saveEdit(comment)
                          }
                        }}
                      />
                      <div className={styles.footer}>
                        <span className={styles.spacer} />
                        <button type="button" className={styles.cancel} onClick={() => setEditing(null)}>
                          {t('taskPanel.cancelComment')}
                        </button>
                        <button
                          type="button"
                          className={styles.submit}
                          onClick={() => saveEdit(comment)}
                          disabled={!canUpdate(comment)}
                        >
                          {t('comments.update')}
                        </button>
                      </div>
                    </div>
                  ) : comment.content ? (
                    <RichText text={comment.content} mode="block" className={styles.text} />
                  ) : null}
                  {comment.attachments.map((attachment) => {
                    const chip = (
                      <button key={attachment.id} type="button" className={styles.attachment} onClick={() => setViewing(attachment)}>
                        <AttachmentIcon mimeType={attachment.mimeType} />
                        {attachment.fileName}
                      </button>
                    )
                    return attachment.mimeType.startsWith('image/') ? (
                      <AttachmentThumbnail key={attachment.id} attachment={attachment} onOpen={() => setViewing(attachment)} fallback={chip} />
                    ) : (
                      chip
                    )
                  })}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className={styles.box} aria-busy={posting.busy} inert={posting.busy}>
        <RichField
          blocks
          maxLength={LIMITS.comment}
          ref={inputRef}
          className={styles.input}
          value={text}
          placeholder={t('taskPanel.commentPlaceholder')}
          aria-label={t('projectComments.input')}
          onChange={setText}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              void submit()
            }
          }}
        />
        {pending.length > 0 ? (
          <div className={styles.pending}>
            {pending.map((file) => (
              <span key={file.token} className={styles.pendingFile}>
                {file.name}
                <button
                  type="button"
                  onClick={() => setPending((current) => current.filter((item) => item.token !== file.token))}
                  aria-label={t('taskPanel.removeFile', { name: file.name })}
                >
                  <X size={11} aria-hidden />
                </button>
              </span>
            ))}
          </div>
        ) : null}
        <div className={styles.footer}>
          <button type="button" className={styles.iconButton} disabled={unavailable || picking.busy} onClick={pickFiles} aria-label={t('taskPanel.attachFile')} title={t('taskPanel.attachFile')}>
            <Paperclip size={16} aria-hidden />
          </button>
          <span className={styles.spacer} />
          <button type="button" className={styles.submit} onClick={() => void submit()} disabled={!canPost}>
            {t('taskPanel.submitComment')}
          </button>
        </div>
      </div>
      {confirmation}
      {detached && editing ? (
        <RecoverText
          comment
          drafts={[{ label: t('comments.editLabel'), value: editing.text }]}
          files={[]}
          busy={updating.busy}
          discard={() => setEditing(null)}
        />
      ) : null}
      <AttachmentViewer attachment={viewing} onClose={() => setViewing(null)} />
    </Dialog>
  )
}

function CommentActions({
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
      <button ref={ref} type="button" className={styles.more} aria-haspopup="menu" aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen((value) => !value)}>
        <MoreHorizontal size={16} aria-hidden />
      </button>
      <Menu
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={ref}
        label={label}
        items={[
          { id: 'edit', label: t('comments.edit'), icon: <Pencil size={14} />, onSelect: onEdit },
          { id: 'copy', label: t('comments.copyText'), onSelect: onCopy },
          { id: 'separator', separator: true },
          { id: 'delete', label: t('taskPanel.deleteComment'), icon: <Trash2 size={14} />, danger: true, onSelect: onDelete }
        ]}
      />
    </>
  )
}
