import { describe, expect, it } from 'vitest'
import { useTestDatabase } from '../testing/database'
import { getSetting, getSettings, updateSettings } from './settings'
import { DEFAULT_QUICK_ADD_BAR } from '@shared/quick-add-actions'

useTestDatabase()

/** Plan E50: the original's general preferences, with today's behaviour as defaults. */
describe('preferências gerais (E50)', () => {
  it('grava a ordem da Adição rápida e distingue uma barra vazia (E101)', () => {
    updateSettings({ quickAddBar: ['labels', 'date'] })
    expect(getSettings().quickAddBar).toEqual(['labels', 'date'])
    updateSettings({ quickAddBar: [] })
    expect(getSettings().quickAddBar).toEqual([])
  })

  it('usa o padrão da Adição rápida quando a chave não existe (E101)', () => {
    expect(getSetting('quickAddBar')).toBeNull()
    expect(getSettings().quickAddBar).toEqual(DEFAULT_QUICK_ADD_BAR)
  })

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
