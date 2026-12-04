import { and, asc, eq, isNull } from 'drizzle-orm'
import type { CreateCommentInput } from '@shared/api'
import type { Comment } from '@shared/types'
import { deleteAttachmentsForComment, listAttachmentsForComments, storeAttachments } from './attachments'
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
        updatedAt: timestamp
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

export function deleteComment(id: string): void {
  const connection = getSqlite()
  const timestamp = nowIso()
  connection
    .prepare('UPDATE comments SET deleted_at = ?, updated_at = ? WHERE id = ?')
    .run(timestamp, timestamp, id)
  deleteAttachmentsForComment(id)
  logChange(connection, 'comment', id, 'delete', { id })
}
