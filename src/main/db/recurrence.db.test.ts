import { afterEach, describe, expect, it, vi } from 'vitest'
import { localIso } from '@shared/testing/clock'
import { undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { createReminder, listReminders } from './reminders'
import { createTask, getTask, toggleTask, updateTask } from './tasks'

useTestDatabase()

/** Fixes "now" at a local wall-clock moment (Friday 4 Dec 2026, 10:00). */
function today(): void {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(localIso(2026, 12, 4, 10, 0)))
}

afterEach(() => {
  vi.useRealTimers()
})

function localClock(iso: string | null): string {
  if (!iso) return 'sem hora'
  const date = new Date(iso)
  return `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`
}

describe('concluir recorrente (E8)', () => {
  it('segunda 22h avança para a próxima segunda 22h e o desfazer volta', () => {
    today()
    const task = createTask({
      content: 'Reunião semanal',
      dueDate: '2026-12-07',
      dueDatetime: localIso(2026, 12, 7, 22, 0),
      recurrence: 'FREQ=WEEKLY;BYDAY=MO'
    })
    const advanced = toggleTask({ id: task.id, completed: true })
    expect(advanced).toMatchObject({ dueDate: '2026-12-14', isCompleted: false })
    expect(localClock(advanced.dueDatetime)).toBe('22:00')

    undo()
    expect(getTask(task.id)?.dueDate).toBe('2026-12-07')
  })

  it('atrasada pula para o futuro; COUNT esgotado conclui de vez', () => {
    today()
    const daily = createTask({ content: 'Remédio', dueDate: '2026-11-29', recurrence: 'FREQ=DAILY' })
    expect(toggleTask({ id: daily.id, completed: true }).dueDate).toBe('2026-12-05')

    const last = createTask({ content: 'Última vez', dueDate: '2026-12-04', recurrence: 'FREQ=DAILY;COUNT=2' })
    const second = toggleTask({ id: last.id, completed: true })
    expect(second).toMatchObject({ dueDate: '2026-12-05', recurrence: 'FREQ=DAILY;COUNT=1' })
    vi.setSystemTime(new Date(localIso(2026, 12, 5, 10, 0)))
    expect(toggleTask({ id: last.id, completed: true }).isCompleted).toBe(true)
  })

  it('a partir da conclusão recomeça de hoje', () => {
    today()
    const task = createTask({
      content: 'Cortar cabelo',
      dueDate: '2026-11-20',
      recurrence: 'FREQ=WEEKLY;INTERVAL=3',
      recurrenceMode: 'completion'
    })
    expect(toggleTask({ id: task.id, completed: true }).dueDate).toBe('2026-12-25')
  })

  it('reabre as subtarefas concluídas e o desfazer as conclui de novo (E8i)', () => {
    today()
    const parent = createTask({ content: 'Faxina', dueDate: '2026-12-04', recurrence: 'FREQ=WEEKLY' })
    const child = createTask({ content: 'Banheiro', parentId: parent.id })
    toggleTask({ id: child.id, completed: true })

    toggleTask({ id: parent.id, completed: true })
    expect(getTask(child.id)?.isCompleted).toBe(false)

    undo()
    expect(getTask(child.id)?.isCompleted).toBe(true)
    expect(getTask(parent.id)?.dueDate).toBe('2026-12-04')
  })

  it('desloca os lembretes com a data e os rearma (E8i)', () => {
    today()
    const task = createTask({
      content: 'Consulta',
      dueDate: '2026-12-04',
      dueDatetime: localIso(2026, 12, 4, 15, 0),
      recurrence: 'FREQ=DAILY'
    })
    createReminder({ taskId: task.id, remindAt: localIso(2026, 12, 4, 14, 30) })
    toggleTask({ id: task.id, completed: true })
    const [reminder] = listReminders(task.id)
    expect(reminder.remindAt).toBe(localIso(2026, 12, 5, 14, 30))
    expect(reminder.firedAt).toBeNull()
  })
})

describe('recorrência sem data (E8g)', () => {
  it('começa na primeira ocorrência a partir de hoje', () => {
    today()
    expect(createTask({ content: 'Toda segunda', recurrence: 'FREQ=WEEKLY;BYDAY=MO' }).dueDate).toBe(
      '2026-12-07'
    )
    const plain = createTask({ content: 'Sem data' })
    expect(updateTask({ id: plain.id, recurrence: 'FREQ=MONTHLY;BYMONTHDAY=15' }).dueDate).toBe(
      '2026-12-15'
    )
  })
})
