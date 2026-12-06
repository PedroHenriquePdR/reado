import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type AppSettings } from '@shared/types'
import { changedSettings, defaultSettingsKeepingBackup } from './settings'

const current: AppSettings = {
  ...DEFAULT_SETTINGS,
  theme: 'dark',
  timeFormat: '12',
  openAtLogin: true,
  autoBackup: true,
  backupFolder: '/home/pedro/Backups ReaDo'
}

describe('preferências', () => {
  it('restaurar padrões mantém a pasta e o backup automático desta máquina', () => {
    const reset = defaultSettingsKeepingBackup(current)
    expect(reset.theme).toBe(DEFAULT_SETTINGS.theme)
    expect(reset.timeFormat).toBe(DEFAULT_SETTINGS.timeFormat)
    expect(reset.openAtLogin).toBe(DEFAULT_SETTINGS.openAtLogin)
    expect(reset.autoBackup).toBe(true)
    expect(reset.backupFolder).toBe('/home/pedro/Backups ReaDo')
  })

  it('salva só as chaves alteradas', () => {
    expect(changedSettings(current, { ...current })).toEqual({})
    expect(changedSettings(current, { ...current, theme: 'light' })).toEqual({
      theme: 'light'
    })
  })

  it('restaurar padrões não reenvia o backup quando ele não muda', () => {
    const patch = changedSettings(current, defaultSettingsKeepingBackup(current))
    expect(patch).toEqual({ theme: 'system', timeFormat: '24', openAtLogin: false })
    expect('autoBackup' in patch).toBe(false)
    expect('backupFolder' in patch).toBe(false)
  })
})

describe('preferências de produtividade (E26)', () => {
  it('os períodos de férias nunca saem do renderer, e listas iguais não contam como mudança', () => {
    const current = { ...DEFAULT_SETTINGS, vacationPeriods: [{ start: '2026-12-01', end: null }] }
    const reset = defaultSettingsKeepingBackup(current)
    expect(reset.vacationPeriods).toEqual(current.vacationPeriods)
    const changes = changedSettings(current, { ...reset, daysOff: [6, 7], dailyGoal: 3 })
    expect(changes).toEqual({ dailyGoal: 3 })
    expect(changedSettings(current, { ...current, vacationPeriods: [] })).toEqual({})
  })
})
