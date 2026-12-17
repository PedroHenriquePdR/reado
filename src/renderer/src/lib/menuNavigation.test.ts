import { describe, expect, it } from 'vitest'
import { moveIndex, typeaheadIndex, type NavigableItem } from './menuNavigation'
import { computePosition } from './popoverPosition'

const items: NavigableItem[] = [
  { label: 'Editar projeto' },
  { label: 'Adicionar aos favoritos' },
  { label: 'Adicionar seção', disabled: true },
  { label: 'Arquivar projeto' },
  { separator: true },
  { label: 'Excluir projeto' }
]

describe('navegação de menu (E11)', () => {
  it('setas pulam separadores e itens desabilitados e dão a volta', () => {
    expect(moveIndex(items, 0, 'ArrowDown')).toBe(1)
    expect(moveIndex(items, 1, 'ArrowDown')).toBe(3)
    expect(moveIndex(items, 3, 'ArrowDown')).toBe(5)
    expect(moveIndex(items, 5, 'ArrowDown')).toBe(0)
    expect(moveIndex(items, 0, 'ArrowUp')).toBe(5)
    expect(moveIndex(items, -1, 'ArrowDown')).toBe(0)
  })

  it('Home e End vão ao primeiro e ao último utilizáveis', () => {
    expect(moveIndex(items, 3, 'Home')).toBe(0)
    expect(moveIndex(items, 0, 'End')).toBe(5)
    expect(moveIndex([{ separator: true }, { label: 'Só' }, { separator: true }], 1, 'End')).toBe(1)
    expect(moveIndex([{ separator: true }], 0, 'ArrowDown')).toBe(-1)
  })

  it('busca por letra, sem acento, e repetir a letra passa ao próximo', () => {
    expect(typeaheadIndex(items, 0, 'a')).toBe(1)
    expect(typeaheadIndex(items, 1, 'aa')).toBe(3)
    expect(typeaheadIndex(items, 3, 'a')).toBe(1)
    expect(typeaheadIndex(items, 0, 'ex')).toBe(5)
    expect(typeaheadIndex(items, 0, 'ÉD')).toBe(0)
    expect(typeaheadIndex(items, 0, 'z')).toBe(0)
  })
})

describe('posição de popover', () => {
  const viewport = { width: 1000, height: 700 }
  const size = { width: 200, height: 150 }

  it('abaixo da âncora, alinhado ao fim ou ao início', () => {
    const anchor = { x: 500, y: 100, width: 30, height: 30 }
    expect(computePosition(anchor, size, viewport, 'bottom-end')).toEqual({ top: 134, left: 330 })
    expect(computePosition(anchor, size, viewport, 'bottom-start')).toEqual({ top: 134, left: 500 })
    // Task menu centred on the pointer, offset by the same gap on both axes.
    expect(computePosition({ x: 500, y: 130, width: 0, height: 0 }, size, viewport, 'bottom-center'))
      .toEqual({ top: 134, left: 404 })
  })

  it('sobe quando não cabe embaixo e fica dentro da janela', () => {
    const anchor = { x: 950, y: 650, width: 30, height: 30 }
    expect(computePosition(anchor, size, viewport, 'bottom-start')).toEqual({ top: 496, left: 792 })
  })

  it('E149: o seletor acompanha o centro do campo e sobe sem passar da borda', () => {
    const anchor = { x: 460, y: 160, width: 80, height: 28 }
    expect(computePosition(anchor, { width: 302, height: 351 }, viewport, 'picker')).toEqual({ left: 349, top: 189 })
    const low = { x: 8, y: 422, width: 36, height: 28 }
    expect(computePosition(low, { width: 302, height: 351 }, { width: 600, height: 480 }, 'picker'))
      .toEqual({ left: 8, top: 70 })
  })

  it('centraliza o destino sobre a linha do menu sem cruzar bordas (E149)', () => {
    const dialog = { width: 302, height: 351 }
    const item = { x: 720, y: 520, width: 272, height: 32 }
    expect(computePosition(item, dialog, { width: 1440, height: 900 }, 'menu-picker'))
      .toEqual({ top: 197, left: 705 })
    expect(computePosition({ ...item, x: 1, y: 36 }, dialog, { width: 600, height: 480 }, 'menu-picker'))
      .toEqual({ top: 40, left: 8 })
  })

  it('submenu ao lado; vira para a esquerda sem espaço', () => {
    const item = { x: 300, y: 200, width: 200, height: 30 }
    expect(computePosition(item, size, viewport, 'right-start')).toEqual({ top: 200, left: 504 })
    const nearEdge = { x: 700, y: 200, width: 200, height: 30 }
    expect(computePosition(nearEdge, size, viewport, 'right-start').left).toBe(496)
  })
})
