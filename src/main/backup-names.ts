/**
 * File names of automatic backups. Kept pure (no Electron/fs) so the rotation
 * rule can be unit tested.
 *
 * Automatic backups carry a full timestamp, e.g.
 * `ReaDo-backup-2026-12-04T23-25-01-123Z.json`. Manual backups default to
 * `ReaDo-backup-2026-12-04.json` and may live in the same folder, so rotation
 * must never match them (older versions deleted them).
 */

const AUTOMATIC_BACKUP_NAME =
  /^ReaDo-backup-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.json$/

export function automaticBackupFileName(date = new Date()): string {
  return `ReaDo-backup-${date.toISOString().replace(/[:.]/g, '-')}.json`
}

export function isAutomaticBackupName(name: string): boolean {
  return AUTOMATIC_BACKUP_NAME.test(name)
}

/** Names to delete so that only the newest `keep` automatic backups remain. */
export function automaticBackupsToPrune(
  files: Array<{ name: string; mtime: number }>,
  keep: number
): string[] {
  return files
    .filter((file) => isAutomaticBackupName(file.name))
    .sort((a, b) => b.mtime - a.mtime)
    .slice(Math.max(0, keep))
    .map((file) => file.name)
}
