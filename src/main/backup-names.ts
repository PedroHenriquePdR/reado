/**
 * File names of automatic backups. Kept pure (no Electron/fs) so the rotation
 * rule can be unit tested.
 *
 * Automatic backups carry a full timestamp, e.g.
 * `ReaDo-backup-2026-12-04T23-25-01-123Z.json`. Manual backups default to
 * `ReaDo-backup-2026-12-04.json` and may live in the same folder, so rotation
 * must never match them (older versions deleted them).
 */

const STAMP = /\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z(?:\.partial)?\.json/.source
const AUTOMATIC_BACKUP_NAME = new RegExp('^ReaDo-backup-' + STAMP + '$')
const PRE_IMPORT_NAME = new RegExp('^ReaDo-pre-import-' + STAMP + '$')
const RESERVED_NAME = new RegExp('^ReaDo-(?:backup|pre-import)-' + STAMP + '[. ]*$', 'i')

/** On some volumes, casing and trailing dots or spaces alias an existing
 * file. Keep rotation strict and reject these spellings only on export. */
export function isReservedBackupName(name: string): boolean {
  return RESERVED_NAME.test(name)
}

export function isPreImportBackupName(name: string): boolean {
  return PRE_IMPORT_NAME.test(name)
}

export function datedBackupName(kind: 'backup' | 'pre-import', date: Date, partial: boolean): string {
  return `ReaDo-${kind}-${date.toISOString().replace(/[:.]/g, '-')}${partial ? '.partial' : ''}.json`
}

export function automaticBackupFileName(date = new Date(), partial = false): string {
  return datedBackupName('backup', date, partial)
}

export function isAutomaticBackupName(name: string): boolean {
  return AUTOMATIC_BACKUP_NAME.test(name)
}

/** Reserve a slot for the new file even if another copy has a later mtime.
 * A run with missing attachments must never evict a complete backup. */
export function automaticBackupsToPrune(
  files: Array<{ name: string; mtime: number }>,
  keep: number,
  saved?: string
): string[] {
  return files
    .filter(({ name }) => isAutomaticBackupName(name) && name !== saved &&
      name.endsWith('.partial.json') === Boolean(saved?.endsWith('.partial.json')))
    .sort((a, b) => b.mtime - a.mtime || b.name.localeCompare(a.name))
    .slice(Math.max(0, keep - (saved ? 1 : 0)))
    .map((file) => file.name)
}

/** The first automatic backup waits this long after the app opens. */
export const AUTO_BACKUP_INITIAL_DELAY_MS = 5_000

/**
 * When the next automatic backup is due (plan E27b): the interval after the
 * newest one, or soon after opening when there is none or it is overdue.
 */
export function autoBackupDelay(lastBackupMs: number | null, nowMs: number, intervalHours: number): number {
  if (lastBackupMs === null || lastBackupMs > nowMs) return AUTO_BACKUP_INITIAL_DELAY_MS
  const due = lastBackupMs + intervalHours * 3_600_000 - nowMs
  return Math.max(AUTO_BACKUP_INITIAL_DELAY_MS, due)
}
