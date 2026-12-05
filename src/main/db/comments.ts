import { and, asc, eq, isNull } from 'drizzle-orm'
import type { CreateCommentInput, UpdateCommentInput } from '@shared/api'
import { AppError } from '@shared/errors'
import { normalizeText } from '@shared/text'
import type { Comment } from '@shared/types'
import { listAttachmentsForComments, storeAttachments } from './attachments'
import { getDatabase, getSqlite } from './database'
import { logChange, newId, nowIso } from './helpers'
import { comments } from './schema'

function toComment(
  row: typeof comments.$inferSelect,
  attachments: Comment['attachments']
): Comment {
  return {
    id: row.id,
    taskId: row.taskId,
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

export function createComment(input: CreateCommentInput): Comment {
  const content = input.content.trim()
  const attachments = input.attachments ?? []
  if (!content && attachments.length === 0) {
    throw new Error('O comentário precisa de texto ou de um anexo')
  }

  const connection = getSqlite()
  const id = newId()
  const timestamp = nowIso()

  const run = connection.transaction(() => {
    getDatabase()
      .insert(comments)
      .values({
        id,
        taskId: input.taskId,
        content,
        postedAt: timestamp,
        updatedAt: timestamp,
        searchText: normalizeText(content)
      })
      .run()
    storeAttachments(id, attachments)
    logChange(connection, 'comment', id, 'create', {
      taskId: input.taskId,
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
  const attachmentCount = listAttachmentsForComments([input.id]).get(input.id)?.length ?? 0
  if (!content && attachmentCount === 0) throw new Error('O comentário precisa de texto ou de um anexo')
  if (content === before.content) return getComment(input.id)
  const connection = getSqlite()
  const after: CommentRow = { ...before, content, updated_at: nowIso() }
  connection.transaction(() => {
    writeCommentRow(after)
    logChange(connection, 'comment', input.id, 'update', {
      undoable: true,
      entity: 'comment',
      action: 'update',
      label: 'Editar comentário',
      before,
      after
    })
  })()
  return getComment(input.id)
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
export function deleteComment(id: string): void {
  const connection = getSqlite()
  const before = commentRow(id)
  if (before.deleted_at !== null) return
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
