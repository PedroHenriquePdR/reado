import { createHash } from 'node:crypto'
import { and, asc, eq, isNull } from 'drizzle-orm'
import type { CommentVersion, CreateCommentInput, UpdateCommentInput } from '@shared/api'
import { AppError } from '@shared/errors'
import { normalizeText } from '@shared/text'
import type { Comment } from '@shared/types'
import { retainAttachment } from './attachment-retention'
import { listAttachmentsForComments, storeAttachments } from './attachments'
import { getDatabase, getSqlite } from './database'
import { logChange, newId, nowIso } from './helpers'
import { comments } from './schema'

function toComment(
  row: typeof comments.$inferSelect,
  attachments: Comment['attachments']
): Comment {
  // A constant-size revision works for imported text beyond the editor
  // limit. Include the destination, text and files even for equal dates.
  const version = createHash('sha256').update(JSON.stringify([
    row.id, row.taskId, row.projectId, row.postedAt, row.updatedAt, row.content,
    attachments.map(file => file.id).sort()
  ])).digest('hex')
  return {
    id: row.id,
    version,
    taskId: row.taskId,
    projectId: row.projectId,
    content: row.content,
    postedAt: row.postedAt,
    updatedAt: row.updatedAt,
    edited: row.updatedAt !== row.postedAt,
    attachments
  }
}

export function listComments(taskId: string): Comment[] {
  const rows = getDatabase()
    .select()
    .from(comments)
    .where(and(eq(comments.taskId, taskId), isNull(comments.deletedAt)))
    .orderBy(asc(comments.postedAt))
    .all()
  const attachmentsByComment = listAttachmentsForComments(rows.map((row) => row.id))
  return rows.map((row) => toComment(row, attachmentsByComment.get(row.id) ?? []))
}

/** A project's comments, or the Inbox's with null (plan E71). */
export function listProjectComments(projectId: string | null): Comment[] {
  const rows = getDatabase()
    .select()
    .from(comments)
    .where(
      and(
        isNull(comments.taskId),
        projectId ? eq(comments.projectId, projectId) : isNull(comments.projectId),
        isNull(comments.deletedAt)
      )
    )
    .orderBy(asc(comments.postedAt))
    .all()
  const attachmentsByComment = listAttachmentsForComments(rows.map((row) => row.id))
  return rows.map((row) => toComment(row, attachmentsByComment.get(row.id) ?? []))
}

export function canCommentOnProject(id: string): boolean {
  return Boolean(getSqlite().prepare('SELECT 1 FROM projects WHERE id = ? AND deleted_at IS NULL AND archived_at IS NULL').get(id))
}

function checkDestination({ taskId, projectId }: { taskId?: string | null; projectId?: string | null }): void {
  if (taskId) {
    const task = getSqlite().prepare(
      'SELECT 1 FROM tasks WHERE id = ? AND deleted_at IS NULL AND archived_at IS NULL'
    ).get(taskId)
    if (!task) throw new AppError('task.notFound', 'Tarefa não encontrada')
  } else if (projectId && !canCommentOnProject(projectId)) {
    throw new AppError('project.notFound', 'Projeto não encontrado')
  }
}

function checkedComment(id: string, expected?: CommentVersion): Comment {
  const current = getComment(id)
  checkDestination(current)
  if (expected !== undefined && expected !== current.version) {
    throw new AppError('comment.changed', 'Outra janela alterou o comentário. Confira a versão atual.')
  }
  return current
}

