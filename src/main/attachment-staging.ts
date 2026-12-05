import { randomUUID } from 'node:crypto'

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
