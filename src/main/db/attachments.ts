import { mainT } from '../i18n'
import { app, dialog, shell } from 'electron'
import { constants, lstatSync, copyFileSync, existsSync, mkdirSync, readFileSync, statSync, unlinkSync } from 'node:fs'
import { basename, join } from 'node:path'
import { asc, eq, inArray } from 'drizzle-orm'
import type { AttachmentPreview, PickedFile } from '@shared/api'
import { LIMITS } from '@shared/limits'
import { AppError } from '@shared/errors'
import type { Attachment } from '@shared/types'
import { attachmentStaging, stagePaths } from '../attachment-staging'
import { getDatabase, getSqlite } from './database'
import { collectAttachments, readableAttachment } from './attachment-retention'
import { newId, nowIso } from './helpers'
import { attachments } from './schema'

export const MAX_ATTACHMENT_FILES = LIMITS.attachments
export const MAX_ATTACHMENT_SIZE = 50 * 1024 * 1024

export function attachmentsDirectory(): string {
  const directory = join(app.getPath('userData'), 'attachments')
  mkdirSync(directory, { recursive: true })
  if (!lstatSync(directory).isDirectory()) throw new Error('Pasta de anexos inválida')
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
    title: mainT()('system.dialogs.attach'),
    buttonLabel: mainT()('system.dialogs.attachButton'),
    properties: ['openFile', 'multiSelections']
  })
  if (result.canceled) return []
  return stagePaths(result.filePaths)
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
      copyFileSync(sourcePath, storedPath, constants.COPYFILE_EXCL)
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
  const row = attachmentRow(id)
  const error = await shell.openPath(row.filePath)
  if (error) throw new Error(error)
  return { opened: true }
}

/** Images the viewer shows in the app; SVG stays out (it is a document). */
const PREVIEW_IMAGES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/bmp', 'image/avif'])
const PREVIEW_TEXT = /^text\/|^application\/(json|xml)$/
/** Largest image and text the viewer reads into the window. */
export const PREVIEW_LIMITS = { image: 25 * 1024 * 1024, text: 2 * 1024 * 1024 }

function attachmentRow(id: string): typeof attachments.$inferSelect {
  const row = getDatabase().select().from(attachments).where(eq(attachments.id, id)).get()
  if (!row) throw new AppError('attachment.notFound', 'Anexo não encontrado')
  if (!readableAttachment(join(app.getPath('userData'), 'attachments'), row.filePath, id)) {
    throw new AppError('attachment.missing', 'O arquivo do anexo não foi encontrado')
  }
  return row
}

/**
 * The bytes the in-app viewer shows, as the original opens an attachment
 * inside the app (plan E60): images and texts within the limits; anything
 * else gets "none" and the viewer offers to open it in the system.
 */
export function previewAttachment(id: string): AttachmentPreview {
  const row = attachmentRow(id)
  const mimeType = row.mimeType.toLowerCase()
  const size = statSync(row.filePath).size
  const kind = PREVIEW_IMAGES.has(mimeType)
    ? size <= PREVIEW_LIMITS.image
      ? 'image'
      : 'none'
    : PREVIEW_TEXT.test(mimeType) && size <= PREVIEW_LIMITS.text
      ? 'text'
      : 'none'
  return { kind, bytes: kind === 'none' ? null : new Uint8Array(readFileSync(row.filePath)), mimeType }
}

/** "Baixar": a copy of the file where the user chooses (plan E60). */
export async function saveAttachmentAs(id: string): Promise<{ saved: boolean }> {
  const row = attachmentRow(id)
  const result = await dialog.showSaveDialog({ defaultPath: join(app.getPath('downloads'), sanitizeFileName(row.fileName)) })
  if (result.canceled || !result.filePath) return { saved: false }
  copyFileSync(row.filePath, result.filePath)
  return { saved: true }
}

/** Runs only after the history has been pruned and committed (E117). */
export function purgeDeletedCommentAttachments(
  now = new Date(),
  directory = join(app.getPath('userData'), 'attachments'),
  remove?: (path: string) => void
): number {
  return collectAttachments(getSqlite(), directory, now, remove)
}
