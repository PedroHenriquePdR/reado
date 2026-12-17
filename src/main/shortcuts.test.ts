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
      fallback: true,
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

describe('atalhos em disputa (E154)', () => {
  it.each(['Control+Shift+Space', 'Shift+Control+Space', 'Control+Shift+space'])(
    'se o padrão está ocupado, reserva a alternativa para Mostrar (%s)', showApp => {
      const shortcuts = fake(['Control+Space'])
      expect(registerShortcuts({ quickAdd: DEFAULT_QUICK_ADD_SHORTCUT, showApp }, shortcuts.register, handlers))
        .toEqual({ quickAdd: null, showApp, errors: { quickAdd: 'taken' } })
      expect(shortcuts.registered).toEqual([showApp])
    }
  )

  it.each(['Alt+Control+D', 'Control+Alt+d'])('detecta o mesmo atalho escrito como %s', showApp => {
    const shortcuts = fake()
    const quickAdd = 'Control+Alt+D'
    expect(registerShortcuts({ quickAdd, showApp }, shortcuts.register, handlers))
      .toEqual({ quickAdd, showApp: null, errors: { showApp: 'conflict' } })
    expect(shortcuts.registered).toEqual([quickAdd])
  })

  it('reconhece o padrão ocupado com o nome da tecla em minúsculas', () => {
    const quickAdd = 'Control+space'
    const shortcuts = fake([quickAdd])
    expect(registerShortcuts({ quickAdd, showApp: null }, shortcuts.register, handlers))
      .toEqual({ quickAdd: 'Control+Shift+Space', showApp: null, fallback: true, errors: {} })
    expect(shortcuts.registered).toEqual(['Control+Shift+Space'])
  })

  it('mantém a alternativa disponível se a outra ação usa mais um modificador', () => {
    const shortcuts = fake(['Control+Space'])
    const showApp = 'Control+Shift+Alt+Space'
    expect(registerShortcuts({ quickAdd: DEFAULT_QUICK_ADD_SHORTCUT, showApp }, shortcuts.register, handlers))
      .toEqual({ quickAdd: 'Control+Shift+Space', showApp, fallback: true, errors: {} })
  })
})
