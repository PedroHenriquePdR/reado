import { describe, expect, it } from 'vitest'
import { localIso } from '@shared/testing/clock'
import { undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { createTask, getTask, updateTask } from './tasks'

useTestDatabase()

describe('mudar a data da tarefa (E11a, E32.13)', () => {
  it('só o dia leva a hora junto e tira o texto antigo; o desfazer volta tudo', () => {
    const task = createTask({
      content: 'Dentista',
      dueDate: '2026-12-04',
      dueDatetime: localIso(2026, 12, 4, 15, 30),
      dueString: 'sexta 15h30'
    })
    expect(updateTask({ id: task.id, dueDate: '2026-12-10' })).toMatchObject({
      dueDate: '2026-12-10',
      dueDatetime: localIso(2026, 12, 10, 15, 30),
      dueString: null
    })

    undo()
    expect(getTask(task.id)).toMatchObject({
      dueDate: '2026-12-04',
      dueDatetime: localIso(2026, 12, 4, 15, 30),
      dueString: 'sexta 15h30'
    })
  })

  it('sem data limpa hora, texto e recorrência', () => {
    const task = createTask({
      content: 'Regar plantas',
      dueDate: '2026-12-04',
      dueString: 'todo dia',
      recurrence: 'FREQ=DAILY'
    })
    expect(updateTask({ id: task.id, dueDate: null })).toMatchObject({
      dueDate: null,
      dueDatetime: null,
      dueString: null,
      isRecurring: false,
      recurrence: null
    })
  })

  it('tirar só a hora mantém o dia', () => {
    const task = createTask({
      content: 'Reunião',
      dueDate: '2026-12-04',
      dueDatetime: localIso(2026, 12, 4, 9, 0)
    })
    expect(updateTask({ id: task.id, dueDatetime: null })).toMatchObject({
      dueDate: '2026-12-04',
      dueDatetime: null
    })
  })
})