export function createComment(input: CreateCommentInput, imported?: { postedAt: string | null }): Comment {
  checkDestination(input)
  const content = input.content.trim()
  const attachments = input.attachments ?? []
  if (!content && attachments.length === 0) {
    throw new Error('O comentário precisa de texto ou de um anexo')
  }

  const connection = getSqlite()
  const id = newId()
  const timestamp = imported?.postedAt ?? nowIso()

  const run = connection.transaction(() => {
    getDatabase()
      .insert(comments)
      .values({
        id,
        taskId: input.taskId ?? null,
        projectId: input.taskId ? null : (input.projectId ?? null),
        content,
        postedAt: timestamp,
        updatedAt: timestamp,
        searchText: normalizeText(content)
      })
      .run()
    storeAttachments(id, attachments)
    // Imported notes also belong to the undo step when the Inbox or
    // an existing project receives them. Edits keep their original date.
    if (imported) {
      const after = commentRow(id)
      logChange(connection, 'comment', id, 'create', {
        undoable: true,
        entity: 'comment',
        action: 'create',
        label: 'Importar do Todoist',
        before: { ...after, deleted_at: nowIso() },
        after
      })
      return
    }
    logChange(connection, 'comment', id, 'create', {
      taskId: input.taskId ?? null,
      projectId: input.taskId ? null : (input.projectId ?? null),
      attachments: attachments.length
    })
  })

  run()

  const row = getDatabase()
    .select()
    .from(comments)
    .where(eq(comments.id, id))
    .get()
  if (!row) throw new Error('Falha ao criar o comentário')
  return toComment(row, listAttachmentsForComments([id]).get(id) ?? [])
}

/** What the undo of a comment change writes back (plan E19, E24c). */
export interface CommentRow {
  id: string
  content: string
  updated_at: string
  deleted_at: string | null
}

function commentRow(id: string): CommentRow {
  const row = getSqlite()
    .prepare('SELECT id, content, updated_at, deleted_at FROM comments WHERE id = ?')
    .get(id) as CommentRow | undefined
  if (!row) throw new AppError('comment.notFound', 'Comentário não encontrado')
  return row
}

/** Writes a comment row back (undo and redo of an edit or a deletion). */
export function writeCommentRow(row: CommentRow): void {
  getSqlite()
    .prepare('UPDATE comments SET content = ?, search_text = ?, updated_at = ?, deleted_at = ? WHERE id = ?')
    .run(row.content, normalizeText(row.content), row.updated_at, row.deleted_at, row.id)
}

export interface CommentMatch {
  taskId: string
  /** The comment text around what was found. */
  snippet: string
}

/**
 * Comments whose text contains `query` (no accents, any case), for the
 * global search (plan E19c); one entry per task. Saved filters do not look
 * at comments (`search:` stays on the title and description, as in the
 * original).
 */
export function searchComments(query: string, limit = 50): CommentMatch[] {
  const wanted = normalizeText(query).trim()
  if (!wanted) return []
  const pattern = `%${wanted.replace(/[\\%_]/g, (char) => `\\${char}`)}%`
  const rows = getSqlite()
    .prepare(
      `SELECT c.task_id AS taskId, c.content AS content, c.search_text AS searchText
       FROM comments c JOIN tasks t ON t.id = c.task_id
       WHERE c.deleted_at IS NULL AND t.deleted_at IS NULL AND c.search_text LIKE ? ESCAPE '\\'
       ORDER BY c.posted_at DESC`
    )
    .all(pattern) as Array<{ taskId: string; content: string; searchText: string }>
  const seen = new Set<string>()
  const matches: CommentMatch[] = []
  for (const row of rows) {
    if (seen.has(row.taskId)) continue
    seen.add(row.taskId)
    // normalizeText keeps the length of the text, so the position maps back.
    const at = Math.max(0, row.searchText.indexOf(wanted))
    const start = Math.max(0, at - 30)
    const end = Math.min(row.content.length, at + wanted.length + 50)
    matches.push({
      taskId: row.taskId,
      snippet: `${start > 0 ? '…' : ''}${row.content.slice(start, end)}${end < row.content.length ? '…' : ''}`
    })
    if (matches.length >= limit) break
  }
  return matches
}

