import type { TaskSnapshot } from './db/tasks'

export interface TaskHistoryPayload {
  undoable: true
  action: 'create' | 'update' | 'delete'
  label: string
  before: TaskSnapshot[] | null
  after: TaskSnapshot[] | null
}

export type HistoryDirection = 'undo' | 'redo'

export interface HistoryPlan {
  action: 'restore' | 'delete' | 'none'
  snapshots: TaskSnapshot[]
}

function isSnapshotArray(value: unknown): value is TaskSnapshot[] {
  if (!Array.isArray(value)) return false
  return value.every(
    (entry) =>
      entry !== null &&
      typeof entry === 'object' &&
      typeof (entry as { id?: unknown }).id === 'string'
  )
}

export function parseTaskHistoryPayload(raw: string): TaskHistoryPayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<TaskHistoryPayload>
    if (parsed.undoable !== true) return null
    if (parsed.action !== 'create' && parsed.action !== 'update' && parsed.action !== 'delete') {
      return null
    }
    if (typeof parsed.label !== 'string') return null
    const before = parsed.before === null ? null : parsed.before
    const after = parsed.after === null ? null : parsed.after
    if (before !== null && !isSnapshotArray(before)) return null
    if (after !== null && !isSnapshotArray(after)) return null
    return {
      undoable: true,
      action: parsed.action,
      label: parsed.label,
      before,
      after
    }
  } catch {
    return null
  }
}

export function planHistory(
  payload: TaskHistoryPayload,
  direction: HistoryDirection
): HistoryPlan {
  const snapshots = direction === 'undo' ? payload.before : payload.after
  if (snapshots && snapshots.length > 0) {
    return { action: 'restore', snapshots }
  }

  const removed = direction === 'undo' ? payload.after : payload.before
  if (removed && removed.length > 0) {
    return { action: 'delete', snapshots: removed }
  }

  return { action: 'none', snapshots: [] }
}
