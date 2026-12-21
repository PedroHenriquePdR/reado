import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { powerMonitor } from 'electron'
import { startFocusCommand } from '@shared/focus'
import { EVENTS } from '@shared/ipc'
import { useTestDatabase } from './testing/database'
import { getSqlite } from './db/database'
import { changeFocus, readFocus } from './db/focus'
import { createTask, getTask } from './db/tasks'
import { broadcastFocus, startFocusClock, stopFocusClock } from './focus'
import { applyReminderAction } from './reminder-notifications'

const { send, closing } = vi.hoisted(() => ({ send: vi.fn(), closing: vi.fn() }))
vi.mock('electron', () => ({
  powerMonitor: new EventEmitter(),
  BrowserWindow: { getAllWindows: () => [closing, send].map(post => ({
    isDestroyed: () => false, webContents: { send: post }
  })) }
}))

useTestDatabase()
beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  send.mockClear()
  closing.mockReset()
})
afterEach(() => {
  stopFocusClock()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('E162, uma janela fechando não cancela o foco confirmado nem o aviso às demais', () => {
  const task = createTask({ content: 'A' })
  closing.mockImplementationOnce(() => { throw new Error('fechada') })
  const confirmed = changeFocus(startFocusCommand(task, readFocus().slot))
  expect(() => broadcastFocus(confirmed)).not.toThrow()
  expect(send).toHaveBeenCalledWith(EVENTS.focusChanged, confirmed)
  expect(readFocus().active?.taskId).toBe(task.id)
})

it('E162, a notificação conclui a tarefa e a sessão e avisa as janelas', () => {
  const task = createTask({ content: 'A' })
  changeFocus(startFocusCommand(task, readFocus().slot))
  closing.mockImplementation(() => { throw new Error('janela fechada') })
  expect(() => applyReminderAction({ reminderId: 'lembrete', taskId: task.id }, 'complete')).not.toThrow()
  expect(closing).toHaveBeenCalledTimes(3)
  expect(send).toHaveBeenCalledWith(EVENTS.remindersChanged, [task.id])
  expect(send).toHaveBeenCalledWith(EVENTS.focusChanged, expect.objectContaining({ active: null }))
  expect(send).toHaveBeenCalledWith(EVENTS.tasksChanged)
  expect(getTask(task.id)?.isCompleted).toBe(true)
  expect(readFocus().active).toBeNull()
})

it('E162, falha de leitura após o commit não perde a conclusão nem a notificação de tarefas', () => {
  const task = createTask({ content: 'A' })
  changeFocus(startFocusCommand(task, readFocus().slot))
  const db = getSqlite()
  const prepare = db.prepare.bind(db)
  let failed = false
  vi.spyOn(db, 'prepare').mockImplementation((sql: string) => {
    if (!failed && !db.inTransaction && sql.startsWith('SELECT * FROM focus_sessions')) {
      failed = true
      throw new Error('falha pós-commit')
    }
    return prepare(sql)
  })
  expect(() => applyReminderAction({ reminderId: 'lembrete', taskId: task.id }, 'complete')).not.toThrow()
  expect(failed).toBe(true)
  expect(getTask(task.id)?.isCompleted).toBe(true)
  expect(readFocus().active).toBeNull()
  expect(send).toHaveBeenCalledWith(EVENTS.tasksChanged)
  expect(send).toHaveBeenCalledWith(EVENTS.remindersChanged, [task.id])
})

it('E162, a medição periódica e a suspensão não recarregam as tarefas nem acumulam listeners', () => {
  vi.useFakeTimers()
  const task = createTask({ content: 'A' })
  startFocusClock()
  startFocusClock()
  changeFocus(startFocusCommand(task, readFocus().slot))
  vi.advanceTimersByTime(15_000)
  expect(send).toHaveBeenCalledTimes(1)
  expect(send).toHaveBeenCalledWith(EVENTS.focusChanged, expect.objectContaining({
    active: expect.objectContaining({ state: 'running', elapsedMs: 15_000 })
  }))
  vi.advanceTimersByTime(1000)
  powerMonitor.emit('suspend')
  vi.advanceTimersByTime(60_000)
  expect(readFocus().active).toMatchObject({ state: 'paused', elapsedMs: 16_000 })
  expect(send).toHaveBeenCalledTimes(2)
  expect(send).not.toHaveBeenCalledWith(EVENTS.tasksChanged)
  stopFocusClock()
  expect(powerMonitor.listenerCount('suspend')).toBe(0)
  expect(vi.getTimerCount()).toBe(0)
})
