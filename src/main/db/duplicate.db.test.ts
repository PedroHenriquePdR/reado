import { describe, expect, it } from 'vitest'
import { undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { createComment, listComments } from './comments'
import { getSqlite } from './database'
import { createLabel } from './labels'
import { createProject } from './projects'
import { createTask, duplicateTask, listTasks } from './tasks'

useTestDatabase()

function journalSize(): number {
  return (getSqlite().prepare('SELECT COUNT(*) AS n FROM change_log').get() as { n: number }).n
}

describe('duplicar tarefa (E11c)', () => {
  it('copia subtarefas e etiquetas logo abaixo, sem comentários, num passo só', () => {
    const project = createProject({ name: 'Projeto' })
    const label = createLabel({ name: 'casa', color: 'green' })
    const original = createTask({ content: 'Viagem', projectId: project.id, labelIds: [label.id] })
    const child = createTask({ content: 'Malas', parentId: original.id })
    createTask({ content: 'Meias', parentId: child.id })
    const below = createTask({ content: 'Depois', projectId: project.id })
    createComment({ taskId: original.id, content: 'Comentário do original' })
    const steps = journalSize()

    const copy = duplicateTask(original.id)
    expect(journalSize()).toBe(steps + 1)
    expect(copy).toMatchObject({ content: 'Viagem', projectId: project.id, labelIds: [label.id] })
    expect(copy.childOrder).toBeGreaterThan(original.childOrder)
    expect(copy.childOrder).toBeLessThan(below.childOrder)

    const tasks = listTasks()
    const copiedChild = tasks.find((task) => task.parentId === copy.id)
    expect(copiedChild?.content).toBe('Malas')
    expect(tasks.find((task) => task.parentId === copiedChild?.id)?.content).toBe('Meias')
    expect(listComments(copy.id)).toEqual([])

    undo()
    expect(listTasks().filter((task) => task.content === 'Viagem')).toHaveLength(1)
    expect(listTasks().filter((task) => task.content === 'Meias')).toHaveLength(1)
  })
})

describe('adicionar acima ou abaixo (E11e)', () => {
  it('a tarefa nova entra na posição pedida', () => {
    const first = createTask({ content: 'Primeira' })
    const second = createTask({ content: 'Segunda' })
    const between = createTask({
      content: 'No meio',
      childOrder: (first.childOrder + second.childOrder) / 2
    })
    const order = listTasks()
      .filter((task) => ['Primeira', 'No meio', 'Segunda'].includes(task.content))
      .sort((a, b) => a.childOrder - b.childOrder)
      .map((task) => task.id)
    expect(order).toEqual([first.id, between.id, second.id])
  })
})
