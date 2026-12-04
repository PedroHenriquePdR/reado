import { and, asc, eq, isNull } from 'drizzle-orm'
import type { CreateReminderInput } from '@shared/api'
import type { Reminder } from '@shared/types'
import { getDatabase, getSqlite } from './database'
import { logChange, newId, nowIso } from './helpers'
import { reminders } from './schema'

export interface DueReminder {
  id: string
  taskId: string
  remindAt: string
  taskContent: string
  projectName: string | null
}

function toReminder(row: typeof reminders.$inferSelect): Reminder {
  return {
    id: row.id,
    taskId: row.taskId,
    remindAt: row.remindAt,
    createdAt: row.createdAt,
    firedAt: row.firedAt
  }
}

export function listReminders(taskId: string): Reminder[] {
  return getDatabase()
    .select()
    .from(reminders)
    .where(eq(reminders.taskId, taskId))
    .orderBy(asc(reminders.remindAt))
    .all()
    .map(toReminder)
}

export function createReminder(input: CreateReminderInput): Reminder {
  const remindAt = new Date(input.remindAt)
  if (Number.isNaN(remindAt.getTime())) throw new Error('Data do lembrete inválida')

  const connection = getSqlite()
  const id = newId()
  const timestamp = nowIso()
  getDatabase()
    .insert(reminders)
    .values({
      id,
      taskId: input.taskId,
      remindAt: remindAt.toISOString(),
      createdAt: timestamp,
      firedAt: null
    })
    .run()

  logChange(connection, 'reminder', id, 'create', { taskId: input.taskId })
  const row = getDatabase().select().from(reminders).where(eq(reminders.id, id)).get()
  if (!row) throw new Error('Falha ao criar o lembrete')
  return toReminder(row)
}

export function deleteReminder(id: string): void {
  const connection = getSqlite()
  connection.prepare('DELETE FROM reminders WHERE id = ?').run(id)
  logChange(connection, 'reminder', id, 'delete', { id })
}

export function listDueReminders(now = new Date()): DueReminder[] {
  const rows = getSqlite()
    .prepare(
      `SELECT r.id AS id,
              r.task_id AS taskId,
              r.remind_at AS remindAt,
              t.content AS taskContent,
              p.name AS projectName
       FROM reminders r
       JOIN tasks t ON t.id = r.task_id
       LEFT JOIN projects p ON p.id = t.project_id
       WHERE r.fired_at IS NULL
         AND r.remind_at <= ?
         AND t.deleted_at IS NULL
         AND t.is_completed = 0
       ORDER BY r.remind_at`
    )
    .all(now.toISOString()) as DueReminder[]
  return rows
}

export function markReminderFired(id: string, firedAt = nowIso()): void {
  getDatabase()
    .update(reminders)
    .set({ firedAt })
    .where(and(eq(reminders.id, id), isNull(reminders.firedAt)))
    .run()
}
