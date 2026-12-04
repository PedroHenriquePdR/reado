import { app, dialog, shell } from 'electron'
import { copyFileSync, existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs'
import { basename, join } from 'node:path'
import { asc, eq, inArray } from 'drizzle-orm'
import { lookup } from 'mime-types'
import type { PickedFile } from '@shared/api'
import type { Attachment } from '@shared/types'
import { getDatabase } from './database'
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
      picked.push({
        name: basename(filePath),
        path: filePath,
        size: stat.size,
        mimeType: lookup(filePath) || 'application/octet-stream'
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
      if (!file.path || !existsSync(file.path)) {
        throw new Error(`Arquivo não encontrado: ${file.name}`)
      }
      const stat = statSync(file.path)
      if (!stat.isFile()) throw new Error(`“${file.name}” não é um arquivo`)
      if (stat.size > MAX_ATTACHMENT_SIZE) {
        throw new Error(`“${file.name}” excede o limite de 50 MB`)
      }

      const id = newId()
      const fileName = sanitizeFileName(file.name || basename(file.path))
      const storedPath = join(directory, `${id}-${fileName}`)
      copyFileSync(file.path, storedPath)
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

export function deleteAttachmentsForComment(commentId: string): void {
  const db = getDatabase()
  const rows = db.select().from(attachments).where(eq(attachments.commentId, commentId)).all()
  for (const row of rows) {
    try {
      unlinkSync(row.filePath)
    } catch {
      // Best effort cleanup; the database row still gets removed.
    }
  }
  db.delete(attachments).where(eq(attachments.commentId, commentId)).run()
}

export async function openAttachment(id: string): Promise<{ opened: boolean }> {
  const row = getDatabase().select().from(attachments).where(eq(attachments.id, id)).get()
  if (!row) throw new Error('Anexo não encontrado')
  if (!existsSync(row.filePath)) throw new Error('O arquivo do anexo não existe mais')
  const error = await shell.openPath(row.filePath)
  if (error) throw new Error(error)
  return { opened: true }
}
