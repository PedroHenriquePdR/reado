import { describe, expect, it } from 'vitest'
import { useTestDatabase } from '../testing/database'
import { getSettings, updateSettings } from './settings'

useTestDatabase()

/** Plan E50: the original's general preferences, with today's behaviour as defaults. */
describe('preferências gerais (E50)', () => {
  it('padrões: d/m, segunda, sábado, Hoje, barra lateral inteira com contagens, som ligado', () => {
    expect(getSettings()).toMatchObject({
      dateFormat: 'dmy',
      nextWeekDay: 1,
      weekendStartDay: 6,
      startPage: 'today',
      sidebarHidden: [],
      sidebarCounts: true,
      completedSound: true
    })
  })

  it('valores inválidos voltam ao padrão', () => {
    updateSettings({ dateFormat: 'ymd', nextWeekDay: 9, startPage: 'xyz', sidebarHidden: ['today', 'nada'] } as never)
    expect(getSettings()).toMatchObject({ dateFormat: 'dmy', nextWeekDay: 1, startPage: 'today', sidebarHidden: ['today'] })
  })
})
