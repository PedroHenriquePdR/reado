import { describe, expect, it } from 'vitest'
import { DEFAULT_QUICK_ADD_SHORTCUT, registerShortcuts } from './shortcuts'

/** A fake globalShortcut: `taken` keys belong to another app; `bad` ones throw. */
function fake(taken: string[] = [], bad: string[] = []) {
  const registered: string[] = []
  return {
    registered,
    register: (accelerator: string): boolean => {
      if (bad.includes(accelerator)) throw new Error('invalid accelerator')
      if (taken.includes(accelerator) || registered.includes(accelerator)) return false
      registered.push(accelerator)
      return true
    }
  }
}

const handlers = { quickAdd: () => undefined, showApp: () => undefined }

describe('atalhos globais (E27a)', () => {
  it('registra o atalho escolhido de cada ação', () => {
    const shortcuts = fake()
    expect(registerShortcuts({ quickAdd: 'Control+Alt+A', showApp: 'Control+Alt+T' }, shortcuts.register, handlers)).toEqual({
      quickAdd: 'Control+Alt+A',
      showApp: 'Control+Alt+T',
      errors: {}
    })
  })

  it('o padrão ocupado cai no alternativo; um escolhido ocupado vira erro', () => {
    expect(registerShortcuts({ quickAdd: DEFAULT_QUICK_ADD_SHORTCUT, showApp: null }, fake(['Control+Space']).register, handlers)).toEqual({
      quickAdd: 'Control+Shift+Space',
      showApp: null,
      errors: {}
    })
    expect(registerShortcuts({ quickAdd: 'Control+Alt+A', showApp: null }, fake(['Control+Alt+A']).register, handlers)).toEqual({
      quickAdd: null,
      showApp: null,
      errors: { quickAdd: 'taken' }
    })
  })

  it('atalho inválido e o mesmo atalho para as duas ações', () => {
    expect(registerShortcuts({ quickAdd: null, showApp: 'Control+Nada' }, fake([], ['Control+Nada']).register, handlers).errors).toEqual({
      showApp: 'invalid'
    })
    expect(
      registerShortcuts({ quickAdd: 'Control+Alt+A', showApp: 'Control+Alt+A' }, fake().register, handlers)
    ).toEqual({ quickAdd: 'Control+Alt+A', showApp: null, errors: { showApp: 'conflict' } })
  })
})