/** Edits the text of a comment (plan E19a): "editado" from then on; one undo step. */
export function updateComment(input: UpdateCommentInput): Comment {
  const content = input.content.trim()
  const before = commentRow(input.id)
  if (before.deleted_at !== null) throw new AppError('comment.notFound', 'Comentário não encontrado')
  const connection = getSqlite()
  const current = checkedComment(input.id, input.expected)
  // Only this comment's attachments can go (plan E68).
  const removed = (input.removeAttachmentIds ?? []).length
    ? (connection
        .prepare(
          `SELECT id, comment_id, file_name, file_path, mime_type, size, created_at FROM attachments
           WHERE comment_id = ? AND id IN (${(input.removeAttachmentIds ?? []).map(() => '?').join(', ')})`
        )
        .all(input.id, ...(input.removeAttachmentIds ?? [])) as AttachmentRowRaw[])
    : []
  const attachmentCount = current.attachments.length - removed.length
  if (!content && attachmentCount === 0) throw new Error('O comentário precisa de texto ou de um anexo')
  if (content === before.content && removed.length === 0) return current
  const after: CommentRow = { ...before, content, updated_at: nowIso() }
  connection.transaction(() => {
    writeCommentRow(after)
    writeRemovedAttachments(removed, false)
    logChange(connection, 'comment', input.id, 'update', {
      undoable: true,
      entity: 'comment',
      action: 'update',
      label: 'Editar comentário',
      before,
      after,
      ...(removed.length ? { removedAttachments: removed } : {})
    })
  })()
  return getComment(input.id)
}

/** An attachment row as stored, kept in the history of an edit (plan E68). */
export interface AttachmentRowRaw {
  id: string
  comment_id: string
  file_name: string
  file_path: string
  mime_type: string
  size: number
  created_at: string
}

/** Puts back or takes out the attachments an edit removed (plan E68). */
export function writeRemovedAttachments(rows: AttachmentRowRaw[], present: boolean): void {
  const connection = getSqlite()
  for (const row of rows) {
    if (present) {
      connection
        .prepare(
          `INSERT INTO attachments (id, comment_id, file_name, file_path, mime_type, size, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(row.id, row.comment_id, row.file_name, row.file_path, row.mime_type, row.size, row.created_at)
      connection.prepare('DELETE FROM attachment_retention WHERE file_path = ? AND attachment_id = ?').run(row.file_path, row.id)
    } else {
      const deleted = connection.prepare('DELETE FROM attachments WHERE id = ? AND comment_id = ? AND file_path = ?')
        .run(row.id, row.comment_id, row.file_path)
      if (deleted.changes !== 1) throw new AppError('attachment.notFound', 'Anexo não encontrado')
      retainAttachment(connection, row.id, row.file_path, nowIso())
    }
  }
}

function getComment(id: string): Comment {
  const row = getDatabase().select().from(comments).where(eq(comments.id, id)).get()
  if (!row) throw new AppError('comment.notFound', 'Comentário não encontrado')
  return toComment(row, listAttachmentsForComments([id]).get(id) ?? [])
}

/**
 * Deletes a comment, undoably (plan E19f/E24c): the row is marked deleted and
 * its attachment files stay on disk until purgeDeletedCommentAttachments
 * runs at startup, 30 days later.
 */
export function deleteComment(id: string, expected?: CommentVersion): void {
  const connection = getSqlite()
  const before = commentRow(id)
  if (before.deleted_at !== null) {
    if (expected) throw new AppError('comment.notFound', 'Comentário não encontrado')
    return
  }
  checkedComment(id, expected)
  const timestamp = nowIso()
  const after: CommentRow = { ...before, deleted_at: timestamp }
  connection.transaction(() => {
    writeCommentRow(after)
    logChange(connection, 'comment', id, 'delete', {
      undoable: true,
      entity: 'comment',
      action: 'delete',
      label: 'Excluir comentário',
      before,
      after
    })
  })()
}
