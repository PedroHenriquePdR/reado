import type { TaskSnapshot } from './db/tasks'
import type { ProjectBundle } from './db/project-snapshots'
import type { LabelBundle } from './db/labels'

export interface TaskHistoryPayload {
  undoable: true
  entity?: 'task'
  action: 'create' | 'update' | 'delete'
  label: string
  before: TaskSnapshot[] | null
  after: TaskSnapshot[] | null
}

export interface ProjectHistoryPayload {
  undoable: true
  entity: 'project'
  action: 'create' | 'update' | 'delete' | 'reorder' | 'archive' | 'restore'
  label: string
  before: ProjectBundle[] | null
  after: ProjectBundle[] | null
}

export interface LabelHistoryPayload {
  undoable: true
  entity: 'label'
  action: 'create' | 'update' | 'delete' | 'reorder'
  label: string
  before: LabelBundle[] | null
  after: LabelBundle[] | null
}

export type HistoryPayload = TaskHistoryPayload | ProjectHistoryPayload | LabelHistoryPayload

/**
 * One undo step made of several changes (written by mutation(), e.g. a bulk
 * completion). Undo applies the items in reverse order, redo in order.
 */
export interface BatchHistoryPayload {
  undoable: true
  entity: 'batch'
  action: string
  label: string
  items: HistoryPayload[]
}

export type StoredHistoryPayload = HistoryPayload | BatchHistoryPayload

export type HistoryDirection = 'undo' | 'redo'

export interface HistoryPlan {
  entity: 'task' | 'project' | 'label'
  action: 'restore' | 'delete' | 'none'
  taskSnapshots: TaskSnapshot[]
  projectBundles: ProjectBundle[]
  labelBundles: LabelBundle[]
  /**
   * Whether restoring label bundles may rewrite task links. Only label
   * create/delete payloads capture the real links; update/reorder payloads
   * store `taskIds: []` meaning "not captured", so restoring them must keep
   * the current links (older versions wiped every link here).
   */
  restoreLabelLinks: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object'
}

function isTaskSnapshotArray(value: unknown): value is TaskSnapshot[] {
  return (
    Array.isArray(value) &&
    value.every((entry) => isRecord(entry) && typeof entry.id === 'string')
  )
}

function isSectionSnapshot(value: unknown): boolean {
  return isRecord(value) && typeof value.id === 'string' && typeof value.projectId === 'string'
}

function isLabelBundleArray(value: unknown): value is LabelBundle[] {
  return (
    Array.isArray(value) &&
    value.every(
      (entry) =>
        isRecord(entry) &&
        isRecord(entry.label) &&
        typeof entry.label.id === 'string' &&
        Array.isArray(entry.taskIds) &&
        entry.taskIds.every((taskId) => typeof taskId === 'string')
    )
  )
}

function isProjectBundleArray(value: unknown): value is ProjectBundle[] {
  return (
    Array.isArray(value) &&
    value.every(
      (entry) =>
        isRecord(entry) &&
        isRecord(entry.project) &&
        typeof entry.project.id === 'string' &&
        Array.isArray(entry.sections) &&
        entry.sections.every(isSectionSnapshot) &&
        isTaskSnapshotArray(entry.tasks)
    )
  )
}

function normalizeTask(parsed: Record<string, unknown>): TaskHistoryPayload | null {
  if (parsed.undoable !== true) return null
  if (parsed.action !== 'create' && parsed.action !== 'update' && parsed.action !== 'delete') {
    return null
  }
  if (typeof parsed.label !== 'string') return null
  const before = parsed.before === null ? null : parsed.before
  const after = parsed.after === null ? null : parsed.after
  if (before !== null && !isTaskSnapshotArray(before)) return null
  if (after !== null && !isTaskSnapshotArray(after)) return null
  return {
    undoable: true,
    entity: 'task',
    action: parsed.action,
    label: parsed.label,
    before,
    after
  }
}

function normalizeProject(
  parsed: Record<string, unknown>
): ProjectHistoryPayload | null {
  if (parsed.undoable !== true) return null
  const actions = ['create', 'update', 'delete', 'reorder', 'archive', 'restore'] as const
  if (
    typeof parsed.action !== 'string' ||
    !actions.includes(parsed.action as (typeof actions)[number])
  ) {
    return null
  }
  if (typeof parsed.label !== 'string') return null
  const before = parsed.before === null ? null : parsed.before
  const after = parsed.after === null ? null : parsed.after
  if (before !== null && !isProjectBundleArray(before)) return null
  if (after !== null && !isProjectBundleArray(after)) return null
  return {
    undoable: true,
    entity: 'project',
    action: parsed.action as ProjectHistoryPayload['action'],
    label: parsed.label,
    before,
    after
  }
}

function normalizeLabel(
  parsed: Record<string, unknown>
): LabelHistoryPayload | null {
  if (parsed.undoable !== true) return null
  const actions = ['create', 'update', 'delete', 'reorder'] as const
  if (
    typeof parsed.action !== 'string' ||
    !actions.includes(parsed.action as (typeof actions)[number])
  ) {
    return null
  }
  if (typeof parsed.label !== 'string') return null
  const before = parsed.before === null ? null : parsed.before
  const after = parsed.after === null ? null : parsed.after
  if (before !== null && !isLabelBundleArray(before)) return null
  if (after !== null && !isLabelBundleArray(after)) return null
  return {
    undoable: true,
    entity: 'label',
    action: parsed.action as LabelHistoryPayload['action'],
    label: parsed.label,
    before,
    after
  }
}

