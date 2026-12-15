import { describe, expect, it } from 'vitest'
import { childOrderForDrop, dayOrderForDrop, orderAfterDrop } from './reorder'

const tasks = [
  { id: 'a', childOrder: 1 },
  { id: 'b', childOrder: 2 },
  { id: 'c', childOrder: 3 }
]

describe('ordem fracionária de tarefas', () => {
  it('move para o início sem renumerar a lista', () => {
    expect(childOrderForDrop(tasks, 'c', 'a')).toBe(0)
  })

  it('move para o fim sem renumerar a lista', () => {
    expect(childOrderForDrop(tasks, 'a', 'c')).toBe(4)
  })

  it('insere depois do alvo ao arrastar para baixo', () => {
    expect(childOrderForDrop(tasks, 'a', 'b')).toBe(2.5)
  })

  it('insere antes do alvo ao arrastar para cima', () => {
    expect(childOrderForDrop(tasks, 'b', 'a')).toBe(0)
  })

  it('anexa ao final quando não há alvo', () => {
    expect(childOrderForDrop(tasks, 'a', null)).toBe(4)
  })

  it('pede rebalanceamento quando não há espaço fracionário', () => {
    const tight = [
      { id: 'a', childOrder: 1 },
      { id: 'b', childOrder: 1.0000000000000002 }
    ]
    expect(childOrderForDrop(tight, 'c', 'b')).toBeNull()
  })
})

describe('ordem manual de uma coluna ou de seções (E114)', () => {
  const ids = tasks.map((task) => task.id)

  it('usa a posição do destino antes de remover a origem', () => {
    expect(orderAfterDrop(ids, 'a', 'c')).toEqual(['b', 'c', 'a'])
    expect(orderAfterDrop(ids, 'b', 'a')).toEqual(['b', 'a', 'c'])
    expect(orderAfterDrop(ids, 'b', null)).toEqual(['a', 'c', 'b'])
    expect(ids).toEqual(['a', 'b', 'c'])
  })

  it('ignora origem ou alvo fora do conjunto e queda sem mudança', () => {
    expect(orderAfterDrop(ids, 'x', 'c')).toBeNull()
    expect(orderAfterDrop(ids, 'b', 'x')).toBeNull()
    expect(orderAfterDrop(ids, 'c', null)).toBeNull()
    expect(orderAfterDrop(ids, 'b', 'b')).toBeNull()
  })

  it('ordem do dia contém apenas as raízes, sem campos do projeto', () => {
    expect(dayOrderForDrop(tasks, 'b', 'c')).toEqual({
      items: [{ id: 'a', dayOrder: 1 }, { id: 'c', dayOrder: 2 }, { id: 'b', dayOrder: 3 }]
    })
    expect(dayOrderForDrop(tasks, 'c', null)).toBeNull()
  })
})

describe('E133: ordem do dia por diferença', () => {
  it('troca duas tarefas em 500 sem enviar as outras 498', () => {
    const rows = Array.from({ length: 500 }, (_, index) => ({ id: String(index), dayOrder: index + 1 }))
    const result = dayOrderForDrop(rows, '298', '299')
    expect(result?.items).toHaveLength(2)
    expect(result?.items).toEqual([{ id: '299', dayOrder: 299 }, { id: '298', dayOrder: 300 }])
  })

  it('numera também os lugares sem ordem e os repetidos, mantendo os corretos', () => {
    const rows = [1, null, 4, 4, 5].map((dayOrder, i) => ({ id: String(i), dayOrder }))
    expect(dayOrderForDrop(rows, '3', '2')?.items).toEqual([
      { id: '1', dayOrder: 2 }, { id: '3', dayOrder: 3 }
    ])
  })
})
