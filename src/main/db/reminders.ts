import { and, asc, eq, isNull } from 'drizzle-orm'
import type { CreateReminderInput, ReminderEdits } from '@shared/api'
import { AppError } from '@shared/errors'
import { effectiveDatetime, type FloatingDue } from '@shared/floating-time'
import { relativeRemindAt, relativeTimestamp } from '@shared/reminders'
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

function taskTime(taskId: string): string | null | undefined {
  const row = getSqlite().prepare(
    'SELECT due_date AS dueDate, due_datetime AS dueDatetime, due_local_time AS dueLocalTime FROM tasks WHERE id = ?'
  ).get(taskId) as FloatingDue | undefined
  return row ? effectiveDatetime(row) : undefined
}

function projectedTime(row: { remindAt: string; relativeMinutes: number | null }, due?: string | null): string | null {
  if (row.relativeMinutes === null) return row.remindAt
  if (!due) return null
  const at = relativeTimestamp(Date.parse(due), row.relativeMinutes)
  return at === null ? null : new Date(at).toISOString()
}

function toReminder(row: typeof reminders.$inferSelect, due?: string | null): Reminder {
  return {
    id: row.id,
    taskId: row.taskId,
    remindAt: projectedTime(row, due) ?? row.remindAt,
    createdAt: row.createdAt,
    firedAt: row.firedAt,
    relativeMinutes: row.relativeMinutes ?? null,
    source: row.source === 'auto' || row.source === 'snooze' ? row.source : 'manual'
  }
}

export function listReminders(taskId: string): Reminder[] {
  const due = taskTime(taskId)
  return getDatabase()
    .select()
    .from(reminders)
    .where(and(eq(reminders.taskId, taskId), isNull(reminders.deletedAt)))
    .orderBy(asc(reminders.remindAt))
    .all()
    .map((row) => toReminder(row, due))
    .sort((a, b) => a.remindAt.localeCompare(b.remindAt))
}

export function createReminder(input: CreateReminderInput): Reminder {
  const reminder = insertReminder(input)
  const connection = getSqlite()
  // A standalone addition owns its undo step. A task edit owns all of
  // its reminder changes together with the edited task (E120).
  logRows('reminder', reminder.id, 'create', 'reminder.create', [], readRows('reminder', [reminder.id], connection), connection)
  return reminder
}

function insertReminder(input: CreateReminderInput): Reminder {
  let remindAt: Date
  let relativeMinutes: number | null = null
  if ('relativeMinutes' in input) {
    // "N min before" exists only for a task with a time, as in the original (E21a).
    const due = taskTime(input.taskId)
    if (due === undefined) throw new AppError('task.notFound', 'Tarefa não encontrada')
    if (!due) {
      throw new AppError('reminder.needsTime', 'Lembrete antes da tarefa só em tarefa com hora')
    }
    relativeMinutes = input.relativeMinutes
    remindAt = new Date(relativeRemindAt(due, relativeMinutes))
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
export function syncAutoReminder(taskId: string, minutes: number | null): boolean {
  const connection = getSqlite()
  const due = taskTime(taskId)
  if (due === undefined) return false
  if (!due) {
    return connection
      .prepare("UPDATE reminders SET deleted_at = ? WHERE task_id = ? AND source = 'auto' AND deleted_at IS NULL")
      .run(nowIso(), taskId).changes > 0
  }
  if (minutes === null) return false
  const existing = connection
    .prepare("SELECT 1 FROM reminders WHERE task_id = ? AND source = 'auto' AND deleted_at IS NULL")
    .get(taskId)
  if (existing) return false
  connection
    .prepare(
      `INSERT INTO reminders (id, task_id, remind_at, created_at, fired_at, relative_minutes, source)
       VALUES (?, ?, ?, ?, NULL, ?, 'auto')`
    )
    .run(newId(), taskId, relativeRemindAt(due, minutes), nowIso(), minutes)
  return true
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
              r.relative_minutes AS relativeMinutes,
              t.due_date AS dueDate,
              t.due_datetime AS dueDatetime,
              t.due_local_time AS dueLocalTime,
              t.content AS taskContent,
              p.name AS projectName
       FROM reminders r
       JOIN tasks t ON t.id = r.task_id
       LEFT JOIN projects p ON p.id = t.project_id
       WHERE r.fired_at IS NULL
         AND r.deleted_at IS NULL
         -- The stored instant alone can be late or early after a zone change.
         AND (r.remind_at <= ? OR r.relative_minutes IS NOT NULL)
         -- "N min before" waits while the task has no time (E21a).
         AND (r.relative_minutes IS NULL OR t.due_datetime IS NOT NULL)
         AND t.deleted_at IS NULL
         AND t.archived_at IS NULL
         AND t.is_completed = 0
         AND (p.id IS NULL OR (p.deleted_at IS NULL AND p.archived_at IS NULL))`
    )
    .all(now.toISOString()) as Array<DueReminder & FloatingDue & { relativeMinutes: number | null }>
  const due: DueReminder[] = []
  for (const row of rows) {
    const remindAt = projectedTime(row, effectiveDatetime(row))
    if (remindAt && Date.parse(remindAt) <= now.getTime()) {
      const { id, taskId, taskContent, projectName } = row
      due.push({ id, taskId, taskContent, projectName, remindAt })
    }
  }
  return due.sort((a, b) => a.remindAt.localeCompare(b.remindAt))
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
  /** Only present when undo must also restore the active set (E112). */
  deletedAt?: string | null
}

export function listReminderTimes(taskId: string): ReminderTime[] {
  return getSqlite()
    .prepare(
      `SELECT id, remind_at AS remindAt, fired_at AS firedAt, relative_minutes AS relativeMinutes
       FROM reminders WHERE task_id = ? AND deleted_at IS NULL ORDER BY remind_at`
    )
    .all(taskId) as ReminderTime[]
}

/** Inside a task write, after resolving the date and automatic reminder. */
export function applyReminderEdits(taskId: string, edits: ReminderEdits, before: ReminderTime[]): void {
  const active = new Set(before.map(row => row.id))
  const remove = getSqlite().prepare(
    'UPDATE reminders SET deleted_at = ? WHERE id = ? AND task_id = ? AND deleted_at IS NULL'
  )
  for (const id of edits.remove) {
    // Removing the time can already have removed the automatic reminder.
    if (!active.delete(id)) throw new AppError('task.editConflict', 'Os lembretes mudaram durante a edição')
    remove.run(nowIso(), id, taskId)
  }
  for (const reminder of edits.add) insertReminder({ ...reminder, taskId })
}

/** Writes reminder times back (a shift, its undo or its redo). */
export function writeReminderTimes(rows: ReminderTime[]): void {
  const update = getSqlite().prepare('UPDATE reminders SET remind_at = ?, fired_at = ? WHERE id = ?')
  // A newly created alarm can fire before Undo. Toggling its visibility
  // must preserve that delivery. A real change of time still restores the
  // saved firing state as part of the corresponding schedule.
  const restore = getSqlite().prepare(
    'UPDATE reminders SET remind_at = ?, fired_at = CASE WHEN remind_at = ? THEN fired_at ELSE ? END, ' +
    'deleted_at = ? WHERE id = ?'
  )
  for (const row of rows) {
    if (row.deletedAt === undefined) update.run(row.remindAt, row.firedAt, row.id)
    else restore.run(row.remindAt, row.remindAt, row.firedAt, row.deletedAt, row.id)
  }
}
