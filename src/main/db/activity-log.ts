import type Database from 'better-sqlite3'
import type { ActivityQuery } from '@shared/api'
import type { ActivityEvent, ActivityEventType, ActivityObjectType } from '@shared/types'
import type { ActivityDraft } from '../activity'
import { getSqlite } from './database'

/** Decision 14: the activity keeps the newest 100,000 events. */
export const ACTIVITY_RETENTION = 100_000

/**
 * Record a comment in the project it belongs to, directly or through its
 * task. Soft-deleted rows keep these links for undo and redo.
 */
export function recordActivity(connection: Database.Database, drafts: ActivityDraft[], at: string): void {
  if (drafts.length === 0) return
  const target = connection.prepare(`
    SELECT c.task_id, COALESCE(c.project_id, t.project_id) AS project_id
    FROM comments c LEFT JOIN tasks t ON t.id = c.task_id WHERE c.id = ?
  `)
  const insert = connection.prepare(
    `INSERT INTO activity_log (event_date, object_type, object_id, event_type, title, project_id, task_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
  for (const draft of drafts) {
    const origin = draft.objectType === 'comment'
      ? target.get(draft.objectId) as { project_id: string | null; task_id: string | null } | undefined
      : undefined
    insert.run(at, draft.objectType, draft.objectId, draft.eventType, draft.objectType === 'comment' ? '' : draft.title,
      origin ? origin.project_id : draft.projectId, origin ? origin.task_id : draft.taskId)
  }
  connection
    .prepare('DELETE FROM activity_log WHERE id <= (SELECT MAX(id) FROM activity_log) - ?')
    .run(ACTIVITY_RETENTION)
}

interface ActivityRow {
  id: number
  event_date: string
  object_type: ActivityObjectType
  object_id: string
  event_type: ActivityEventType
  title: string
  project_id: string | null
  task_id: string | null
}

/** Newest first, a page at a time; `nextBefore` asks for the next page. */
export function listActivity(query: ActivityQuery = {}): { items: ActivityEvent[]; nextBefore: number | null } {
  const where: string[] = []
  const params: unknown[] = []
  if (query.projectId === 'inbox') where.push('project_id IS NULL')
  else if (query.projectId) {
    where.push('project_id = ?')
    params.push(query.projectId)
  }
  if (query.taskId) {
    where.push('task_id = ?')
    params.push(query.taskId)
  }
  if (query.eventTypes?.length) {
    where.push(`event_type IN (${query.eventTypes.map(() => '?').join(', ')})`)
    params.push(...query.eventTypes)
  }
  if (query.objectTypes?.length) {
    where.push(`object_type IN (${query.objectTypes.map(() => '?').join(', ')})`)
    params.push(...query.objectTypes)
  }
  if (query.kinds?.length) {
    where.push(`(object_type || ':' || event_type) IN (${query.kinds.map(() => '?').join(', ')})`)
    params.push(...query.kinds)
  }
  if (query.from) {
    where.push('event_date >= ?')
    params.push(new Date(`${query.from}T00:00:00`).toISOString())
  }
  if (query.to) {
    // Construct the next civil midnight directly. The first hour of the
    // selected day can be missing, and ISO expanded years sort before 0001.
    const [year, month, day] = query.to.split('-').map(Number)
    const end = new Date(year, month - 1, day + 1)
    if (end.getUTCFullYear() <= 9999) {
      where.push('event_date < ?')
      params.push(end.toISOString())
    }
  }
  if (query.before !== undefined) {
    where.push('id < ?')
    params.push(query.before)
  }
  const limit = Math.min(Math.max(query.limit ?? 50, 1), 500)
  const rows = getSqlite()
    .prepare(
      `SELECT id, event_date, object_type, object_id, event_type, title, project_id, task_id
         FROM activity_log ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
        ORDER BY id DESC LIMIT ?`
    )
    .all(...params, limit + 1) as ActivityRow[]
  const page = rows.slice(0, limit)
  return {
    items: page.map((row) => ({
      id: row.id,
      eventDate: row.event_date,
      objectType: row.object_type,
      objectId: row.object_id,
      eventType: row.event_type,
      // Legacy activity rows could store the deleted comment as their title.
      title: row.object_type === 'comment' ? '' : row.title,
      projectId: row.project_id,
      taskId: row.task_id
    })),
    nextBefore: rows.length > limit ? page[page.length - 1].id : null
  }
}
