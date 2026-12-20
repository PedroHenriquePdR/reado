import type { Translator } from './i18n'

/** Only these categories and counts cross the bridge. No OS error text. */
export type BackupWriteIssue = { kind: 'diskFull' | 'accessDenied' | 'writeFailed' | 'partialOverwrite' }
export type BackupIssue = BackupWriteIssue | { kind: 'partial'; count: number }

export interface AutomaticBackupState {
  folder: string
  files: Array<{ name: string; time: number; partial: boolean }>
  issue: BackupIssue | null
  unreadable: boolean
}

export function describeBackupIssue(issue: BackupIssue, t: Translator): string {
  if (issue.kind === 'partial') return t('preferences.backups.partial', { count: issue.count })
  return t(`preferences.backups.${issue.kind}`)
}
