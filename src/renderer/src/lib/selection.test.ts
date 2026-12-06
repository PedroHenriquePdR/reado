import { describe, expect, it } from 'vitest'
import { extendSelection, selectRange } from './selection'

const ids = ['a', 'b', 'c', 'd', 'e']

describe('seleção como no original (E41b)', () => {
  it('Shift+clique seleciona o intervalo desde a âncora, nos dois sentidos', () => {
    expect(selectRange(ids, [], 'b', 'd')).toEqual(['b', 'c', 'd'])
    expect(selectRange(ids, ['e'], 'd', 'b')).toEqual(['e', 'b', 'c', 'd'])
    // Without an anchor, only the clicked task.
    expect(selectRange(ids, [], null, 'c')).toEqual(['c'])
  })

  it('Shift+↓ e Shift+↑ estendem a partir da tarefa em foco', () => {
    expect(extendSelection(ids, [], 'b', 1)).toEqual({ selected: ['b', 'c'], focus: 'c' })
    expect(extendSelection(ids, ['b', 'c'], 'c', 1)).toEqual({ selected: ['b', 'c', 'd'], focus: 'd' })
    expect(extendSelection(ids, ['c'], 'c', -1)).toEqual({ selected: ['c', 'b'], focus: 'b' })
    // At the end of the list nothing moves.
    expect(extendSelection(ids, ['e'], 'e', 1)).toEqual({ selected: ['e'], focus: 'e' })
  })
})
