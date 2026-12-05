import { app, dialog, shell } from 'electron'
import { copyFileSync, existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs'
import { basename, join } from 'node:path'
import { asc, eq, inArray } from 'drizzle-orm'
import { lookup } from 'mime-types'
import type { PickedFile } from '@shared/api'
import { AppError } from '@shared/errors'
import type { Attachment } from '@shared/types'
import { attachmentStaging } from '../attachment-staging'
import { getDatabase, getSqlite } from './database'
import { newId, nowIso } from './helpers'
import { attachments } from './schema'

export const MAX_ATTACHMENT_FILES = 5
export const MAX_ATTACHMENT_SIZE = 50 * 1024 * 1024

export function attachmentsDirectory(): string {
  const directory = join(app.getPath('userData'), 'attachments')
  mkdirSync(directory, { recursive: true })
  return directory
}

function sanitizeFileName(value: string): string {
  const name = basename(value).replace(/[^\p{L}\p{N}._ -]/gu, '_').trim()
  return name || 'arquivo'
}

function toAttachment(row: typeof attachments.$inferSelect): Attachment {
  return {
    id: row.id,
    commentId: row.commentId,
    fileName: row.fileName,
    mimeType: row.mimeType,
    size: row.size,
    createdAt: row.createdAt
  }
}

export async function pickAttachmentFiles(): Promise<PickedFile[]> {
  const result = await dialog.showOpenDialog({
    title: 'Anexar arquivos',
    buttonLabel: 'Anexar',
    properties: ['openFile', 'multiSelections']
  })
  if (result.canceled) return []

  const picked: PickedFile[] = []
  for (const filePath of result.filePaths.slice(0, MAX_ATTACHMENT_FILES)) {
    try {
      const stat = statSync(filePath)
      if (!stat.isFile() || stat.size > MAX_ATTACHMENT_SIZE) continue
      const staged = attachmentStaging.stage({
        path: filePath,
        name: basename(filePath),
        size: stat.size,
        mimeType: lookup(filePath) || 'application/octet-stream'
      })
      picked.push({
        token: staged.token,
        name: staged.name,
        size: staged.size,
        mimeType: staged.mimeType
      })
    } catch {
      // Ignore files that disappeared or cannot be read.
    }
  }
  return picked
}

export function storeAttachments(commentId: string, picked: PickedFile[]): Attachment[] {
  if (picked.length === 0) return []
  if (picked.length > MAX_ATTACHMENT_FILES) {
    throw new Error(`Cada comentário pode ter no máximo ${MAX_ATTACHMENT_FILES} anexos`)
  }

  const directory = attachmentsDirectory()
  const db = getDatabase()
  const created: Attachment[] = []
  const copiedPaths: string[] = []

  try {
    for (const file of picked) {
      // Only paths chosen through the main process (staging tokens) are used.
      const staged = attachmentStaging.resolve(file.token)
      if (!staged) {
        throw new AppError(
          'attachment.expired',
          `O anexo “${file.name}” expirou; selecione o arquivo de novo`
        )
      }
      const sourcePath = staged.path
      if (!existsSync(sourcePath)) {
        throw new AppError('attachment.missing', `Arquivo não encontrado: ${file.name}`)
      }
      const stat = statSync(sourcePath)
      if (!stat.isFile()) throw new Error(`“${file.name}” não é um arquivo`)
      if (stat.size > MAX_ATTACHMENT_SIZE) {
        throw new Error(`“${file.name}” excede o limite de 50 MB`)
      }

      const id = newId()
      const fileName = sanitizeFileName(file.name || basename(sourcePath))
      const storedPath = join(directory, `${id}-${fileName}`)
      copyFileSync(sourcePath, storedPath)
      copiedPaths.push(storedPath)

      const timestamp = nowIso()
      db.insert(attachments)
        .values({
          id,
          commentId,
          fileName,
          filePath: storedPath,
          mimeType: file.mimeType || 'application/octet-stream',
          size: stat.size,
          createdAt: timestamp
        })
        .run()

      created.push({
        id,
        commentId,
        fileName,
        mimeType: file.mimeType || 'application/octet-stream',
        size: stat.size,
        createdAt: timestamp
      })
    }
  } catch (error) {
    for (const path of copiedPaths) {
      try {
        unlinkSync(path)
      } catch {
        // Best effort cleanup.
      }
    }
    throw error
  }

  attachmentStaging.consume(picked.map((file) => file.token))
  return created
}

export function listAttachmentsForComments(commentIds: string[]): Map<string, Attachment[]> {
  const map = new Map<string, Attachment[]>()
  if (commentIds.length === 0) return map

  const rows = getDatabase()
    .select()
    .from(attachments)
    .where(inArray(attachments.commentId, commentIds))
    .orderBy(asc(attachments.createdAt))
    .all()

  for (const row of rows) {
    const list = map.get(row.commentId) ?? []
    list.push(toAttachment(row))
    map.set(row.commentId, list)
  }
  return map
}


export async function openAttachment(id: string): Promise<{ opened: boolean }> {
  const row = getDatabase().select().from(attachments).where(eq(attachments.id, id)).get()
  if (!row) throw new AppError('attachment.notFound', 'Anexo não encontrado')
  if (!existsSync(row.filePath)) throw new Error('O arquivo do anexo não existe mais')
  const error = await shell.openPath(row.filePath)
  if (error) throw new Error(error)
  return { opened: true }
}

/** Days a deleted comment keeps its files, so "Desfazer" can bring them back (plan E19f). */
export const DELETED_ATTACHMENT_DAYS = 30

/**
 * Removes the files (and rows) of attachments whose comment was deleted more
 * than 30 days before `now`. Runs at startup. Returns how many files went.
 */
export function purgeDeletedCommentAttachments(now = new Date()): number {
  const cutoff = new Date(now.getTime() - DELETED_ATTACHMENT_DAYS * 86_400_000).toISOString()
  const connection = getSqlite()
  const rows = connection
    .prepare(
      `SELECT a.id AS id, a.file_path AS filePath FROM attachments a
       JOIN comments c ON c.id = a.comment_id
       WHERE c.deleted_at IS NOT NULL AND c.deleted_at < ?`
    )
    .all(cutoff) as Array<{ id: string; filePath: string }>
  const remove = connection.prepare('DELETE FROM attachments WHERE id = ?')
  for (const row of rows) {
    try {
      unlinkSync(row.filePath)
    } catch {
      // Already gone: the row still goes.
    }
    remove.run(row.id)
  }
  return rows.length
}
