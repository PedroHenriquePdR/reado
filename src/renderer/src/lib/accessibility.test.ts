import { describe, expect, it } from 'vitest'
import { contrastRatio, meetsWcagAA } from './accessibility'
import { SHORTCUT_GROUPS } from './shortcuts'

describe('atalhos de teclado', () => {
  it('possui grupos e descrições não vazias', () => {
    expect(SHORTCUT_GROUPS.length).toBeGreaterThanOrEqual(4)
    for (const group of SHORTCUT_GROUPS) {
      expect(group.title.length).toBeGreaterThan(0)
      for (const item of group.items) {
        expect(item.description.length).toBeGreaterThan(0)
        expect(item.keys.length).toBeGreaterThan(0)
      }
    }
  })

  it('não repete a mesma combinação dentro de um grupo', () => {
    for (const group of SHORTCUT_GROUPS) {
      const combos = group.items.map((item) => item.keys.join('+').toLowerCase())
      expect(new Set(combos).size).toBe(combos.length)
    }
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
