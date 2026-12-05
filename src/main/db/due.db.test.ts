import { describe, expect, it } from 'vitest'
import { localIso } from '@shared/testing/clock'
import { undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { getSqlite } from './database'
import { bulkTasks, createTask, getTask, updateTask } from './tasks'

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

describe('reagendar em lote (E12)', () => {
  it('cada tarefa vai para o dia novo com a sua hora, num passo só', () => {
    const timed = createTask({
      content: 'Com hora',
      dueDate: '2026-12-01',
      dueDatetime: localIso(2026, 12, 1, 9, 30)
    })
    const plain = createTask({ content: 'Sem hora', dueDate: '2026-11-28' })
    const steps = (getSqlite().prepare('SELECT COUNT(*) AS n FROM change_log').get() as { n: number }).n

    expect(bulkTasks({ action: 'schedule', ids: [timed.id, plain.id], dueDate: '2026-12-04' })).toMatchObject({
      count: 2
    })
    expect(getTask(timed.id)).toMatchObject({
      dueDate: '2026-12-04',
      dueDatetime: localIso(2026, 12, 4, 9, 30)
    })
    expect(getTask(plain.id)?.dueDate).toBe('2026-12-04')
    expect((getSqlite().prepare('SELECT COUNT(*) AS n FROM change_log').get() as { n: number }).n).toBe(
      steps + 1
    )

    expect(undo().action).toBe('task.schedule')
    expect([getTask(timed.id)?.dueDate, getTask(plain.id)?.dueDate]).toEqual(['2026-12-01', '2026-11-28'])
  })
})
