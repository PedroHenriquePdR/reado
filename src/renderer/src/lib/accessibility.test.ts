import { describe, expect, it } from 'vitest'
import { contrastRatio, meetsWcagAA } from './accessibility'
import { createTranslator } from '@shared/i18n'
import { COLOR_VALUES, OFFICIAL_COLORS } from '@shared/palette'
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
    ['#ffffff', '#cf4134'],
    // Surfaces and due-date tones taken from the original (E39).
    ['#6b6b6b', '#fcfaf8'],
    ['#6b6b6b', '#f2efed'],
    ['#c53727', '#ffefe5'],
    ['#a0a0a0', '#322f2a'],
    ['#f08a80', '#472525'],
    ['#d1453b', '#ffffff'],
    ['#058527', '#ffffff'],
    ['#ad6200', '#ffffff'],
    ['#692ec2', '#ffffff'],
    ['#ff7066', '#282828'],
    ['#25b84c', '#282828'],
    ['#ff9a14', '#282828'],
    ['#a970ff', '#282828']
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

describe('contraste da paleta de cores (E39)', () => {
  // The original keeps these few tints under 3:1; the test pins them so a
  // palette change that makes it worse does not go unnoticed.
  it('ícones com o mesmo contraste do original (exceções conhecidas)', () => {
    const below = (theme: 'light' | 'dark', background: string) =>
      OFFICIAL_COLORS.filter((name) => contrastRatio(COLOR_VALUES[theme][name].tint, background) < 3)
    expect(below('light', '#ffffff')).toEqual(['olive_green', 'salmon', 'grey'])
    expect(below('dark', '#282828')).toEqual(['violet'])
  })
})
