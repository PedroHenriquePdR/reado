import { describe, expect, it } from 'vitest'
import { useTestDatabase } from '../testing/database'
import { backupFingerprint, buildBackup } from './backup-core'
import { getSqlite } from './database'
import { updateSettings } from './settings'
import { createTask } from './tasks'

useTestDatabase()

const build = (now: string) =>
  buildBackup(getSqlite(), { appVersion: '0.9.0-test', readAttachment: () => null, now: new Date(now) })

/** Plan E27b: an automatic backup is skipped when nothing changed. */
describe('impressão digital do backup (E27b)', () => {
  it('só distingue uma paleta diferente do padrão (E127)', () => {
    const fingerprint = () => backupFingerprint(build('2026-12-14T12:00:00Z'))
    const initial = fingerprint()
    updateSettings({ themePalette: 'reado' })
    expect(fingerprint()).toBe(initial)
    updateSettings({ themePalette: 'kale' })
    expect(fingerprint()).not.toBe(initial)
    updateSettings({ themePalette: 'reado' })
    expect(fingerprint()).toBe(initial)
  })

  it('a hora do backup não conta; uma tarefa nova conta', () => {
    const first = backupFingerprint(build('2026-12-06T10:00:00Z'))
    expect(backupFingerprint(build('2026-12-06T16:00:00Z'))).toBe(first)
    // Settings of this machine are not data: switching the backup on is no change.
    updateSettings({ autoBackup: true, backupFolder: '/tmp/backups', backupKeep: 7 })
    expect(backupFingerprint(build('2026-12-06T16:00:00Z'))).toBe(first)
    createTask({ content: 'Tarefa nova', projectId: null })
    expect(backupFingerprint(build('2026-12-06T16:00:00Z'))).not.toBe(first)
  })
})
