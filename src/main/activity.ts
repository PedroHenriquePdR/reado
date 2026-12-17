import type { ActivityEventType, ActivityObjectType } from '@shared/types'

/**
 * Activity (plan E25e): the original's events (added, updated, completed,
 * uncompleted, deleted, archived, unarchived, moved) for tasks, projects,
 * sections and comments, derived from a history payload. Pure, so the rules
 * are tested without a database; the recorder fills the rest.
 */
export interface ActivityDraft {
  objectType: ActivityObjectType
  objectId: string
  eventType: ActivityEventType
  title: string
  projectId: string | null
  /** The task itself, or the task of a comment (the task's history). */
  taskId: string | null
}

type Record_ = Record<string, unknown>

const isRecord = (value: unknown): value is Record_ => typeof value === 'object' && value !== null && !Array.isArray(value)
const asArray = (value: unknown): Record_[] => (Array.isArray(value) ? value.filter(isRecord) : isRecord(value) ? [value] : [])

/** Task fields whose change is an "updated" event (order is not). */
const TASK_FIELDS = [
  'content',
  'description',
  'priority',
  'dueDate',
  'dueDatetime',
  'dueString',
  'recurrence',
  'deadline',
  'durationAmount',
  'labelIds'
] as const

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

/** One change of one record: before and after, either may be missing. */
function lifecycle(
  before: Record_ | undefined,
  after: Record_ | undefined,
  keys: { deleted: string; archived: string }
): ActivityEventType | null {
  const wasThere = before !== undefined && !before[keys.deleted]
  const isThere = after !== undefined && !after[keys.deleted]
  if (!wasThere && isThere) return 'added'
  if (wasThere && !isThere) return 'deleted'
  if (!wasThere && !isThere) return null
  if (!before![keys.archived] && after![keys.archived]) return 'archived'
  if (before![keys.archived] && !after![keys.archived]) return 'unarchived'
  return null
}

function taskEvents(payload: Record_, action: string): ActivityDraft[] {
  const before = new Map(asArray(payload.before).map((item) => [String(item.id), item]))
  const after = new Map(asArray(payload.after).map((item) => [String(item.id), item]))
  const events: ActivityDraft[] = []
  const added = isRecord(payload.completions) ? asArray(payload.completions.added) : []
  const completed = new Set(added.map(row => row.task_id))
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const b = before.get(id)
    const a = after.get(id)
    let type = lifecycle(b, a, { deleted: 'deletedAt', archived: 'archivedAt' })
    if (!type && b && a) {
      if (!b.isCompleted && a.isCompleted) type = 'completed'
      else if (b.isCompleted && !a.isCompleted) type = 'uncompleted'
      // Restarting from completion can yield the very same due instant.
      else if ((action === 'task.complete' || action === 'task.advanceRecurrence') &&
        (completed.has(id) || !same(b.dueDate, a.dueDate) || !same(b.dueDatetime, a.dueDatetime))) type = 'completed'
      else if (!same(b.projectId, a.projectId) || !same(b.sectionId, a.sectionId) || !same(b.parentId, a.parentId)) type = 'moved'
      else if (TASK_FIELDS.some((field) => !same(b[field], a[field]))) type = 'updated'
    }
    if (!type) continue
    const record = a ?? b!
    events.push({
      objectType: 'task',
      objectId: id,
      eventType: type,
      title: String(record.content ?? ''),
      projectId: (record.projectId as string | null) ?? null,
      taskId: id
    })
  }
  return events
}

function projectEvents(payload: Record_): ActivityDraft[] {
  const project = (bundle: Record_): Record_ | undefined => (isRecord(bundle.project) ? bundle.project : undefined)
  const before = new Map(asArray(payload.before).map((bundle) => [String(project(bundle)?.id), project(bundle)]))
  const after = new Map(asArray(payload.after).map((bundle) => [String(project(bundle)?.id), project(bundle)]))
  const events: ActivityDraft[] = []
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const b = before.get(id)
    const a = after.get(id)
    let type = lifecycle(b, a, { deleted: 'deletedAt', archived: 'archivedAt' })
    if (!type && b && a) {
      if (!same(b.parentId, a.parentId)) type = 'moved'
      else if (!same(b.name, a.name) || !same(b.color, a.color) || !same(b.viewStyle, a.viewStyle) || !same(b.description, a.description)) type = 'updated'
    }
    if (!type) continue
    const record = a ?? b!
    events.push({ objectType: 'project', objectId: id, eventType: type, title: String(record.name ?? ''), projectId: id, taskId: null })
  }
  return events
}

function sectionEvents(payload: Record_): ActivityDraft[] {
  const before = new Map(asArray(payload.before).map((row) => [String(row.id), row]))
  const after = new Map(asArray(payload.after).map((row) => [String(row.id), row]))
  const events: ActivityDraft[] = []
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const b = before.get(id)
    const a = after.get(id)
    let type = lifecycle(b, a, { deleted: 'deleted_at', archived: 'archived_at' })
    if (!type && b && a) {
      if (!same(b.project_id, a.project_id)) type = 'moved'
      else if (!same(b.name, a.name)) type = 'updated'
    }
    if (!type) continue
    const record = a ?? b!
    events.push({
      objectType: 'section',
      objectId: id,
      eventType: type,
      title: String(record.name ?? ''),
      projectId: (record.project_id as string | null) ?? null,
      taskId: null
    })
  }
  return events
}

function commentEvents(entityId: string, operation: string, payload: Record_): ActivityDraft[] {
  // Project and Inbox posts carry an explicit null task. An import uses rows.
  if (operation === 'create' && (typeof payload.taskId === 'string' || payload.taskId === null)) {
    const projectId = typeof payload.projectId === 'string' ? payload.projectId : null
    return [{ objectType: 'comment', objectId: entityId, eventType: 'added', title: '', projectId, taskId: payload.taskId }]
  }
  const b = isRecord(payload.before) ? payload.before : undefined
  const a = isRecord(payload.after) ? payload.after : undefined
  const type = lifecycle(b, a, { deleted: 'deleted_at', archived: 'archived_at' }) ?? (b && a && !same(b.content, a.content) ? 'updated' : null)
  // The original has no "comment updated" event: only added and deleted.
  if (type !== 'added' && type !== 'deleted') return []
  const record = a ?? b!
  return [
    {
      objectType: 'comment',
      objectId: String(record.id ?? entityId),
      eventType: type,
      title: '',
      projectId: null,
      taskId: (record.task_id as string | null) ?? null
    }
  ]
}

/** Events for one history entry (a batch gives one set per item). */
export function deriveActivity(
  entityType: string,
  operation: string,
  payload: unknown,
  action: string,
  entityId = ''
): ActivityDraft[] {
  // Order alone is no event (the field rules skip it), as in the original;
  // a reorder that changes the section or the parent is a move.
  if (!isRecord(payload)) return []
  if (entityType === 'batch' || payload.entity === 'batch') {
    return asArray(payload.items).flatMap((item) =>
      deriveActivity(typeof item.entity === 'string' ? item.entity : 'task', operation, item, action, entityId)
    )
  }
  const entity = typeof payload.entity === 'string' ? payload.entity : entityType
  if (entity === 'task') return taskEvents(payload, action)
  if (entity === 'project') return projectEvents(payload)
  if (entity === 'section') return sectionEvents(payload)
  if (entity === 'comment') return commentEvents(entityId, operation, payload)
  return []
}
