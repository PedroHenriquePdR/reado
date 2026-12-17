import { useId, useLayoutEffect, useRef, useState } from 'react'
import { Hash, Inbox, MessageSquare, MoreHorizontal, Paperclip, Pencil, Trash2, User, X } from 'lucide-react'
import type { PickedFile } from '@shared/api'
import type { Attachment, Comment } from '@shared/types'
import { LIMITS } from '@shared/limits'
import { RichField } from './RichField'
import { CommentActivity } from './TaskActivity'
import { ConfirmDialog } from './ConfirmDialog'
import { useCommentFiles } from '../lib/useCommentFiles'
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
  const notifyUndoable = useAppStore(state => state.notifyUndoable)
  const refreshHistoryStatus = useAppStore(state => state.refreshHistoryStatus)
  const revision = useAppStore(state => state.history.undoSeq)
  const notify = useAppStore((state) => state.notify)
  const project = useAppStore((state) => (projectId ? state.projects.find((item) => item.id === projectId) : undefined))
  const initialName = useRef(project?.name)
  const unavailable = projectId !== null && !project
  const [text, setText] = useState('')
  const [pending, setPending] = useState<PickedFile[]>([])
  const [viewing, setViewing] = useState<Attachment | null>(null)
  // "Atividade" inside the modal, as the original (plan E72).
  const [tab, setTab] = useState<'comments' | 'activity'>('comments')
  const tabs = useId()
  const body = useRef<HTMLDivElement>(null)
  const posted = useRef<string | null>(null)
  const { comments, loading, failed, reload, change: changeComments } = useComments('project', projectId, revision)
  const [editing, setEditing] = useState<{ id: string; text: string; original: Comment } | null>(null)
  const [confirmComment, setConfirmComment] = useState<Comment | null>(null)

  useLayoutEffect(() => {
    if (body.current) body.current.scrollTop = 0
  }, [tab])
  useLayoutEffect(() => {
    if (tab === 'comments' && posted.current && body.current && comments.some(item => item.id === posted.current)) {
      body.current.scrollTop = body.current.scrollHeight
      posted.current = null
    }
  }, [comments, tab])
  useLayoutEffect(() => {
    if (viewing && !comments.some(comment => comment.attachments.some(file => file.id === viewing.id))) setViewing(null)
  }, [comments, viewing])

  const inputRef = useRef<HTMLDivElement>(null)
  const editRef = useRef<HTMLDivElement>(null)
  const posting = useSubmission(projectId, inputRef)
  const updating = useSubmission(projectId, editRef)
  const picking = useCommentFiles(projectId ?? 'inbox', inputRef, posting.locked, pending, setPending)
  const deleting = useSubmission(projectId, editing ? editRef : inputRef)
  const editBusy = updating.busy || deleting.busy

  const canUpdate = (comment: Comment): boolean => !unavailable && !editBusy &&
    editing?.id === comment.id && Boolean(editing.text.trim() || comment.attachments.length)
  const saveEdit = (comment: Comment): void => {
    if (!editing || !canUpdate(comment) || deleting.locked()) return
    // Move off the button before it becomes inert. A fast rejection
    // can leave it focused for the entire round trip.
    editRef.current?.focus()
    void updating.invoke(() => window.rea.comments.update({ id: editing.id, content: editing.text, expected: editing.original.version }), updated => {
      changeComments(current => current.map(item => item.id === updated.id ? updated : item))
      setEditing(null)
      void refreshHistoryStatus()
    })
  }

  const canPost = !unavailable && !posting.busy && !picking.busy && Boolean(text.trim() || pending.length)
  const submit = (): void => {
    if (!canPost || picking.locked()) return
    inputRef.current?.focus()
    void posting.invoke(() => window.rea.comments.create({ projectId, content: text, attachments: pending }), comment => {
      posted.current = comment.id
      changeComments(current => current.some(item => item.id === comment.id) ? current : [...current, comment])
      setText('')
      setPending([])
    })
  }

  const { protect, confirmation } = useCommentDiscard()
  const remove = (comment: Comment): void => {
    if (unavailable || updating.locked()) return
    protect(() => {
      void deleting.invoke(() => window.rea.comments.delete(comment.id, comment.version), result => {
        if (editing?.id === comment.id) setEditing(null)
        changeComments(current => current.filter(item => item.id !== comment.id))
        void notifyUndoable(t('comments.deleted'), result.undoSeq)
        void refreshHistoryStatus()
      })
    }, editing?.id === comment.id ? editDraft : null)
  }

  const detached = editing && !loading && (unavailable || !comments.some(item => item.id === editing.id))
  const unsent = text.trim() || pending.length ? inputRef : null
  const editDraft = editing && comments.find(item => item.id === editing.id)?.content !== editing.text ? editRef : null
  const pendingAction = (): boolean => deleting.locked() || updating.locked() || posting.locked() || picking.locked()
  const leave = (proceed: () => void): void => {
    if (pendingAction() || detached) return
    if (editDraft || unsent) setTab('comments')
    protect(() => {
      onClose()
      proceed()
    }, editDraft, unsent)
  }
  useInlineDraft(Boolean(editDraft || unsent || deleting.busy || updating.busy || posting.busy || picking.busy), leave)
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
        {project ? <Hash size={24} aria-hidden style={{ color: colorVar(project.color) }} /> : <Inbox size={24} aria-hidden />}
        <h2 className={styles.name}>{name}</h2>
        <button type="button" className={styles.iconButton} onClick={close} disabled={deleting.busy || updating.busy || posting.busy || picking.busy} aria-label={t('projectComments.close')}>
          <X size={18} aria-hidden />
        </button>
      </header>
      <div className={styles.tabs} role="tablist" aria-label={t('projectComments.tabs')}
        onKeyDown={event => {
          if (!['Home', 'End', 'ArrowRight', 'ArrowLeft'].includes(event.key) || pendingAction()) return
          event.preventDefault()
          const next = event.key === 'Home' || (event.key !== 'End' && tab === 'activity') ? 'comments' : 'activity'
          setTab(next)
          document.getElementById(tabs + next)?.focus()
        }}>
        {(['comments', 'activity'] as const).map(key => (
          <button key={key} type="button" role="tab" id={tabs + key} aria-controls={tabs}
            aria-selected={tab === key} tabIndex={tab === key ? 0 : -1} className={styles.tab}
            onClick={() => { if (!pendingAction()) setTab(key) }}>
            {t(`projectComments.${key}`)}
          </button>
        ))}
      </div>
      <div className={styles.body} role="tabpanel" tabIndex={0} id={tabs} aria-labelledby={tabs + tab} ref={body}>
        {tab === 'comments' && !unavailable && failed &&
          <button type="button" className={styles.cancel} onClick={reload}>{t('app.retry')}</button>}
        {tab === 'activity' ? (
          <CommentActivity projectId={projectId} />
        ) : unavailable ? (
          <div className={styles.empty} role="alert">{t('projectComments.unavailable')}</div>
        ) : loading ? <p role="status">{t('completedView.waiting')}</p> : comments.length === 0 ? !failed && (
          <div className={styles.empty}>
            <div className={styles.illustration} aria-hidden>
              <MessageSquare size={100} strokeWidth={1} />
              <span><Paperclip size={32} /></span>
            </div>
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
                  <div className={styles.meta} inert={editBusy}>
                    <span className={styles.author}>{t('taskPanel.you')}</span>
                    <span className={styles.time}>{new Date(comment.postedAt).toLocaleString(t.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                    <CommentActions
                      label={t('comments.more')}
                      onEdit={() => {
                        if (editing?.id === comment.id) editRef.current?.focus()
                        else protect(() => setEditing({ id: comment.id, text: comment.content, original: comment }), editDraft)
                      }}
                      onCopy={() =>
                        void window.rea.desktop.copyText(comment.content).then((result) => {
                          if (result.ok) notify(t('comments.textCopied'), 'success')
                        })
                      }
                      onDelete={() => {
                        // While editing, the newer text from a remote read is hidden.
                        const seen = editing?.id === comment.id ? editing.original : comment
                        if (seen.attachments.length) setConfirmComment(seen)
                        else remove(seen)
                      }}
                    />
                  </div>
                  {editing?.id === comment.id ? (
                    // As the comment edit in the task panel (E63): "Cancelar" and "Atualizar".
                    <div className={styles.editBox} aria-busy={editBusy} inert={editBusy}>
                      <RichField
                        blocks
                        ref={editRef}
                        maxLength={LIMITS.comment}
                        className={styles.input}
                        value={editing.text}
                        autoFocus
                        aria-label={t('comments.editLabel')}
                        onChange={text => setEditing({ ...editing, text })}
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
      <div hidden={tab !== 'comments'} className={styles.box} aria-busy={posting.busy} inert={posting.busy}
        onDragOver={event => { if (event.dataTransfer.types.includes('Files')) event.preventDefault() }}
        onDrop={event => {
          if (!event.dataTransfer.files.length) return
          event.preventDefault()
          if (!unavailable) picking.stage([...event.dataTransfer.files])
        }}
        onPaste={event => {
          if (!event.clipboardData.files.length) return
          event.preventDefault()
          if (!unavailable) picking.stage([...event.clipboardData.files])
        }}>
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
          <button type="button" className={styles.iconButton} disabled={unavailable || picking.busy} onClick={() => picking.stage()} aria-label={t('taskPanel.attachFile')} title={t('taskPanel.attachFile')}>
            <Paperclip size={16} aria-hidden />
          </button>
          <span className={styles.spacer} />
          <button type="button" className={styles.submit} onClick={() => void submit()} disabled={!canPost}>
            {t('taskPanel.submitComment')}
          </button>
        </div>
      </div>
      {confirmation}
      <ConfirmDialog
        open={confirmComment !== null}
        title={t('comments.confirmTitle')}
        description={t('comments.confirmDescription', { count: confirmComment?.attachments.length ?? 0 })}
        confirmLabel={t('comments.confirmDelete')}
        danger
        onCancel={() => setConfirmComment(null)}
        onConfirm={() => {
          if (confirmComment) remove(confirmComment)
          setConfirmComment(null)
        }}
      />
      {detached && editing ? (
        <RecoverText
          comment
          drafts={[{ label: t('comments.editLabel'), value: editing.text }]}
          files={[]}
          busy={editBusy}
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
