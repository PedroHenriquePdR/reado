import { writeFileSync } from 'node:fs'
import { BackupBuilder } from '../src/shared/testing/backup-builder'

/**
 * Backups that the E2E suite imports through the CLI. All of them are
 * legacy files (format 1, as written before v0.4.0) on purpose: the app must
 * keep reading them. The rows come from the shared backup builder (E37g).
 */

/** Backup of v0.2.0 used to exercise incremental merge, label remapping and idempotency. */
export function writeMergeBackup(filePath: string): void {
  const backup = new BackupBuilder()
    .project('merge-project', 'Projeto Mesclado', { color: 'blue', child_order: 100 })
    .label('merge-label-existing', 'etiqueta-existente', { color: 'red', label_order: 100 })
    .label('merge-label-new', 'etiqueta-nova', { color: 'green', label_order: 101 })
    .task('merge-task', 'Tarefa mesclada', { project_id: 'merge-project', priority: 2, child_order: 100 })
    .taskLabel('merge-task', 'merge-label-existing')
    .taskLabel('merge-task', 'merge-label-new')
  writeFileSync(filePath, backup.toJSON({ format: 1, appVersion: '0.2.0' }), 'utf8')
}

/**
 * Backup of v0.3.0, when a task created without a priority was saved as P1
 * (exercises the P1 review assistant).
 */
export function writeLegacyP1Backup(filePath: string): void {
  const backup = new BackupBuilder()
    .task('p1-old-a', 'P1 antiga A', { priority: 1 })
    .task('p1-on-purpose', 'P1 de propósito', { priority: 1 })
    .task('p4-old', 'P4 antiga', { priority: 4 })
  writeFileSync(filePath, backup.toJSON({ format: 1 }), 'utf8')
}

/** Backup with a task whose stored recurrence is not a valid rule (E8f). */
export function writeInvalidRecurrenceBackup(filePath: string): void {
  const backup = new BackupBuilder().task('bad-rule', 'Regra quebrada', {
    is_recurring: 1,
    recurrence: 'FREQ=QUANDO_DER',
    due_date: '2026-12-10'
  })
  writeFileSync(filePath, backup.toJSON({ format: 1 }), 'utf8')
}
