import Database from 'better-sqlite3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isOverdue } from '@shared/due'
import { BackupBuilder } from '@shared/testing/backup-builder'
import { redo, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { buildBackup, mergeBackup, parseBackup, restoreBackup, type FileStore } from './backup-core'
import { applyMigrations, getSqlite } from './database'
import { createReminder, listDueReminders, listReminders, markRemindersFired, snoozeReminder } from './reminders'
import { updateSettings } from './settings'
import {
  createTask, duplicateTask, getTask, getTaskSnapshot, listTasks, restoreTaskSnapshots, toggleTask, updateTask
} from './tasks'

useTestDatabase()
afterEach(() => { vi.useRealTimers() })

const files: FileStore = {
  attachmentsDirectory: '/attachments',
  writeFile: () => {},
  removeFile: () => {}
}
const zone = 'America/Sao_Paulo'
const raw = '2026-03-02T12:00:00.000Z'
const monday = '2026-03-02'
const at = (day: number, hour = 9, minute = 0): Date => new Date(2026, 2, day, hour, minute)
const local = (day: number, hour = 9, minute = 0): string => at(day, hour, minute).toISOString()
const dbBackup = () => buildBackup(getSqlite(), { appVersion: '0.27.0', readAttachment: () => null })

/** Simulate an export on a different machine without changing the runner's zone. */
function abroad(version = 22) {
  const backup = new BackupBuilder()
    .task('t', 'Reunião', {
      due_date: monday, due_datetime: raw, due_timezone: zone, is_recurring: 1,
      recurrence: 'FREQ=WEEKLY;BYDAY=MO'
    })
    .reminder('r', 't', '2026-03-02T11:30:00.000Z', { relative_minutes: 30 })
    .build()
  backup.schemaVersion = version
  for (const row of backup.tables.tasks) {
    if (version < 23) delete row.due_local_time
    else {
      row.due_local_time = '09:00:00.000'
      // The zone carried by an import may differ from the one where it was saved.
      row.due_timezone = 'Asia/Tokyo'
    }
  }
  return parseBackup(JSON.stringify(backup))
}

describe('hora flutuante (E112)', () => {
  it('migra o esquema 22 uma vez e mantém os instantes e milissegundos originais', () => {
    const db = new Database(':memory:')
    try {
      applyMigrations(db, ':memory:', 22)
      const instant = '2026-03-02T12:00:45.123Z'
      const insert = db.prepare(
        'INSERT INTO tasks (id, content, due_date, due_datetime, due_timezone, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      insert.run('a', 'Reunião', monday, instant, zone, raw, raw)
      insert.run('b', 'Sem hora', monday, null, zone, raw, raw)
      insert.run('c', 'Fuso inválido', monday, raw, 'Unknown/Nowhere', raw, raw)
      insert.run('d', 'Dia incompatível', '2026-03-01', raw, 'UTC', raw, raw)
      applyMigrations(db, ':memory:', 23)
      expect(db.pragma('user_version', { simple: true })).toBe(23)
      applyMigrations(db, ':memory:')
      applyMigrations(db, ':memory:')
      const fallback = new Date(raw).toTimeString().slice(0, 8) + '.000'
      expect(db.prepare('SELECT due_datetime, due_local_time FROM tasks ORDER BY id').all()).toEqual([
        { due_datetime: instant, due_local_time: '09:00:45.123' },
        { due_datetime: null, due_local_time: null },
        { due_datetime: raw, due_local_time: fallback },
        { due_datetime: raw, due_local_time: fallback }
      ])
      expect(db.pragma('integrity_check', { simple: true })).toBe('ok')
    } finally {
      db.close()
    }
  })

  it.each([22, 23])('restaura o esquema %i, mantém o dia e calcula o atraso no destino', (version) => {
    restoreBackup(getSqlite(), abroad(version), files)
    const task = getTask('t')!
    expect(task.dueDatetime).toBe(local(2))
    expect(isOverdue(task, at(2, 8, 59))).toBe(false)
    expect(isOverdue(task, at(2, 9, 1))).toBe(true)
    expect(listTasks()[0].dueDatetime).toBe(local(2))
    expect(dbBackup().tables.tasks[0]).toMatchObject({ due_date: monday, due_datetime: raw, due_local_time: '09:00:00.000' })
  })

  it.each([22, 23])('mescla o esquema %i, inclusive nova tentativa e colisão local', (version) => {
    const here = createTask({ content: 'Aqui', dueDate: monday, dueDatetime: local(2, 19), dueTimezone: zone })
    const initial = dbBackup().tables.tasks[0]
    const backup = abroad(version)
    backup.tables.tasks.push({ ...backup.tables.tasks[0], id: here.id })
    expect(mergeBackup(getSqlite(), backup, files).summary.tasks).toBe(1)
    expect(mergeBackup(getSqlite(), backup, files).summary.tasks).toBe(0)
    expect(getTask('t')?.dueDatetime).toBe(local(2))
    expect(getTask(here.id)?.dueDatetime).toBe(local(2, 19))
    expect(dbBackup().tables.tasks.find((row) => row.id === here.id)).toEqual(initial)
    expect(listReminders('t')[0].remindAt).toBe(local(2, 8, 30))
  })

  it('projeta antes de filtrar e ordenar, dispara uma vez e deixa absoluto e adiamento no instante', () => {
    restoreBackup(getSqlite(), abroad(), files)
    const absolute = createReminder({ taskId: 't', remindAt: local(2, 8, 40) })
    snoozeReminder('t', at(2, 8, 10))
    // A stale raw time on either side must neither lose nor fire a reminder early.
    const changeRaw = getSqlite().prepare("UPDATE reminders SET remind_at = ? WHERE id = 'r'")
    changeRaw.run(local(1))
    expect(listDueReminders(at(2, 8, 29)).map((r) => r.remindAt)).toEqual([local(2, 8, 10)])
    changeRaw.run(local(3))
    expect(listDueReminders(at(2, 8, 30)).map((r) => r.remindAt)).toEqual([local(2, 8, 10), local(2, 8, 30)])
    expect(createReminder({ taskId: 't', relativeMinutes: 50 }).remindAt).toBe(local(2, 8, 10))
    expect(listReminders('t').map((r) => r.remindAt)).toEqual([
      local(2, 8, 10), local(2, 8, 10), local(2, 8, 30), absolute.remindAt
    ])
    markRemindersFired(['r'], local(2, 8, 30))
    expect(listDueReminders(at(3)).map((r) => r.id)).not.toContain('r')
  })

  it.each([[9, 2, 12], [23, 3, 2]])('avança três horas a partir de %ih com mudança de hora e histórico', (hour, day, nextHour) => {
    vi.setSystemTime(at(2, hour, 10))
    const task = createTask({ content: 'Água', dueDatetime: local(2, hour), recurrence: 'FREQ=HOURLY;INTERVAL=3' })
    createReminder({ taskId: task.id, relativeMinutes: 10 })
    expect(toggleTask({ id: task.id, completed: true }).dueDatetime).toBe(local(day, nextHour))
    expect(getTask(task.id)?.dueDatetime).toBe(local(day, nextHour))
    expect(listReminders(task.id)[0].remindAt).toBe(local(day, nextHour - 1, 50))
    undo()
    expect(getTask(task.id)?.dueDatetime).toBe(local(2, hour))
    redo()
    expect(getTask(task.id)?.dueDatetime).toBe(local(day, nextHour))
    expect(listReminders(task.id)[0].remindAt).toBe(local(day, nextHour - 1, 50))
  })

  it.each(['inválido', 1e15, -1])('isola o lembrete com antecedência inválida de backup (%s)', (minutes) => {
    const backup = abroad()
    backup.tables.reminders.push({ ...backup.tables.reminders[0], id: 'bad', relative_minutes: minutes })
    restoreBackup(getSqlite(), backup, files)
    expect(listDueReminders(at(3)).map((row) => row.id)).toEqual(['r'])
    expect(listReminders('t')).toHaveLength(2)
    expect(updateTask({ id: 't', dueDate: '2026-03-03' }).dueDatetime).toBe(local(3))
  })

  it('avança depois da transição do horário de verão, desfaz, refaz e duplica', () => {
    vi.setSystemTime(at(2, 8))
    restoreBackup(getSqlite(), abroad(), files)
    updateTask({ id: 't', content: 'Outro título' })
    expect(duplicateTask('t').dueDatetime).toBe(local(2))
    expect(toggleTask({ id: 't', completed: true }).dueDatetime).toBe(local(9))
    expect(listReminders('t')[0].remindAt).toBe(local(9, 8, 30))
    if (process.env.TZ === 'America/New_York') {
      expect(local(2)).toBe('2026-03-02T14:00:00.000Z')
      expect(local(9)).toBe('2026-03-09T13:00:00.000Z')
    }
    undo()
    expect(getTask('t')?.dueDatetime).toBe(local(2))
    expect(getTaskSnapshot('t')?.dueDatetime).toBe(raw)
    expect(listReminders('t')[0].remindAt).toBe(local(2, 8, 30))
    redo()
    expect(getTask('t')?.dueDatetime).toBe(local(9))
  })

  it('mantém a hora civil após passar pela lacuna de março e respeita o segundo instante de novembro', () => {
    vi.setSystemTime(at(7, 1))
    const task = createTask({ content: 'Cedo', dueDatetime: local(7, 2, 30), recurrence: 'FREQ=DAILY' })
    expect(toggleTask({ id: task.id, completed: true }).dueDatetime).toBe(local(8, 2, 30))
    expect(toggleTask({ id: task.id, completed: true }).dueDatetime).toBe(local(9, 2, 30))
    updateTask({ id: task.id, dueDate: '2026-03-08' })
    expect(updateTask({ id: task.id, dueDate: '2026-03-09' }).dueDatetime).toBe(local(9, 2, 30))
    const second = '2026-11-01T06:30:00.000Z'
    expect(createTask({ content: 'Fim do horário de verão', dueDatetime: second }).dueDatetime).toBe(second)
  })

  it('restaura histórico anterior à migração com hora original e preserva importação nova com fuso informativo', () => {
    const task = createTask({ content: 'Importada', dueDatetime: local(2, 15), dueTimezone: zone })
    expect(task.dueDatetime).toBe(local(2, 15))
    const snapshot = getTaskSnapshot(task.id)!
    const legacy = JSON.parse(JSON.stringify(snapshot))
    delete legacy.dueLocalTime
    restoreTaskSnapshots([{ ...legacy, dueDate: monday, dueDatetime: raw, dueTimezone: zone }])
    expect(getTask(task.id)?.dueDatetime).toBe(local(2))
    restoreTaskSnapshots([snapshot])
    expect(getTask(task.id)?.dueDatetime).toBe(local(2, 15))
  })

  it('não rearma um absoluto intocado que disparou depois da inclusão do automático', () => {
    vi.setSystemTime(at(2, 8))
    updateSettings({ autoReminderMinutes: 30 })
    const task = createTask({ content: 'Sem data' })
    const absolute = createReminder({ taskId: task.id, remindAt: local(2, 8, 10) })
    updateTask({ id: task.id, dueDatetime: local(2, 10) })
    markRemindersFired([absolute.id], local(2, 8, 10))
    undo()
    expect(listDueReminders(at(2, 8, 11))).toEqual([])
    redo()
    expect(listDueReminders(at(2, 8, 11))).toEqual([])
    expect(listReminders(task.id)).toHaveLength(2)
  })

  it('desfaz a perda da hora com o automático original já disparado, mesmo com outra preferência', () => {
    updateSettings({ autoReminderMinutes: 30 })
    const task = createTask({ content: 'Agendada', dueDate: monday, dueDatetime: local(2) })
    const reminder = listReminders(task.id)[0]
    markRemindersFired([reminder.id], local(2, 8, 30))
    updateTask({ id: task.id, dueDatetime: null })
    expect(listReminders(task.id)).toEqual([])
    updateSettings({ autoReminderMinutes: 10 })
    undo()
    expect(listReminders(task.id)).toEqual([{ ...reminder, firedAt: local(2, 8, 30) }])
    redo()
    expect(listReminders(task.id)).toEqual([])
    updateTask({ id: task.id, dueDatetime: local(2) })
    const next = listReminders(task.id)
    expect(next[0]).toMatchObject({ relativeMinutes: 10, remindAt: local(2, 8, 50) })
    undo()
    expect(listReminders(task.id)).toEqual([])
    redo()
    expect(listReminders(task.id)).toEqual(next)
  })
})
