import { describe, expect, it } from 'vitest'
import { wouldCreateCycle } from './tree'

function parents(map: Record<string, string | null>): (id: string) => string | null {
  return (id) => map[id] ?? null
}

describe('wouldCreateCycle', () => {
  // a → b → c (c is a grandchild of a)
  const chain = parents({ a: null, b: 'a', c: 'b', d: null })

  it('recusa tornar a tarefa filha dela mesma', () => {
    expect(wouldCreateCycle('a', 'a', chain)).toBe(true)
  })

  it('recusa tornar a tarefa filha de uma descendente', () => {
    expect(wouldCreateCycle('a', 'b', chain)).toBe(true)
    expect(wouldCreateCycle('a', 'c', chain)).toBe(true)
  })

  it('aceita pais que não são descendentes', () => {
    expect(wouldCreateCycle('c', 'a', chain)).toBe(false)
    expect(wouldCreateCycle('d', 'c', chain)).toBe(false)
    expect(wouldCreateCycle('b', 'd', chain)).toBe(false)
  })

  it('termina e recusa quando a cadeia de ancestrais já tem ciclo', () => {
    const broken = parents({ x: 'y', y: 'x', z: null })
    expect(wouldCreateCycle('z', 'x', broken)).toBe(true)
  })

  it('aceita pai cuja cadeia termina em um id desconhecido', () => {
    expect(wouldCreateCycle('a', 'orfa', parents({ orfa: 'sumiu' }))).toBe(false)
  })
})
