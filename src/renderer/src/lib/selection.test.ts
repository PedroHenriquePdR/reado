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

it('E133: acrescenta só os novos IDs sem percorrer a seleção para cada linha', () => {
  // Count array reads instead of measuring the speed of the host.
  const rows = Array.from({ length: 500 }, (_, i) => String(i))
  const original = ['fora', ...rows.slice(0, 480).reverse()]
  let reads = 0
  const selected = new Proxy(original, {
    get(target, key, receiver) {
      if (typeof key === 'string' && /^\d+$/.test(key)) reads++
      return Reflect.get(target, key, receiver)
    }
  })
  const result = selectRange(rows, selected, '499', '0')
  expect(result).toEqual([...original, ...rows.slice(480)])
  expect(reads).toBeLessThan(original.length * 4)
})

it('E133: intervalos sobrepostos no filtro não acrescentam a mesma tarefa duas vezes', () => {
  expect(selectRange(['a', 'b', 'c', 'b', 'd'], ['c'], 'a', 'd')).toEqual(['c', 'a', 'b', 'd'])
  expect(selectRange(['b', 'c'], ['f'], 'a', 'c')).toEqual(['f', 'c'])
})
