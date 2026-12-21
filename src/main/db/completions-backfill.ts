import type Database from 'better-sqlite3'
import { formatDateKey } from '@shared/date'

/**
 * Completion rows without the database runtime (plan E7): the row shape, the
 * deterministic ids of rows rebuilt from older data, and the backfills.
 * history-payload.ts uses the same ids to undo entries written before the
 * table existed, so this module must stay free of getSqlite()/Electron.
 */

/** Row as stored (and as carried by undo payloads). */
export interface CompletionRow {
  id: string
  task_id: string
  project_id: string | null
  content: string
  priority: number
  due_date: string | null
  is_recurring: number
  completed_at: string
  completed_day: string
  /** Journal only. Older entries predate focus sessions. */
  focusSessionIds?: string[]
}

export const COMPLETION_COLUMNS =
  'id, task_id, project_id, content, priority, due_date, is_recurring, completed_at, completed_day'

/** Task fields a completion copies (a TaskSnapshot or a tasks row mapped). */
export interface CompletedTaskFields {
  id: string
  projectId: string | null
  content: string
  priority: number
  dueDate: string | null
  isRecurring: boolean
}

/** Id of the row rebuilt from a completed task (`tasks.completed_at`). */
export function taskCompletionId(taskId: string, completedAt: string): string {
  return `task:${taskId}:${completedAt}`
}

/** Id of the row rebuilt from a recurrence advance in the undo journal. */
export function advanceCompletionId(entryId: string): string {
  return `log:${entryId}`
}

export function completionDay(iso: string): string | null {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? null : formatDateKey(date)
}

export function completionRow(
  id: string,
  task: CompletedTaskFields,
  completedAt: string
): CompletionRow | null {
  const day = completionDay(completedAt)
  if (!day) return null
  return {
    id,
    task_id: task.id,
    project_id: task.projectId,
    content: task.content,
    priority: task.priority,
    due_date: task.dueDate,
    is_recurring: task.isRecurring ? 1 : 0,
    completed_at: completedAt,
    completed_day: day
  }
}

function insertIfNew(connection: Database.Database, row: CompletionRow): void {
  connection
    .prepare(
      `INSERT OR IGNORE INTO task_completions (${COMPLETION_COLUMNS})
       SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM task_completions WHERE task_id = ? AND completed_at = ?
       )`
    )
    .run(
      row.id,
      row.task_id,
      row.project_id,
      row.content,
      row.priority,
      row.due_date,
      row.is_recurring,
      row.completed_at,
      row.completed_day,
      row.task_id,
      row.completed_at
    )
}

/**
 * One row per completed task (archived and deleted ones too: their points
 * still count). Safe to repeat: a task whose completion is already recorded
 * (same task and instant) is skipped, so it runs after the migration and
 * again after importing or merging a backup written before the table.
 */
export function backfillCompletionsFromTasks(connection: Database.Database): void {
  const completed = connection
    .prepare(
      `SELECT id, project_id, content, priority, due_date, is_recurring, completed_at
       FROM tasks WHERE is_completed = 1 AND completed_at IS NOT NULL`
    )
    .all() as Array<{
    id: string
    project_id: string | null
    content: string
    priority: number
    due_date: string | null
    is_recurring: number
    completed_at: string
  }>
  for (const task of completed) {
    const row = completionRow(
      taskCompletionId(task.id, task.completed_at),
      {
        id: task.id,
        projectId: task.project_id,
        content: task.content,
        priority: task.priority,
        dueDate: task.due_date,
        isRecurring: task.is_recurring === 1
      },
      task.completed_at
    )
    if (row) insertIfNew(connection, row)
  }
}

/**
 * Recurrence advances still in the undo journal (not undone): each one was
 * a completion. Runs only inside the migration — afterwards every advance
 * writes its own row, so re-reading the journal would count it twice.
 */
export function backfillCompletionsFromJournal(connection: Database.Database): void {
  const advances = connection
    .prepare(
      `SELECT id, entity_id, payload, created_at FROM change_log
       WHERE action = 'task.advanceRecurrence' AND undone_at IS NULL`
    )
    .all() as Array<{ id: string; entity_id: string; payload: string; created_at: string }>
  for (const entry of advances) {
    const before = advancedTask(entry.payload, entry.entity_id)
    const row = completionRow(
      advanceCompletionId(entry.id),
      {
        id: entry.entity_id,
        projectId: before?.projectId ?? null,
        content: before?.content ?? '',
        priority: before?.priority ?? 4,
        dueDate: before?.dueDate ?? null,
        isRecurring: true
      },
      entry.created_at
    )
    if (row) insertIfNew(connection, row)
  }
}

/** The task as it was before the advance, from a stored payload. */
function advancedTask(raw: string, taskId: string): Partial<CompletedTaskFields> | null {
  try {
    const payload = JSON.parse(raw) as { before?: unknown }
    if (!Array.isArray(payload.before)) return null
    const snapshots = payload.before.filter(
      (item): item is Partial<CompletedTaskFields> => typeof item === 'object' && item !== null
    )
    return snapshots.find((snapshot) => snapshot.id === taskId) ?? snapshots[0] ?? null
  } catch {
    return null
  }
}
