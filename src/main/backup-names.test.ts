import { describe, expect, it } from 'vitest'
import {
  autoBackupDelay,
  automaticBackupFileName,
  automaticBackupsToPrune,
  isAutomaticBackupName
} from './backup-names'

describe('nomes de backup automático', () => {
  it('gera o nome com carimbo de data e hora completo', () => {
    const name = automaticBackupFileName(new Date('2026-12-04T23:25:01.123Z'))
    expect(name).toBe('ReaDo-backup-2026-12-04T23-25-01-123Z.json')
    expect(isAutomaticBackupName(name)).toBe(true)
  })

  it('não reconhece o nome padrão do backup manual nem outros arquivos', () => {
    expect(isAutomaticBackupName('ReaDo-backup-2026-12-04.json')).toBe(false)
    expect(isAutomaticBackupName('ReaDo-backup-meu.json')).toBe(false)
    expect(isAutomaticBackupName('ReaDo-backup-2026-12-04T23-25-01-123Z.json.tmp')).toBe(false)
    expect(isAutomaticBackupName('notas.json')).toBe(false)
  })

  it('poda só os automáticos mais antigos e preserva os manuais', () => {
    const files = [
      { name: 'ReaDo-backup-2026-12-01.json', mtime: 1 }, // manual, o mais antigo
      { name: 'ReaDo-backup-2026-12-02T10-00-00-000Z.json', mtime: 2 },
      { name: 'ReaDo-backup-2026-12-03T10-00-00-000Z.json', mtime: 3 },
      { name: 'ReaDo-backup-2026-12-04T10-00-00-000Z.json', mtime: 4 }
    ]
    expect(automaticBackupsToPrune(files, 2)).toEqual([
      'ReaDo-backup-2026-12-02T10-00-00-000Z.json'
    ])
    expect(automaticBackupsToPrune(files, 30)).toEqual([])
  })
})

describe('agenda do backup automático (E27b)', () => {
  const HOUR = 3_600_000
  const now = Date.UTC(2026, 11, 6, 12)
  it('sem backup ainda: logo depois de abrir; senão, quando vencer o intervalo', () => {
    expect(autoBackupDelay(null, now, 24)).toBe(5_000)
    expect(autoBackupDelay(now - 2 * HOUR, now, 6)).toBe(4 * HOUR)
    expect(autoBackupDelay(now - 2 * HOUR, now, 24)).toBe(22 * HOUR)
    // Overdue: soon after opening, not at once.
    expect(autoBackupDelay(now - 30 * HOUR, now, 24)).toBe(5_000)
  })
})
