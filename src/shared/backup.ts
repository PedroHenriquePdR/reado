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
  warnings: RecoveryWarnings
}

export interface MergedBackup extends RecoveredBackup {
  summary: BackupMergeSummary
}

export function describeRecoveryWarnings(warnings: RecoveryWarnings | BackupWarnings, t: Translator): string {
  const { sourceOmissions, missingAttachments, ignoredColumns } = warnings
  const safety = 'safety' in warnings ? warnings.safety : null
  const messages: string[] = []
  if (sourceOmissions) messages.push(t('preferences.backups.sourceOmissions', { count: sourceOmissions }))
  if (missingAttachments) messages.push(t('preferences.backups.missingAttachments', { count: missingAttachments }))
  if (ignoredColumns) messages.push(t('preferences.backups.ignoredColumns', { count: ignoredColumns }))
  if (safety?.kind === 'failed') messages.push(t('preferences.backups.noSafety'))
  if (safety?.kind === 'partial') messages.push(t('preferences.backups.partialSafety', { count: safety.count }))
  return messages.join(' ')
}

export function recoveryNotice(result: RecoveredBackup | MergedBackup, t: Translator) {
  const warnings = describeRecoveryWarnings(result.warnings, t)
  const summary = 'summary' in result
    ? t('preferencesDialog.mergedSummary', {
        tasks: result.summary.tasks, projects: result.summary.projects,
        labels: result.summary.labels, focusSessions: result.summary.focusSessions, skipped: result.summary.skipped
      })
    : t(warnings ? 'preferences.backups.importWarning' : 'preferencesDialog.imported')
  return { message: warnings ? summary + ' ' + warnings : summary, hasWarnings: Boolean(warnings) }
}

export type RecoveryMode = 'restore' | 'merge'

export interface RecoveryKey {
  id: string
  mode: RecoveryMode
}

export interface BackupPreview extends BackupInspection, RecoveryKey {
  runningFocus: boolean
  localOmissions: number
  safetyUnavailable: boolean
}

export type RecoveryArea =
  | 'projects' | 'sections' | 'labels' | 'filters' | 'templates' | 'tasks' | 'task_labels'
  | 'comments' | 'attachments' | 'reminders' | 'task_completions' | 'focus_sessions' | 'settings' | 'external_refs'
  | 'change_log' | 'activity_log'

export interface RecoveryDifference {
  area: RecoveryArea
  /** Rows in the file, including those that will be skipped. */
  source: number
  /** Final effect on local rows, including backfills from older versions. */
  added: number
  kept: number
  replaced: number
  removed: number
  /** Decisions on incoming rows. Reused labels are never counted as skipped. */
  reused: number
  skipped: number
}

export interface BackupInspection {
  mode: RecoveryMode
  formatVersion: number
  schemaVersion: number
  appVersion: string | null
  exportedAt: string | null
  differences: RecoveryDifference[]
  files: { verified: number; empty: number; bytes: number }
  warnings: BackupWarnings
  /** CLI and toast count skipped items only, excluding settings and external references. */
  summary: BackupMergeSummary | null
}
