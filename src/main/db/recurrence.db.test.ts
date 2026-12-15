import { afterEach, describe, expect, it, vi } from 'vitest'
import { localIso } from '@shared/testing/clock'
import { redo, undo } from '../history'
import { listActivity } from './activity-log'
import { productivityStats } from './completions'
import { useTestDatabase } from '../testing/database'
import { createReminder, listReminders } from './reminders'
import { updateSettings } from './settings'
import { bulkTasks, createTask, getTask, toggleTask, updateTask } from './tasks'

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

describe('série por hora gravada (E132)', () => {
  it('um avanço no mesmo dia conta uma vez e move o lembrete, inclusive no histórico', () => {
    today()
    const source = createTask({
      content: 'Cuidar da horta', dueDate: '2026-12-04', dueDatetime: localIso(2026, 12, 4, 6, 5),
      recurrence: 'FREQ=HOURLY;INTERVAL=2;COUNT=3'
    })
    createReminder({ taskId: source.id, remindAt: localIso(2026, 12, 4, 5, 55) })
    const check = () => {
      expect(getTask(source.id)).toMatchObject({
        dueDatetime: localIso(2026, 12, 4, 10, 5), recurrence: 'FREQ=HOURLY;INTERVAL=2;COUNT=1', isCompleted: false
      })
      expect(listReminders(source.id)[0].remindAt).toBe(localIso(2026, 12, 4, 9, 55))
      expect(productivityStats().totalCompleted).toBe(1)
    }
    toggleTask({ id: source.id, completed: true })
    expect(listActivity({ taskId: source.id, eventTypes: ['completed'] }).items).toHaveLength(1)
    check()
    expect(undo().performed).toBe(true)
    expect(getTask(source.id)?.dueDatetime).toBe(source.dueDatetime)
    expect(productivityStats().totalCompleted).toBe(0)
    expect(redo().performed).toBe(true)
    check()
    expect(toggleTask({ id: source.id, completed: true }).isCompleted).toBe(true)
    expect(productivityStats().totalCompleted).toBe(2)
  })

  it('adiar troca também a hora sem registrar uma conclusão', () => {
    today()
    const task = createTask({
      content: 'Revisar', dueDate: '2026-12-04', dueDatetime: localIso(2026, 12, 4, 9, 15),
      recurrence: 'FREQ=HOURLY;INTERVAL=3'
    })
    createReminder({ taskId: task.id, remindAt: localIso(2026, 12, 4, 9, 0) })
    bulkTasks({ ids: [task.id], action: 'postpone' })
    expect(getTask(task.id)?.dueDatetime).toBe(localIso(2026, 12, 4, 12, 15))
    expect(listReminders(task.id)[0].remindAt).toBe(localIso(2026, 12, 4, 12, 0))
    expect(productivityStats().totalCompleted).toBe(0)
    expect(undo().action).toBe('task.postpone')
    expect(getTask(task.id)?.dueDatetime).toBe(task.dueDatetime)
    expect(redo().performed).toBe(true)
    expect(getTask(task.id)?.dueDatetime).toBe(localIso(2026, 12, 4, 12, 15))
  })

  it('o fim da série impede adiar o lote inteiro para fora do limite', () => {
    today()
    const earlier = createTask({ content: 'Outra', dueDate: '2026-12-04' })
    const ended = createTask({
      content: 'Encerrada', dueDate: '2026-12-04', dueDatetime: localIso(2026, 12, 4, 9, 30),
      recurrence: 'FREQ=HOURLY;INTERVAL=3;UNTIL=20261204T120000Z'
    })
    expect(() => bulkTasks({ ids: [earlier.id, ended.id], action: 'postpone' })).toThrow(/ocorrência/)
    expect(getTask(earlier.id)).toEqual(earlier)
    expect(getTask(ended.id)).toEqual(ended)
    expect(productivityStats().totalCompleted).toBe(0)
  })

  it('a hora seguinte e o lembrete ficam no futuro inclusive na hora repetida', () => {
    today()
    const start = new Date(2026, 10, 1, 0, 30)
    const first = new Date(2026, 10, 1, 1, 30)
    const offset = new Date(2026, 10, 1, 3, 30).getTimezoneOffset() - first.getTimezoneOffset()
    const now = first.getTime() + (Math.max(offset, 0) - 20) * 60000
    vi.setSystemTime(now)
    const task = createTask({
      content: 'Anotar', dueDate: '2026-11-01', dueDatetime: start.toISOString(),
      recurrence: 'FREQ=HOURLY;COUNT=3'
    })
    createReminder({ taskId: task.id, relativeMinutes: 10 })
    toggleTask({ id: task.id, completed: true })
    const actual = getTask(task.id)!
    expect(new Date(actual.dueDatetime!).getTime()).toBe(now + 20 * 60000)
    expect(localClock(actual.dueDatetime)).toBe('1:30')
    expect(new Date(listReminders(task.id)[0].remindAt).getTime()).toBe(now + 10 * 60000)
  })
})

