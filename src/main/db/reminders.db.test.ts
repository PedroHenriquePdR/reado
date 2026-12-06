import { describe, expect, it } from 'vitest'
import { addDays, formatDateKey, startOfDay } from '@shared/date'
import { redo, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { archiveProject, archiveTasks } from './archive'
import { createProject } from './projects'
import { createReminder, listDueReminders, listReminders, markRemindersFired } from './reminders'
import { getSettings, updateSettings } from './settings'
import { bulkTasks, createTask, toggleTask, updateTask } from './tasks'

useTestDatabase()

/** Days and times relative to today, in local time. */
const day = (offset: number): string => formatDateKey(addDays(startOfDay(new Date()), offset))
const at = (offset: number, hours: number, minutes: number): string => {
  const date = addDays(startOfDay(new Date()), offset)
  date.setHours(hours, minutes, 0, 0)
  return date.toISOString()
}

describe('lembretes que valem (E21)', () => {
  it('tarefa arquivada, ou de projeto arquivado, não dispara', () => {
    const project = createProject({ name: 'Guardado' })
    const inProject = createTask({ content: 'No projeto', projectId: project.id })
    const alone = createTask({ content: 'Sozinha' })
    const open = createTask({ content: 'Aberta' })
    for (const task of [inProject, alone, open]) createReminder({ taskId: task.id, remindAt: at(-1, 9, 0) })
    archiveProject(project.id)
    archiveTasks([alone.id])
    expect(listDueReminders(new Date()).map((reminder) => reminder.taskContent)).toEqual(['Aberta'])
  })
})

describe('mudar a data leva os lembretes junto (E21)', () => {
  it('desloca e rearma; desfazer e refazer voltam hora e estado exatos', () => {
    const task = createTask({ content: 'Dentista', dueDate: day(1), dueDatetime: at(1, 10, 0) })
    const reminder = createReminder({ taskId: task.id, remindAt: at(1, 9, 30) })
    markRemindersFired([reminder.id], '2026-01-01T00:00:00.000Z')

    updateTask({ id: task.id, dueDate: day(3) })
    expect(listReminders(task.id)[0]).toMatchObject({ remindAt: at(3, 9, 30), firedAt: null })

    undo()
    expect(listReminders(task.id)[0]).toMatchObject({
      remindAt: at(1, 9, 30),
      firedAt: '2026-01-01T00:00:00.000Z'
    })
    redo()
    expect(listReminders(task.id)[0]).toMatchObject({ remindAt: at(3, 9, 30), firedAt: null })
  })

  it('lembrete levado para o passado conta como disparado, sem notificar de surpresa', () => {
    const task = createTask({ content: 'Remarcada', dueDate: day(1), dueDatetime: at(1, 10, 0) })
    const reminder = createReminder({ taskId: task.id, remindAt: at(1, 9, 30) })
    updateTask({ id: task.id, dueDate: day(-2) })
    expect(listReminders(task.id)[0]).toMatchObject({ remindAt: at(-2, 9, 30) })
    expect(listReminders(task.id)[0].firedAt).not.toBeNull()
    expect(listDueReminders(new Date()).map((item) => item.id)).not.toContain(reminder.id)
  })

  it('tirar a data deixa o lembrete onde está', () => {
    const task = createTask({ content: 'Sem data', dueDate: day(1), dueDatetime: at(1, 10, 0) })
    createReminder({ taskId: task.id, remindAt: at(1, 9, 0) })
    updateTask({ id: task.id, dueDate: null })
    expect(listReminders(task.id)[0].remindAt).toBe(at(1, 9, 0))
  })

  it('reagendar em lote também leva os lembretes, e um Desfazer volta todos', () => {
    const first = createTask({ content: 'Lote 1', dueDate: day(1), dueDatetime: at(1, 10, 0) })
    const second = createTask({ content: 'Lote 2', dueDate: day(2) })
    createReminder({ taskId: first.id, remindAt: at(1, 9, 0) })
    createReminder({ taskId: second.id, remindAt: at(1, 18, 0) })
    bulkTasks({ action: 'schedule', ids: [first.id, second.id], dueDate: day(4) })
    expect(listReminders(first.id)[0].remindAt).toBe(at(4, 9, 0))
    expect(listReminders(second.id)[0].remindAt).toBe(at(3, 18, 0))
    undo()
    expect(listReminders(first.id)[0].remindAt).toBe(at(1, 9, 0))
    expect(listReminders(second.id)[0].remindAt).toBe(at(1, 18, 0))
  })

  it('desfazer o avanço da recorrência devolve o lembrete de hoje como estava (E8i)', () => {
    const task = createTask({
      content: 'Remédio',
      dueDate: day(0),
      dueDatetime: at(0, 9, 0),
      recurrence: 'FREQ=DAILY'
    })
    const reminder = createReminder({ taskId: task.id, remindAt: at(0, 8, 45) })
    markRemindersFired([reminder.id], '2026-01-01T08:45:00.000Z')

    toggleTask({ id: task.id, completed: true })
    expect(listReminders(task.id)[0]).toMatchObject({ remindAt: at(1, 8, 45), firedAt: null })

    undo()
    expect(listReminders(task.id)[0]).toMatchObject({
      remindAt: at(0, 8, 45),
      firedAt: '2026-01-01T08:45:00.000Z'
    })
  })
})

describe('lembrete antes da tarefa (E21a)', () => {
  it('nasce de "N min antes" da hora da tarefa; sem hora, é recusado', () => {
    const timed = createTask({ content: 'Reunião', dueDate: day(1), dueDatetime: at(1, 15, 0) })
    expect(createReminder({ taskId: timed.id, relativeMinutes: 45 })).toMatchObject({
      remindAt: at(1, 14, 15),
      relativeMinutes: 45,
      source: 'manual',
      firedAt: null
    })
    const allDay = createTask({ content: 'Sem hora', dueDate: day(1) })
    expect(() => createReminder({ taskId: allDay.id, relativeMinutes: 30 })).toThrow(
      expect.objectContaining({ code: 'reminder.needsTime' })
    )
  })

  it('acompanha a hora nova; sem hora fica suspenso e não dispara; com a hora de volta, vale de novo', () => {
    const task = createTask({ content: 'Consulta', dueDate: day(0), dueDatetime: at(0, 23, 0) })
    const reminder = createReminder({ taskId: task.id, relativeMinutes: 30 })

    updateTask({ id: task.id, dueDate: day(2), dueDatetime: at(2, 8, 0) })
    expect(listReminders(task.id)[0]).toMatchObject({ remindAt: at(2, 7, 30), relativeMinutes: 30 })

    // Without a time: suspended, even when its stored time has passed.
    updateTask({ id: task.id, dueDate: day(-1), dueDatetime: null })
    expect(listReminders(task.id)[0]).toMatchObject({ remindAt: at(2, 7, 30), firedAt: null })
    expect(listDueReminders(new Date(at(3, 0, 0))).map((due) => due.id)).not.toContain(reminder.id)

    updateTask({ id: task.id, dueDate: day(4), dueDatetime: at(4, 18, 0) })
    expect(listReminders(task.id)[0]).toMatchObject({ remindAt: at(4, 17, 30), firedAt: null })
    expect(listDueReminders(new Date(at(4, 17, 31))).map((due) => due.id)).toContain(reminder.id)

    // One undo step per change, as before.
    undo()
    expect(listReminders(task.id)[0]).toMatchObject({ remindAt: at(2, 7, 30) })
  })

  it('avançar a recorrência recalcula a partir da próxima ocorrência', () => {
    const task = createTask({
      content: 'Remédio',
      dueDate: day(0),
      dueDatetime: at(0, 20, 0),
      recurrence: 'FREQ=DAILY'
    })
    createReminder({ taskId: task.id, relativeMinutes: 10 })
    toggleTask({ id: task.id, completed: true })
    expect(listReminders(task.id)[0]).toMatchObject({ remindAt: at(1, 19, 50), firedAt: null })
  })
})

describe('lembrete automático (E21b)', () => {
  it('desligado por padrão: tarefa com hora nasce sem lembrete', () => {
    expect(getSettings().autoReminderMinutes).toBeNull()
    const task = createTask({ content: 'Sem automático', dueDate: day(1), dueDatetime: at(1, 10, 0) })
    expect(listReminders(task.id)).toEqual([])
  })

  it('ligado: cria um lembrete antes da tarefa ao ganhar hora e o tira ao perder a hora, sem duplicar', () => {
    updateSettings({ autoReminderMinutes: 30 })
    const timed = createTask({ content: 'Com hora', dueDate: day(1), dueDatetime: at(1, 10, 0) })
    expect(listReminders(timed.id)).toMatchObject([{ relativeMinutes: 30, source: 'auto', remindAt: at(1, 9, 30) }])
    const allDay = createTask({ content: 'Dia inteiro', dueDate: day(1) })
    expect(listReminders(allDay.id)).toEqual([])

    updateTask({ id: allDay.id, dueDate: day(2), dueDatetime: at(2, 15, 0) })
    expect(listReminders(allDay.id)).toMatchObject([{ relativeMinutes: 30, source: 'auto', remindAt: at(2, 14, 30) }])
    updateTask({ id: allDay.id, dueDate: day(3), dueDatetime: at(3, 16, 0) })
    expect(listReminders(allDay.id)).toMatchObject([{ source: 'auto', remindAt: at(3, 15, 30) }])

    // A reminder set by hand stays; only the automatic one goes with the time.
    createReminder({ taskId: timed.id, remindAt: at(1, 8, 0) })
    updateTask({ id: timed.id, dueDate: day(1), dueDatetime: null })
    // (the manual one moves with the date, as in E21; here only who stays matters)
    expect(listReminders(timed.id).map((reminder) => reminder.source)).toEqual(['manual'])
  })

  it('desligar não apaga os que já existem; tarefas novas nascem sem', () => {
    updateSettings({ autoReminderMinutes: 10 })
    const before = createTask({ content: 'Antes de desligar', dueDate: day(1), dueDatetime: at(1, 11, 0) })
    updateSettings({ autoReminderMinutes: null })
    const after = createTask({ content: 'Depois de desligar', dueDate: day(1), dueDatetime: at(1, 11, 0) })
    expect(listReminders(before.id)).toHaveLength(1)
    expect(listReminders(after.id)).toEqual([])
  })
})
