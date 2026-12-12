import { describe, expect, it } from 'vitest'
import { DEFAULT_QUICK_ADD_BAR, moreQuickAddActions, normalizeQuickAddBar } from './quick-add-actions'

describe('ações da Adição rápida (E101)', () => {
  it('mantém a ordem válida', () => {
    expect(normalizeQuickAddBar(['date', 'project'])).toEqual(['date', 'project'])
  })

  it('descarta desconhecidos e repetidos', () => {
    expect(normalizeQuickAddBar(['project', 'x', 'project', 'labels'])).toEqual(['project', 'labels'])
  })

  it('valor inválido dá o padrão', () => {
    expect(DEFAULT_QUICK_ADD_BAR).toEqual(['project', 'date', 'priority', 'attachment'])
    expect(normalizeQuickAddBar('lixo')).toEqual(DEFAULT_QUICK_ADD_BAR)
    expect(normalizeQuickAddBar(undefined)).toEqual(DEFAULT_QUICK_ADD_BAR)
  })

  it('aceita a barra vazia', () => {
    expect(normalizeQuickAddBar([])).toEqual([])
  })

  it('mais ações: o resto, na ordem do catálogo', () => {
    expect(moreQuickAddActions(['date'])).toEqual([
      'project', 'attachment', 'priority', 'reminders', 'labels', 'deadline'
    ])
  })
})
