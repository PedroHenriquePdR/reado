import { describe, expect, it } from 'vitest'
import { localDate, localIso } from '@shared/testing/clock'
import { undo } from './history'
import { useTestDatabase } from './testing/database'
import { createReminder, listReminders } from './db/reminders'
import { createTask, getTask } from './db/tasks'
import { performReminderAction } from './reminder-action-apply'

useTestDatabase()

describe('botões da notificação (E21c)', () => {
  it('Concluir conclui a tarefa num passo de desfazer', () => {
    const task = createTask({ content: 'Pagar conta', dueDate: '2026-12-04', dueDatetime: localIso(2026, 12, 4, 10, 0) })
    const reminder = createReminder({ taskId: task.id, remindAt: localIso(2026, 12, 4, 9, 30) })
    expect(performReminderAction({ reminderId: reminder.id, taskId: task.id }, 'complete')).toBe(task.id)
    expect(getTask(task.id)?.isCompleted).toBe(true)
    undo()
    expect(getTask(task.id)?.isCompleted).toBe(false)
  })

  it('Adiar cria um lembrete avulso e deixa o original como estava', () => {
    const task = createTask({ content: 'Ligar', dueDate: '2026-12-04', dueDatetime: localIso(2026, 12, 4, 23, 0) })
    const relative = createReminder({ taskId: task.id, relativeMinutes: 30 })
    performReminderAction({ reminderId: relative.id, taskId: task.id }, 'tomorrow9', localDate(2026, 12, 4, 22, 40))
    expect(listReminders(task.id)).toMatchObject([
      { id: relative.id, relativeMinutes: 30, source: 'manual' },
      { relativeMinutes: null, source: 'snooze', remindAt: localIso(2026, 12, 5, 9, 0) }
    ])
  })

  it('tarefa que não existe mais: nada acontece', () => {
    expect(performReminderAction({ reminderId: 'r', taskId: 'sumiu' }, 'snooze30')).toBeNull()
  })
})
