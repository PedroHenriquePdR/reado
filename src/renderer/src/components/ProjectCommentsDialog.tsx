import { useEffect, useRef, useState } from 'react'
import { Hash, Inbox, MessageSquare, MoreHorizontal, Paperclip, Pencil, Trash2, User, X } from 'lucide-react'
import type { PickedFile } from '@shared/api'
import type { ActivityEvent, Attachment, Comment } from '@shared/types'
import { EventIcon, EventSentence } from './ActivityView'
import { colorVar } from '../lib/colors'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { AttachmentIcon, AttachmentThumbnail, AttachmentViewer } from './AttachmentViewer'
import { Dialog } from './Dialog'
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
  const notify = useAppStore((state) => state.notify)
  const project = useAppStore((state) => (projectId ? state.projects.find((item) => item.id === projectId) : undefined))
  const initialName = useRef(project?.name)
  const unavailable = projectId !== null && !project
  const [comments, setComments] = useState<Comment[]>([])
  const [loading, setLoading] = useState(true)
  const [text, setText] = useState('')
  const [pending, setPending] = useState<PickedFile[]>([])
  const [sending, setSending] = useState(false)
  const [viewing, setViewing] = useState<Attachment | null>(null)
  // "Atividade" inside the modal, as the original (plan E72).
  const [tab, setTab] = useState<'comments' | 'activity'>('comments')
  const [events, setEvents] = useState<ActivityEvent[] | null>(null)
  const [revision, setRevision] = useState(0)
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

  const saveEdit = async (): Promise<void> => {
    if (!editing || unavailable) return
    const result = await window.rea.comments.update({ id: editing.id, content: editing.text })
    if (!result.ok) {
      notify(result.error)
      return
    }
    setComments((current) => current.map((comment) => (comment.id === editing.id ? result.data : comment)))
    setEditing(null)
  }
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    let cancelled = false
    void window.rea.comments.listForProject(projectId).then((result) => {
      if (cancelled) return
      setLoading(false)
      if (result.ok) setComments(result.data)
      else notify(result.error)
    })
    return () => {
      cancelled = true
    }
  }, [projectId, notify, revision])

  const submit = async (): Promise<void> => {
    if (unavailable || (!text.trim() && pending.length === 0) || sending) return
    setSending(true)
    const result = await window.rea.comments.create({ projectId, content: text, attachments: pending })
    setSending(false)
    if (!result.ok) {
      notify(result.error)
      return
    }
    setComments((current) => current.some((comment) => comment.id === result.data.id) ? current : [...current, result.data])
    setText('')
    setPending([])
  }

  const remove = async (id: string): Promise<void> => {
    if (unavailable) return
    const result = await window.rea.comments.delete(id)
    if (result.ok) {
      setComments((current) => current.filter((comment) => comment.id !== id))
      notify(t('comments.deleted'), 'success')
    } else notify(result.error)
  }

  const pickFiles = async (): Promise<void> => {
    const result = await window.rea.attachments.pickFiles()
    if (result.ok) setPending((current) => [...current, ...result.data])
    else notify(result.error)
  }

  const name = project?.name ?? initialName.current ?? (unavailable ? t('errors.project.notFound') : t('sidebar.inbox'))
  return (
    <Dialog open onClose={onClose} label={t('projectComments.title', { name })} className={styles.dialog} overlayClassName={styles.backdrop} initialFocusRef={inputRef}>
      <header className={styles.header}>
        {project ? <Hash size={18} aria-hidden style={{ color: colorVar(project.color) }} /> : <Inbox size={18} aria-hidden />}
        <h2 className={styles.name}>{name}</h2>
        <button type="button" className={styles.iconButton} onClick={onClose} aria-label={t('projectComments.close')}>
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
                  <EventSentence item={event} />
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
                  <div className={styles.meta}>
                    <span className={styles.author}>{t('taskPanel.you')}</span>
                    <span className={styles.time}>{new Date(comment.postedAt).toLocaleString(t.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                    <CommentActions
                      label={t('comments.more')}
                      onEdit={() => setEditing({ id: comment.id, text: comment.content })}
                      onCopy={() =>
                        void window.rea.desktop.copyText(comment.content).then((result) => {
                          if (result.ok) notify(t('comments.textCopied'), 'success')
                        })
                      }
                      onDelete={() => void remove(comment.id)}
                    />
                  </div>
                  {editing?.id === comment.id ? (
                    // As the comment edit in the task panel (E63): "Cancelar" and "Atualizar".
                    <div className={styles.editBox}>
                      <textarea
                        className={styles.input}
                        value={editing.text}
                        autoFocus
                        aria-label={t('comments.editLabel')}
                        onChange={(event) => setEditing({ id: comment.id, text: event.target.value })}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                            event.preventDefault()
                            void saveEdit()
                          } else if (event.key === 'Escape') {
                            event.preventDefault()
                            event.stopPropagation()
                            setEditing(null)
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
                          onClick={() => void saveEdit()}
                          disabled={!editing.text.trim() && comment.attachments.length === 0}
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
      <div className={styles.box}>
        <textarea
          ref={inputRef}
          className={styles.input}
          value={text}
          rows={2}
          placeholder={t('taskPanel.commentPlaceholder')}
          aria-label={t('projectComments.input')}
          onChange={(event) => setText(event.target.value)}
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
          <button type="button" className={styles.iconButton} disabled={unavailable} onClick={() => void pickFiles()} aria-label={t('taskPanel.attachFile')} title={t('taskPanel.attachFile')}>
            <Paperclip size={16} aria-hidden />
          </button>
          <span className={styles.spacer} />
          <button type="button" className={styles.submit} onClick={() => void submit()} disabled={unavailable || (!text.trim() && pending.length === 0) || sending}>
            {t('taskPanel.submitComment')}
          </button>
        </div>
      </div>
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
