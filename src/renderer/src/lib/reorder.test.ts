import { describe, expect, it } from 'vitest'
import { childOrderForDrop } from './reorder'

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
