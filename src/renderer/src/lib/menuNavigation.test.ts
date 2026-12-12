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

  it('submenu ao lado; vira para a esquerda sem espaço', () => {
    const item = { x: 300, y: 200, width: 200, height: 30 }
    expect(computePosition(item, size, viewport, 'right-start')).toEqual({ top: 195, left: 498 })
    const nearEdge = { x: 700, y: 200, width: 200, height: 30 }
    expect(computePosition(nearEdge, size, viewport, 'right-start').left).toBe(502)
  })
})
