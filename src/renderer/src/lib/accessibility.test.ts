import { describe, expect, it } from 'vitest'
import { contrastRatio, meetsWcagAA } from './accessibility'
import { createTranslator } from '@shared/i18n'
import { COMMANDS } from './commands'

describe('atalhos de teclado (registro de comandos)', () => {
  const pt = createTranslator('pt-BR')

  it('todo comando tem texto em português e tecla, ou está na paleta', () => {
    expect(COMMANDS.length).toBeGreaterThanOrEqual(20)
    for (const command of COMMANDS) {
      expect(pt(command.label).length, command.id).toBeGreaterThan(0)
      expect(command.bindings.length > 0 || 'palette' in command, command.id).toBe(true)
    }
  })

  it('cobre as cinco seções da ajuda', () => {
    expect(new Set(COMMANDS.map((command) => command.group))).toEqual(
      new Set(['global', 'navigation', 'history', 'list', 'task'])
    )
  })
})

describe('contraste de tokens', () => {
  const pairs: Array<[string, string]> = [
    ['#202020', '#fafafa'],
    ['#4d4d4d', '#fafafa'],
    ['#666666', '#fafafa'],
    ['#707070', '#fafafa'],
    ['#c53727', '#ffffff'],
    ['#cf4134', '#ffffff'],
    ['#f08a80', '#282828'],
    ['#ffffff', '#c53727'],
    ['#ffffff', '#cf4134']
  ]

  it('mantém texto e botões principais em WCAG AA', () => {
    for (const [foreground, background] of pairs) {
      expect(
        meetsWcagAA(foreground, background),
        `${foreground} sobre ${background} = ${contrastRatio(foreground, background).toFixed(2)}`
      ).toBe(true)
    }
  })
})
