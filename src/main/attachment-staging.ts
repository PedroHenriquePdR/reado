import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import { mkdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { lookup } from 'mime-types'
import { LIMITS } from '@shared/limits'
import type { PickedFile } from '@shared/api'

/**
 * Files chosen by the user before they become attachments. The main process
 * picks the file (dialog) and keeps its path here; the renderer only gets an
 * opaque token, so it can never make the main process copy an arbitrary
 * path into the attachments folder (and from there into backups).
 */

export interface StagedFile {
  token: string
  path: string
  name: string
  size: number
  mimeType: string
  expiresAt: number
}

const STAGING_TTL_MS = 60 * 60 * 1000

export class AttachmentStaging {
  private readonly files = new Map<string, StagedFile>()

  constructor(
    private readonly now: () => number = Date.now,
    private readonly ttlMs = STAGING_TTL_MS
  ) {}

  stage(file: Omit<StagedFile, 'token' | 'expiresAt'>): StagedFile {
    this.sweep()
    const staged: StagedFile = { ...file, token: randomUUID(), expiresAt: this.now() + this.ttlMs }
    this.files.set(staged.token, staged)
    return staged
  }

  /** The staged file for `token`, or null when unknown or expired. */
  resolve(token: string): StagedFile | null {
    this.sweep()
    return this.files.get(token) ?? null
  }

  /** Tokens are single use: drop them once the attachments are stored. */
  consume(tokens: string[]): void {
    for (const token of tokens) this.files.delete(token)
  }

  private sweep(): void {
    const now = this.now()
    for (const [token, file] of this.files) {
      if (file.expiresAt <= now) this.files.delete(token)
    }
  }
}

export const attachmentStaging = new AttachmentStaging()

/** At most this many files per comment, and this size per file. */
export const STAGE_MAX_FILES = LIMITS.attachments
export const STAGE_MAX_SIZE = 50 * 1024 * 1024

// Process-local equality for selections only. This id cannot resolve a
// path or authorize a copy, and changes when the app restarts.
const selectionKey = randomBytes(32)

function picked(file: StagedFile): PickedFile {
  return { token: file.token, name: file.name, size: file.size, mimeType: file.mimeType }
}

/**
 * Stages files by path (the file dialog, or files dropped on the window,
 * whose paths the preload takes from real File objects, plan E19b).
 * Missing files, folders and files over the size limit are skipped.
 */
export function stagePaths(
  paths: string[],
  staging: AttachmentStaging = attachmentStaging,
  maxSize = STAGE_MAX_SIZE
): PickedFile[] {
  const result: PickedFile[] = []
  for (const filePath of paths) {
    if (result.length >= STAGE_MAX_FILES) break
    try {
      const stat = statSync(filePath)
      if (!stat.isFile() || stat.size > maxSize) continue
      const file = staging.stage({
        path: filePath,
        name: basename(filePath),
        size: stat.size,
        mimeType: lookup(filePath) || 'application/octet-stream'
      })
      const selectionId = createHmac('sha256', selectionKey).update(filePath).digest('hex')
      result.push({ ...picked(file), selectionId })
    } catch {
      // Gone or unreadable: skipped.
    }
  }
  return result
}

const pad = (value: number): string => String(value).padStart(2, '0')

/**
 * Stages a pasted image (plan E19b): its bytes go to a file in `folder` and
 * the renderer gets a token, as for a picked file. Null when over the limit.
 */
export function stageBytes(
  bytes: Uint8Array,
  mimeType: string,
  folder: string,
  staging: AttachmentStaging = attachmentStaging,
  now = new Date(),
  maxSize = STAGE_MAX_SIZE
): PickedFile | null {
  if (bytes.byteLength === 0 || bytes.byteLength > maxSize) return null
  const extension = mimeType === 'image/jpeg' ? 'jpg' : (mimeType.split('/')[1] ?? 'png').replace(/[^a-z0-9]/gi, '') || 'png'
  const name = `imagem-colada-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.${extension}`
  mkdirSync(folder, { recursive: true })
  const filePath = join(folder, `${randomUUID()}-${name}`)
  writeFileSync(filePath, bytes)
  return picked(staging.stage({ path: filePath, name, size: bytes.byteLength, mimeType }))
}