export function parseTaskHistoryPayload(raw: string): TaskHistoryPayload | null {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!isRecord(parsed)) return null
    if (parsed.entity !== undefined && parsed.entity !== 'task') return null
    return normalizeTask(parsed)
  } catch {
    return null
  }
}

export function parseLabelHistoryPayload(raw: string): LabelHistoryPayload | null {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!isRecord(parsed)) return null
    return normalizeLabel(parsed)
  } catch {
    return null
  }
}

export function parseProjectHistoryPayload(raw: string): ProjectHistoryPayload | null {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!isRecord(parsed)) return null
    return normalizeProject(parsed)
  } catch {
    return null
  }
}

function normalizeSingle(parsed: Record<string, unknown>): HistoryPayload | null {
  if (parsed.entity === 'project') return normalizeProject(parsed)
  if (parsed.entity === 'label') return normalizeLabel(parsed)
  if (parsed.entity === undefined || parsed.entity === 'task') return normalizeTask(parsed)
  return null
}

/** Parses any stored change_log payload, including batches. */
export function parseStoredHistoryPayload(raw: string): StoredHistoryPayload | null {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!isRecord(parsed)) return null
    if (parsed.entity !== 'batch') return normalizeSingle(parsed)
    if (parsed.undoable !== true || !Array.isArray(parsed.items) || parsed.items.length === 0) {
      return null
    }
    const items: HistoryPayload[] = []
    for (const item of parsed.items) {
      const normalized = isRecord(item) ? normalizeSingle(item) : null
      if (!normalized) return null
      items.push(normalized)
    }
    return {
      undoable: true,
      entity: 'batch',
      action: typeof parsed.action === 'string' ? parsed.action : 'legacy',
      label: typeof parsed.label === 'string' ? parsed.label : '',
      items
    }
  } catch {
    return null
  }
}

export function parseHistoryPayload(raw: string): HistoryPayload | null {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!isRecord(parsed)) return null
    if (parsed.entity === 'project') return normalizeProject(parsed)
    if (parsed.entity === 'label') return normalizeLabel(parsed)
    if (parsed.entity === undefined || parsed.entity === 'task') {
      return normalizeTask(parsed)
    }
    return null
  } catch {
    return null
  }
}

export function planHistory(
  payload: HistoryPayload,
  direction: HistoryDirection
): HistoryPlan {
  if (payload.entity === 'project') {
    const selected = direction === 'undo' ? payload.before : payload.after
    if (selected && selected.length > 0) {
      return {
        entity: 'project',
        action: 'restore',
        taskSnapshots: [],
        projectBundles: selected,
        labelBundles: [],
        restoreLabelLinks: false
      }
    }
    const removed = direction === 'undo' ? payload.after : payload.before
    if (removed && removed.length > 0) {
      return {
        entity: 'project',
        action: 'delete',
        taskSnapshots: [],
        projectBundles: removed,
        labelBundles: [],
        restoreLabelLinks: false
      }
    }
    return {
      entity: 'project',
      action: 'none',
      taskSnapshots: [],
      projectBundles: [],
      labelBundles: [],
      restoreLabelLinks: false
    }
  }

  if (payload.entity === 'label') {
    const selected = direction === 'undo' ? payload.before : payload.after
    if (selected && selected.length > 0) {
      return {
        entity: 'label',
        action: 'restore',
        taskSnapshots: [],
        projectBundles: [],
        labelBundles: selected,
        restoreLabelLinks: payload.action === 'create' || payload.action === 'delete'
      }
    }
    const removed = direction === 'undo' ? payload.after : payload.before
    if (removed && removed.length > 0) {
      return {
        entity: 'label',
        action: 'delete',
        taskSnapshots: [],
        projectBundles: [],
        labelBundles: removed,
        restoreLabelLinks: false
      }
    }
    return {
      entity: 'label',
      action: 'none',
      taskSnapshots: [],
      projectBundles: [],
      labelBundles: [],
      restoreLabelLinks: false
    }
  }

  const snapshots = direction === 'undo' ? payload.before : payload.after
  if (snapshots && snapshots.length > 0) {
    return {
      entity: 'task',
      action: 'restore',
      taskSnapshots: snapshots,
      projectBundles: [],
      labelBundles: [],
      restoreLabelLinks: false
    }
  }
  const removed = direction === 'undo' ? payload.after : payload.before
  if (removed && removed.length > 0) {
    return {
      entity: 'task',
      action: 'delete',
      taskSnapshots: removed,
      projectBundles: [],
      labelBundles: [],
      restoreLabelLinks: false
    }
  }
  return {
    entity: 'task',
    action: 'none',
    taskSnapshots: [],
    projectBundles: [],
    labelBundles: [],
    restoreLabelLinks: false
  }
}
