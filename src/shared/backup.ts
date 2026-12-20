import type { Translator } from './i18n'
import type { BackupMergeSummary } from './types'

/** Only these categories and counts cross the bridge. No OS error text. */
export type BackupWriteIssue = { kind: 'diskFull' | 'accessDenied' | 'writeFailed' | 'partialOverwrite' | 'reservedName' }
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

/** Do not let arbitrary input (e.g. an unknown column's name) reach logs or IPC. */
export interface BackupWarnings {
  sourceOmissions: number
  missingAttachments: number
  ignoredColumns: number
}

export type BackupSafety = { kind: 'complete' | 'failed' } | { kind: 'partial'; count: number }

export interface RecoveryWarnings extends BackupWarnings {
  safety: BackupSafety
}

export interface RecoveredBackup {
  imported: true
  path: string
  warnings: RecoveryWarnings
}

export interface MergedBackup extends RecoveredBackup {
  summary: BackupMergeSummary
}

export type RecoveryResult<T extends RecoveredBackup = RecoveredBackup> =
  | T
  | { imported: false; path: null }

export function describeRecoveryWarnings(warnings: RecoveryWarnings, t: Translator): string {
  const { sourceOmissions, missingAttachments, ignoredColumns, safety } = warnings
  const messages: string[] = []
  if (sourceOmissions) messages.push(t('preferences.backups.sourceOmissions', { count: sourceOmissions }))
  if (missingAttachments) messages.push(t('preferences.backups.missingAttachments', { count: missingAttachments }))
  if (ignoredColumns) messages.push(t('preferences.backups.ignoredColumns', { count: ignoredColumns }))
  if (safety.kind === 'failed') messages.push(t('preferences.backups.noSafety'))
  if (safety.kind === 'partial') messages.push(t('preferences.backups.partialSafety', { count: safety.count }))
  return messages.join(' ')
}

export function recoveryNotice(result: RecoveredBackup | MergedBackup, t: Translator) {
  const warnings = describeRecoveryWarnings(result.warnings, t)
  const summary = 'summary' in result
    ? t('preferencesDialog.mergedSummary', {
        tasks: result.summary.tasks, projects: result.summary.projects,
        labels: result.summary.labels, skipped: result.summary.skipped
      })
    : t(warnings ? 'preferences.backups.importWarning' : 'preferencesDialog.imported')
  return { message: warnings ? summary + ' ' + warnings : summary, hasWarnings: Boolean(warnings) }
}