describe('casos de hora e de adiamento (E132)', () => {
  it('adiar uma série sem hora marcada e futura nunca antecipa o vencimento', () => {
    today()
    const task = createTask({ content: 'Semana que vem', dueDate: '2026-12-10', recurrence: 'FREQ=HOURLY;INTERVAL=2' })
    bulkTasks({ ids: [task.id], action: 'postpone' })
    expect(getTask(task.id)).toMatchObject({ dueDate: '2026-12-10', dueDatetime: localIso(2026, 12, 10, 12, 0) })
    expect(undo().performed).toBe(true)
    expect(getTask(task.id)).toMatchObject({ dueDate: '2026-12-10', dueDatetime: null })
  })

  it('o primeiro horário da série cria o lembrete automático e inclui o lembrete no desfazer', () => {
    today()
    updateSettings({ autoReminderMinutes: 30 })
    const task = createTask({ content: 'Sem hora', dueDate: '2026-12-04', recurrence: 'FREQ=HOURLY;INTERVAL=2' })
    expect(listReminders(task.id)).toHaveLength(0)
    toggleTask({ id: task.id, completed: true })
    const check = () => {
      expect(getTask(task.id)?.dueDatetime).toBe(localIso(2026, 12, 4, 12, 0))
      expect(listReminders(task.id)).toMatchObject([{ source: 'auto', relativeMinutes: 30, remindAt: localIso(2026, 12, 4, 11, 30) }])
    }
    check()
    expect(undo().performed).toBe(true)
    expect(listReminders(task.id)).toHaveLength(0)
    expect(getTask(task.id)?.dueDatetime).toBeNull()
    expect(redo().performed).toBe(true)
    check()
  })

  it('a conclusão registra exatamente uma atividade quando o próximo horário coincide', () => {
    today()
    const task = createTask({
      content: 'Pausa', dueDate: '2026-12-04', dueDatetime: localIso(2026, 12, 4, 12, 0),
      recurrence: 'FREQ=HOURLY;INTERVAL=2;COUNT=3', recurrenceMode: 'completion'
    })
    const child = createTask({ parentId: task.id, content: 'Item' })
    toggleTask({ id: task.id, completed: true })
    expect(getTask(task.id)).toMatchObject({ dueDatetime: task.dueDatetime, recurrence: 'FREQ=HOURLY;INTERVAL=2;COUNT=2' })
    expect(productivityStats().totalCompleted).toBe(1)
    expect(listActivity({ taskId: task.id, eventTypes: ['completed'] }).items).toHaveLength(1)
    expect(listActivity({ taskId: child.id, eventTypes: ['completed'] }).items).toHaveLength(0)
  })

  it('não adia nem move o lembrete além do limite na lacuna do horário de verão', () => {
    today()
    vi.setSystemTime(new Date(2026, 2, 8, 1, 40))
    const task = createTask({
      content: 'Reunião', dueDate: '2026-03-08', dueDatetime: localIso(2026, 3, 8, 1, 30),
      recurrence: 'FREQ=HOURLY;UNTIL=20260308T030000Z'
    })
    createReminder({ taskId: task.id, relativeMinutes: 10 })
    const reminders = listReminders(task.id)
    const postpone = () => bulkTasks({ ids: [task.id], action: 'postpone' })
    if (new Date(2026, 2, 8, 2, 30).getHours() === 3) {
      expect(postpone).toThrow(/ocorrência/)
      expect(getTask(task.id)).toEqual(task)
      expect(listReminders(task.id)).toEqual(reminders)
    } else {
      expect(postpone().count).toBe(1)
      expect(getTask(task.id)?.dueDatetime).toBe(localIso(2026, 3, 8, 2, 30))
      expect(listReminders(task.id)[0].remindAt).toBe(localIso(2026, 3, 8, 2, 20))
    }
  })
})

describe('primeira hora válida depois da lacuna (E132)', () => {
  it.each(['concluir', 'adiar'])('%s na saída da lacuna respeita o fim da série e o horário salvo', action => {
    today()
    vi.setSystemTime(new Date(2026, 2, 7, 1, 0))
    const create = (time: string) => createTask({
      content: 'Planejar', dueDate: '2026-03-07', dueDatetime: localIso(2026, 3, 7, 2, 30),
      recurrence: 'FREQ=DAILY;UNTIL=20260309T' + time + 'Z'
    })
    const task = create('030000')
    const short = create('022959')
    createReminder({ taskId: task.id, relativeMinutes: 10 })
    for (const id of [task.id, short.id]) {
      const first = toggleTask({ id, completed: true })
      expect(first.dueDatetime).toBe(localIso(2026, 3, 8, 2, 30))
    }
    vi.setSystemTime(new Date(2026, 2, 8, 6, 0))
    const postpone = (id: string) => bulkTasks({ action: 'postpone', ids: [id] })
    if (action === 'adiar') {
      expect(postpone(task.id).count).toBe(1)
      expect(() => postpone(short.id)).toThrow(/ocorrência/)
    } else {
      expect(toggleTask({ id: task.id, completed: true }).isCompleted).toBe(false)
      expect(toggleTask({ id: short.id, completed: true }).isCompleted).toBe(true)
    }
    expect(getTask(task.id)?.dueDatetime).toBe(localIso(2026, 3, 9, 2, 30))
    expect(listReminders(task.id)[0].remindAt).toBe(localIso(2026, 3, 9, 2, 20))
  })
})
