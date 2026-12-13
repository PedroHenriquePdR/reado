import { lstatSync, statSync, unlinkSync } from 'node:fs'
import { basename, dirname, isAbsolute, resolve } from 'node:path'
import type Database from 'better-sqlite3'
import { parseStoredHistoryPayload, type CommentHistoryPayload } from '../history-payload'

type Connection = Database.Database
type Pending = { attachment_id: string; file_path: string; removed_at: string }
export const DELETED_ATTACHMENT_DAYS = 30

// Be conservative on case-insensitive volumes and decomposed file names.
const pathKey = (path: string) => resolve(path).normalize('NFC').toLowerCase()

/** Only direct children of the private folder, with names produced by
 * storeAttachments or the backup writer. Older restores used the raw id. */
export function managedAttachment(directory: string, path: string, id: string): boolean {
  if (!isAbsolute(path) || resolve(path) !== path) return false
  const parent = dirname(path)
  if (parent !== resolve(directory)) {
    if (pathKey(parent) !== pathKey(directory)) return false
    // Case or Unicode spelling may vary after reopening the same profile.
    // A matching name alone isn't proof on a case-sensitive volume.
    try {
      const stored = lstatSync(parent, { bigint: true })
      const root = lstatSync(directory, { bigint: true })
      if (!root.isDirectory() || !stored.isDirectory() || root.dev !== stored.dev || root.ino !== stored.ino) return false
    } catch {
      return false
    }
  }
  const name = basename(path)
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}-/i.test(name) ||
    (Boolean(id) && name.startsWith(id + '-'))
}

/** A name can refer to the same file through a link or a short Windows path.
 * Any unreadable reference inside the folder defers this round of cleanup. */
export function protectedAttachments(directory: string, paths: Iterable<string>): (path: string) => boolean {
  const names = new Set<string>()
  const files = new Set<string>()
  const root = pathKey(directory)
  let uncertain = false
  function identity(path: string): string | undefined {
    if (pathKey(dirname(path)) !== root) return
    try {
      const stat = statSync(path, { bigint: true, throwIfNoEntry: false })
      if (stat) return stat.dev + ':' + stat.ino
    } catch {
      uncertain = true
    }
    return
  }
  for (const path of paths) {
    names.add(pathKey(path))
    const id = identity(path)
    if (id) files.add(id)
  }
  return (path) => {
    if (uncertain || names.has(pathKey(path))) return true
    const id = files.size ? identity(path) : undefined
    return uncertain || Boolean(id && files.has(id))
  }
}

/** A legacy absolute path must never make the app read through a link or
 * outside the private directory, including when exporting a backup. */
export function readableAttachment(directory: string, path: string, id: string): boolean {
  return managedAttachment(directory, path, id) &&
    lstatSync(directory, { throwIfNoEntry: false })?.isDirectory() === true &&
    lstatSync(path, { throwIfNoEntry: false })?.isFile() === true
}

export function retainAttachment(connection: Connection, id: string, path: string, at: string): void {
  connection.prepare(`
    INSERT INTO attachment_retention (file_path, attachment_id, removed_at) VALUES (?, ?, ?)
    ON CONFLICT(file_path) DO UPDATE SET attachment_id = excluded.attachment_id, removed_at = excluded.removed_at
    WHERE excluded.removed_at > attachment_retention.removed_at
  `).run(path, id, at)
}

function visitHistory(connection: Connection, visit: (item: CommentHistoryPayload) => void, liveOnly = true): void {
  const rows = connection.prepare(`
    SELECT payload FROM change_log
    WHERE undoable = 1 AND (entity_type = 'comment' OR entity_type = 'batch')
    ${liveOnly ? "AND (undone_at IS NULL OR undone_at <> 'discarded') AND coalesce(action, '') <> 'history.invalid'" : ''}
  `).iterate() as Iterable<{ payload: string }>
  for (const { payload } of rows) {
    const entry = parseStoredHistoryPayload(payload)
    if (!entry) continue
    for (const item of entry.entity === 'batch' ? entry.items : [entry]) {
      if (item.entity === 'comment') visit(item)
    }
  }
}

/** Recover only paths known to the pre-v25 journal. It does not record
 * when an edit was redone, so the retention period starts at migration. */
export function backfillRetainedAttachments(connection: Connection): void {
  const now = new Date().toISOString()
  const detached = new Map<string, string>()
  const present = connection.prepare('SELECT 1 FROM attachments WHERE id = ? AND file_path = ?')
  visitHistory(connection, (item) => {
    for (const row of item.removedAttachments ?? []) {
      if (!present.get(row.id, row.file_path)) detached.set(row.file_path, row.id)
    }
  }, false)
  // better-sqlite3 blocks writes while the journal iterator is open.
  for (const [path, id] of detached) retainAttachment(connection, id, path, now)
}

export function reservedAttachmentIds(connection: Connection): Set<string> {
  const ids = new Set<string>()
  visitHistory(connection, (item) => {
    for (const row of item.removedAttachments ?? []) ids.add(row.id)
  })
  return ids
}

/** Queue expired comment rows in a committed transaction. No bytes may be
 * removed while an enclosing transaction could still roll back. */
export function collectAttachments(
  connection: Connection,
  directory: string,
  now: Date,
  remove: (path: string) => void = unlinkSync
): number {
  if (connection.inTransaction) return 0
  const cutoff = new Date(now.getTime() - DELETED_ATTACHMENT_DAYS * 86_400_000).toISOString()
  const expired = connection.prepare(`
    SELECT a.id, a.comment_id, a.file_path, c.deleted_at
    FROM attachments a JOIN comments c ON c.id = a.comment_id WHERE c.deleted_at < ?
  `).all(cutoff) as Array<{ id: string; comment_id: string; file_path: string; deleted_at: string }>
  if (!expired.length && !connection.prepare('SELECT 1 FROM attachment_retention WHERE removed_at < ?').get(cutoff)) {
    return 0
  }
  if (!lstatSync(directory, { throwIfNoEntry: false })?.isDirectory()) return 0
  const comments = new Set<string>()
  const protectedPaths = new Set<string>()
  visitHistory(connection, (item) => {
    comments.add(item.before.id)
    for (const row of item.removedAttachments ?? []) protectedPaths.add(row.file_path)
  })
  const dropRow = connection.prepare('DELETE FROM attachments WHERE id = ? AND file_path = ?')
  connection.transaction(() => {
    for (const row of expired) {
      if (comments.has(row.comment_id) || !managedAttachment(directory, row.file_path, row.id)) continue
      retainAttachment(connection, row.id, row.file_path, row.deleted_at)
      dropRow.run(row.id, row.file_path)
    }
  })()

  const paths = connection.prepare(`
    SELECT file_path FROM attachments UNION ALL
    SELECT file_path FROM attachment_retention WHERE removed_at >= ?
  `).pluck().iterate(cutoff) as Iterable<string>
  for (const path of paths) protectedPaths.add(path)
  const protectedPath = protectedAttachments(directory, protectedPaths)

  const pending = connection.prepare('SELECT * FROM attachment_retention WHERE removed_at < ?').all(cutoff) as Pending[]
  const finish = connection.prepare('DELETE FROM attachment_retention WHERE file_path = ?')
  let count = 0
  for (const row of pending) {
    const path = row.file_path
    if (!managedAttachment(directory, path, row.attachment_id) || protectedPath(path)) continue
    try {
      if (!lstatSync(path).isFile()) continue
      remove(path)
      count += 1
    } catch (error) {
      // Retry permission or sharing errors on the next startup.
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') continue
    }
    finish.run(path)
  }
  return count
}
