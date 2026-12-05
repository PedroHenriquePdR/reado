import { describe, expect, it } from 'vitest'
import {
  COLOR_IDS,
  COLOR_NAMES,
  COLOR_VALUES,
  LEGACY_COLOR_ALIASES,
  OFFICIAL_COLORS,
  PICKER_COLORS,
  canonicalColor,
  colorToken,
  isColorName,
  paletteDeclarations
} from './palette'
import { mapTodoistColor } from './todoist-import'

describe('paleta oficial (E39)', () => {
  it('tem as 20 cores do original, na mesma ordem, com ids 30–49', () => {
    expect(OFFICIAL_COLORS).toHaveLength(20)
    expect(OFFICIAL_COLORS[0]).toBe('berry_red')
    expect(OFFICIAL_COLORS[19]).toBe('taupe')
    expect(COLOR_IDS.berry_red).toBe(30)
    expect(COLOR_IDS.charcoal).toBe(47)
    expect(COLOR_IDS.taupe).toBe(49)
    expect(PICKER_COLORS).toEqual(OFFICIAL_COLORS)
  })

  it('cada cor tem tint e fill válidos nos dois temas', () => {
    for (const theme of ['light', 'dark'] as const) {
      for (const name of OFFICIAL_COLORS) {
        expect(COLOR_VALUES[theme][name].tint, `${theme} ${name}`).toMatch(/^#[0-9a-f]{6}$/)
        expect(COLOR_VALUES[theme][name].fill, `${theme} ${name}`).toMatch(/^#[0-9a-f]{6}$/)
      }
    }
  })

  it('nomes antigos continuam válidos e viram a cor oficial', () => {
    expect(canonicalColor('olive')).toBe('olive_green')
    expect(canonicalColor('mint')).toBe('mint_green')
    expect(canonicalColor('sky')).toBe('sky_blue')
    expect(canonicalColor('purple')).toBe('grape')
    expect(canonicalColor('pink')).toBe('salmon')
    expect(canonicalColor('peach')).toBe('orange')
    for (const legacy of Object.keys(LEGACY_COLOR_ALIASES)) {
      expect(isColorName(legacy)).toBe(true)
      expect(COLOR_NAMES).toContain(legacy)
    }
    expect(canonicalColor('lime_green')).toBe('lime_green')
    expect(canonicalColor(null)).toBe('charcoal')
    expect(canonicalColor('fúcsia')).toBe('charcoal')
    expect(isColorName('fúcsia')).toBe(false)
  })

  it('gera os tokens de cor de cada tema', () => {
    expect(colorToken('berry_red')).toBe('--color-berry-red')
    expect(colorToken('berry_red', 'fill')).toBe('--color-berry-red-fill')
    const dark = paletteDeclarations('dark')
    for (const name of OFFICIAL_COLORS) expect(dark).toContain(`${colorToken(name)}: `)
    expect(dark).toContain('--color-grape: #8758ce;')
    expect(paletteDeclarations('light')).toContain('--color-grape: #692ec2;')
  })
})

describe('cores da importação do Todoist (E39c)', () => {
  it('as 20 cores oficiais chegam sem perda', () => {
    for (const name of OFFICIAL_COLORS) expect(mapTodoistColor(name)).toBe(name)
  })

  it('aceita ids numéricos, grafias variadas e nomes antigos', () => {
    expect(mapTodoistColor(30)).toBe('berry_red')
    expect(mapTodoistColor('35')).toBe('lime_green')
    expect(mapTodoistColor(49)).toBe('taupe')
    expect(mapTodoistColor(50)).toBe('charcoal')
    expect(mapTodoistColor('Berry Red')).toBe('berry_red')
    expect(mapTodoistColor('light-blue')).toBe('light_blue')
    expect(mapTodoistColor('gray')).toBe('grey')
    expect(mapTodoistColor('mint')).toBe('mint_green')
    expect(mapTodoistColor('roxo')).toBe('charcoal')
    expect(mapTodoistColor(undefined)).toBe('charcoal')
  })
})
