import { and, asc, eq, isNull } from 'drizzle-orm'
import type { CreateReminderInput } from '@shared/api'
import { AppError } from '@shared/errors'
import { relativeRemindAt } from '@shared/reminders'
import type { Reminder } from '@shared/types'
import { getDatabase, getSqlite } from './database'
import { newId, nowIso } from './helpers'
import { reminders } from './schema'
import { logRows, readRows } from './rows'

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
    firedAt: row.firedAt,
    relativeMinutes: row.relativeMinutes ?? null,
    source: row.source === 'auto' || row.source === 'snooze' ? row.source : 'manual'
  }
}

export function listReminders(taskId: string): Reminder[] {
  return getDatabase()
    .select()
    .from(reminders)
    .where(and(eq(reminders.taskId, taskId), isNull(reminders.deletedAt)))
    .orderBy(asc(reminders.remindAt))
    .all()
    .map(toReminder)
}

export function createReminder(input: CreateReminderInput): Reminder {
  const connection = getSqlite()
  let remindAt: Date
  let relativeMinutes: number | null = null
  if ('relativeMinutes' in input) {
    // "N min before" exists only for a task with a time, as in the original (E21a).
    const task = connection.prepare('SELECT due_datetime AS dueDatetime FROM tasks WHERE id = ?').get(input.taskId) as
      | { dueDatetime: string | null }
      | undefined
    if (!task) throw new AppError('task.notFound', 'Tarefa não encontrada')
    if (!task.dueDatetime) {
      throw new AppError('reminder.needsTime', 'Lembrete antes da tarefa só em tarefa com hora')
    }
    relativeMinutes = input.relativeMinutes
    remindAt = new Date(relativeRemindAt(task.dueDatetime, relativeMinutes))
  } else {
    remindAt = new Date(input.remindAt)
  }
  if (Number.isNaN(remindAt.getTime())) throw new Error('Data do lembrete inválida')

  const id = newId()
  const timestamp = nowIso()
  getDatabase()
    .insert(reminders)
    .values({
      id,
      taskId: input.taskId,
      remindAt: remindAt.toISOString(),
      createdAt: timestamp,
      firedAt: null,
      relativeMinutes
    })
    .run()

  // Undoable (plan E24): undo removes the new reminder.
  logRows('reminder', id, 'create', 'reminder.create', [], readRows('reminder', [id], connection), connection)
  const row = getDatabase().select().from(reminders).where(eq(reminders.id, id)).get()
  if (!row) throw new Error('Falha ao criar o lembrete')
  return toReminder(row)
}

/**
 * The automatic reminder of a task (plan E21b): with the setting on, a task
 * with a time has one "N min before" reminder with source 'auto'; a task
 * without a time has none. Reminders set by hand are never touched, and an
 * existing automatic one keeps its minutes (the setting applies to new ones).
 */
export function syncAutoReminder(taskId: string, minutes: number | null): void {
  const connection = getSqlite()
  const task = connection.prepare('SELECT due_datetime AS dueDatetime FROM tasks WHERE id = ?').get(taskId) as
    | { dueDatetime: string | null }
    | undefined
  if (!task) return
  if (!task.dueDatetime) {
    connection.prepare("DELETE FROM reminders WHERE task_id = ? AND source = 'auto'").run(taskId)
    return
  }
  if (minutes === null) return
  const existing = connection
    .prepare("SELECT 1 FROM reminders WHERE task_id = ? AND source = 'auto' AND deleted_at IS NULL")
    .get(taskId)
  if (existing) return
  connection
    .prepare(
      `INSERT INTO reminders (id, task_id, remind_at, created_at, fired_at, relative_minutes, source)
       VALUES (?, ?, ?, ?, NULL, ?, 'auto')`
    )
    .run(newId(), taskId, relativeRemindAt(task.dueDatetime, minutes), nowIso(), minutes)
}

/**
 * "Adiar" in a notification (plan E21c): a one-off reminder at `until`;
 * the reminder that went off stays as it was (a relative one keeps
 * following the task).
 */
export function snoozeReminder(taskId: string, until: Date): void {
  getSqlite()
    .prepare(
      `INSERT INTO reminders (id, task_id, remind_at, created_at, fired_at, relative_minutes, source)
       VALUES (?, ?, ?, ?, NULL, NULL, 'snooze')`
    )
    .run(newId(), taskId, until.toISOString(), nowIso())
}

/** Logical deletion (deleted_at, v13), so one Undo brings it back (plan E24). */
export function deleteReminder(id: string): void {
  const connection = getSqlite()
  const before = readRows('reminder', [id], connection)
  const timestamp = nowIso()
  connection.prepare('UPDATE reminders SET deleted_at = ? WHERE id = ?').run(timestamp, id)
  logRows('reminder', id, 'delete', 'reminder.delete', before, readRows('reminder', [id], connection), connection)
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
         AND r.deleted_at IS NULL
         AND r.remind_at <= ?
         -- "N min before" waits while the task has no time (E21a).
         AND (r.relative_minutes IS NULL OR t.due_datetime IS NOT NULL)
         AND t.deleted_at IS NULL
         AND t.archived_at IS NULL
         AND t.is_completed = 0
         AND (p.id IS NULL OR (p.deleted_at IS NULL AND p.archived_at IS NULL))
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

/** Marks reminders as fired (shown, or due while notifications were off). */
export function markRemindersFired(ids: string[], firedAt = nowIso()): void {
  const update = getSqlite().prepare('UPDATE reminders SET fired_at = ? WHERE id = ? AND fired_at IS NULL')
  const run = getSqlite().transaction(() => {
    for (const id of ids) update.run(firedAt, id)
  })
  run()
}

/** When a reminder goes off and whether it already did: what a due change moves (E21). */
export interface ReminderTime {
  id: string
  remindAt: string
  firedAt: string | null
  /** "N min before the task" (E21a); null for a reminder at a fixed time. */
  relativeMinutes?: number | null
}

export function listReminderTimes(taskId: string): ReminderTime[] {
  return getSqlite()
    .prepare(
      `SELECT id, remind_at AS remindAt, fired_at AS firedAt, relative_minutes AS relativeMinutes
       FROM reminders WHERE task_id = ? AND deleted_at IS NULL ORDER BY remind_at`
    )
    .all(taskId) as ReminderTime[]
}

/** Writes reminder times back (a shift, its undo or its redo). */
export function writeReminderTimes(rows: ReminderTime[]): void {
  const update = getSqlite().prepare('UPDATE reminders SET remind_at = ?, fired_at = ? WHERE id = ?')
  for (const row of rows) update.run(row.remindAt, row.firedAt, row.id)
}
