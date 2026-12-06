import { describe, expect, it } from 'vitest'
import { useTestDatabase } from '../testing/database'
import { MACHINE_LOCAL_SETTINGS } from './backup-core'
import { getSettings, updateSettings } from './settings'

useTestDatabase()

/** Plan E27a/b: shortcuts and the backup schedule, settings of this machine. */
describe('atalhos e agenda do backup (E27)', () => {
  it('padrões de hoje: Ctrl+Espaço, sem mostrar/ocultar, a cada 6 h, 30 cópias', () => {
    expect(getSettings()).toMatchObject({ quickAddShortcut: 'Control+Space', showAppShortcut: null, backupIntervalHours: 6, backupKeep: 30 })
  })

  it('valores inválidos voltam ao padrão; ficam fora do backup de outra máquina', () => {
    updateSettings({ quickAddShortcut: '<script>', backupIntervalHours: 5, backupKeep: 0 } as never)
    expect(getSettings()).toMatchObject({ quickAddShortcut: 'Control+Space', backupIntervalHours: 6, backupKeep: 30 })
    for (const key of ['quickAddShortcut', 'showAppShortcut', 'backupIntervalHours', 'backupKeep']) {
      expect(MACHINE_LOCAL_SETTINGS).toContain(key)
    }
  })
})
