import { describe, expect, it } from 'vitest'
import { useTestDatabase } from '../testing/database'
import { getSqlite } from './database'
import { atomic } from './helpers'
import { createLabel, listLabels } from './labels'
import { createTask, listTasks, updateTask } from './tasks'

useTestDatabase()

function journalSize(): number {
  return (getSqlite().prepare('SELECT COUNT(*) AS n FROM change_log').get() as { n: number }).n
}

describe('escritas atômicas (E30a)', () => {
  it('falha no meio não deixa tarefa nem entrada de histórico', () => {
    const before = journalSize()
    expect(() =>
      atomic(() => {
        createTask({ content: 'Some junto com o erro' })
        throw new Error('falha no meio')
      })
    ).toThrow('falha no meio')
    expect(listTasks()).toHaveLength(0)
    expect(journalSize()).toBe(before)
  })

  it('criar tarefa com etiqueta nova é um passo de desfazer só', () => {
    const steps = (): number =>
      (getSqlite().prepare('SELECT COUNT(*) AS n FROM change_log WHERE undoable = 1').get() as {
        n: number
      }).n
    const before = steps()
    atomic(() => createTask({ content: 'Comprar pão', labelNames: ['mercado'] }))
    expect(steps()).toBe(before + 1)
    expect(listLabels().map((label) => label.name)).toEqual(['mercado'])
  })

  it('erro de validação dentro da ação desfaz o que já tinha sido gravado', () => {
    const task = createTask({ content: 'Original' })
    createLabel({ name: 'existente' })
    expect(() =>
      atomic(() => {
        updateTask({ id: task.id, content: 'Alterada' })
        updateTask({ id: task.id, parentId: task.id })
      })
    ).toThrow()
    expect(listTasks().find((item) => item.id === task.id)?.content).toBe('Original')
  })
})
