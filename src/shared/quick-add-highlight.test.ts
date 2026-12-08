import { describe, expect, it } from 'vitest'
import { tokenRanges } from './quick-add-highlight'

describe('tokenRanges (E82)', () => {
  it('marca as partes reconhecidas, juntando as vizinhas', () => {
    const input = 'Ligar amanhã às 15h p1'
    const ranges = tokenRanges(input, 'Ligar')
    expect(ranges.map(([start, end]) => input.slice(start, end))).toEqual(['amanhã às 15h p1'])
  })

  it('separa partes que têm título no meio', () => {
    const input = 'amanhã Ligar para Ana @casa'
    const ranges = tokenRanges(input, 'Ligar para Ana')
    expect(ranges.map(([start, end]) => input.slice(start, end))).toEqual(['amanhã', '@casa'])
  })

  it('sem nada reconhecido, ou se o título não bate palavra por palavra, não marca nada', () => {
    expect(tokenRanges('Comprar pão', 'Comprar pão')).toEqual([])
    expect(tokenRanges('Comprar pão', 'Outro título')).toEqual([])
  })
})
