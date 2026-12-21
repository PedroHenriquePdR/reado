import type { AttachmentRowRaw } from './db/comments'
import type { TaskSnapshot } from './db/tasks'
import type { ProjectBundle } from './db/project-snapshots'
import type { LabelBundle } from './db/labels'
import type { ReminderTime } from './db/reminders'
import type { CommentRow } from './db/comments'
import type { Row, RowEntity } from './db/rows'
import {
  advanceCompletionId,
  completionRow,
  taskCompletionId,
  type CompletionRow
} from './db/completions-backfill'

export interface TaskHistoryPayload {
  undoable: true
  entity?: 'task'
  action: 'create' | 'update' | 'delete'
  label: string
  before: TaskSnapshot[] | null
  after: TaskSnapshot[] | null
  /** Completion rows the action added/removed (plan E7b); undo inverts them. */
  completions?: { added: CompletionRow[]; removed: CompletionRow[] }
  /** Reminder times a due change moved (E21): undo writes `before` back, redo `after`. */
  reminders?: { before: ReminderTime[]; after: ReminderTime[] }
}

export interface ProjectHistoryPayload {
  undoable: true
  entity: 'project'
  action: 'create' | 'update' | 'move' | 'delete' | 'reorder' | 'archive' | 'restore'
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

/** Import, edit or deletion of a comment (E116, E19a, E19f/E24c): the row before and after. */
export interface CommentHistoryPayload {
  undoable: true
  entity: 'comment'
  action: 'create' | 'update' | 'delete'
  label: string
  before: CommentRow
  after: CommentRow
  /** Attachments the edit took out (plan E68): back on undo, out again on redo. */
  removedAttachments?: AttachmentRowRaw[]
}

/** Rows of sections, filters, reminders or templates, before and after (plan E24). */
export interface RowHistoryPayload {
  undoable: true
  entity: RowEntity
  action: 'create' | 'update' | 'delete' | 'reorder'
  label: string
  before: Row[]
  after: Row[]
}

export type HistoryPayload =
  | TaskHistoryPayload
  | ProjectHistoryPayload
  | LabelHistoryPayload
  | CommentHistoryPayload
  | RowHistoryPayload

const ROW_ENTITIES: ReadonlySet<string> = new Set(['section', 'filter', 'reminder', 'template'])

/** Whether a payload is a task's (the only kind with completions and reminder times). */
function isTaskPayload(payload: HistoryPayload): payload is TaskHistoryPayload {
  return payload.entity === undefined || payload.entity === 'task'
}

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
    value.every((entry) =>
      isRecord(entry) && typeof entry.id === 'string' &&
      (entry.dueLocalTime == null || typeof entry.dueLocalTime === 'string')
    )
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
  const completions = normalizeCompletions(parsed.completions)
  const reminders = normalizeReminders(parsed.reminders)
  return {
    undoable: true,
    entity: 'task',
    action: parsed.action,
    label: parsed.label,
    before,
    after,
    ...(completions ? { completions } : {}),
    ...(reminders ? { reminders } : {})
  }
}

function isReminderTimeArray(value: unknown): value is ReminderTime[] {
  return (
    Array.isArray(value) &&
    value.every(
      (row) =>
        isRecord(row) &&
        typeof row.id === 'string' &&
        typeof row.remindAt === 'string' &&
        (row.firedAt === null || typeof row.firedAt === 'string') &&
        (row.deletedAt == null || typeof row.deletedAt === 'string')
    )
  )
}

function normalizeReminders(value: unknown): TaskHistoryPayload['reminders'] | undefined {
  if (!isRecord(value)) return undefined
  if (!isReminderTimeArray(value.before) || !isReminderTimeArray(value.after)) return undefined
  return { before: value.before, after: value.after }
}

/** Reminder times to write back when undoing or redoing a task payload (E21). */
export function planReminders(payload: HistoryPayload, direction: HistoryDirection): ReminderTime[] {
  if (!isTaskPayload(payload) || !payload.reminders) return []
  return direction === 'undo' ? payload.reminders.before : payload.reminders.after
}

function isCompletionRowArray(value: unknown): value is CompletionRow[] {
  return (
    Array.isArray(value) &&
    value.every(
      (row) =>
        isRecord(row) &&
        typeof row.id === 'string' &&
        typeof row.task_id === 'string' &&
        typeof row.completed_at === 'string' &&
        typeof row.completed_day === 'string' &&
        (row.focusSessionIds === undefined ||
          (Array.isArray(row.focusSessionIds) && row.focusSessionIds.every(id => typeof id === 'string')))
    )
  )
}

function normalizeCompletions(
  value: unknown
): TaskHistoryPayload['completions'] | undefined {
  if (!isRecord(value)) return undefined
  if (!isCompletionRowArray(value.added) || !isCompletionRowArray(value.removed)) return undefined
  return { added: value.added, removed: value.removed }
}

/** The journal entry a payload came from (legacy entries need it). */
export interface HistoryEntryRef {
  id: string
  entityId: string
  createdAt: string
}

const NO_COMPLETIONS = { added: [], removed: [] }

/**
 * Entries written before the completions log (v0.3.x) carry no
 * `completions`: rebuild them from the snapshots with the ids the migration
 * backfill used, so undoing an old completion also takes back its row.
 */
function legacyCompletions(
  payload: TaskHistoryPayload,
  entry: HistoryEntryRef | undefined
): NonNullable<TaskHistoryPayload['completions']> {
  if (payload.label === 'Avançar recorrência') {
    const before =
      payload.before?.find((snapshot) => snapshot.id === entry?.entityId) ?? payload.before?.[0]
    if (!entry || !before) return NO_COMPLETIONS
    const row = completionRow(
      advanceCompletionId(entry.id),
      { ...before, isRecurring: true },
      entry.createdAt
    )
    return row ? { added: [row], removed: [] } : NO_COMPLETIONS
  }
  if (payload.label !== 'Concluir tarefa' && payload.label !== 'Reabrir tarefa') {
    return NO_COMPLETIONS
  }
  const added: CompletionRow[] = []
  const removed: CompletionRow[] = []
  const beforeById = new Map((payload.before ?? []).map((snapshot) => [snapshot.id, snapshot]))
  for (const after of payload.after ?? []) {
    const before = beforeById.get(after.id)
    if (!before) continue
    if (!before.isCompleted && after.isCompleted && after.completedAt) {
      const row = completionRow(taskCompletionId(after.id, after.completedAt), before, after.completedAt)
      if (row) added.push(row)
    } else if (before.isCompleted && before.completedAt && !after.isCompleted) {
      const row = completionRow(
        taskCompletionId(before.id, before.completedAt),
        before,
        before.completedAt
      )
      if (row) removed.push(row)
    }
  }
  return { added, removed }
}

/**
 * Completion rows to insert/delete when undoing or redoing a task payload:
 * undo takes back what the action added and restores what it removed.
 */
export function planCompletions(
  payload: HistoryPayload,
  direction: HistoryDirection,
  entry?: HistoryEntryRef
): { insert: CompletionRow[]; remove: string[] } {
  if (!isTaskPayload(payload)) return { insert: [], remove: [] }
  const { added, removed } = payload.completions ?? legacyCompletions(payload, entry)
  return direction === 'undo'
    ? { insert: removed, remove: added.map((row) => row.id) }
    : { insert: added, remove: removed.map((row) => row.id) }
}

function normalizeProject(
  parsed: Record<string, unknown>
): ProjectHistoryPayload | null {
  if (parsed.undoable !== true) return null
  const actions = ['create', 'update', 'move', 'delete', 'reorder', 'archive', 'restore'] as const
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
  // Entries from before v20 have no project description (plan E55).
  const withDescription = (bundles: ProjectBundle[] | null): ProjectBundle[] | null =>
    bundles?.map((bundle) => ({
      ...bundle,
      project: { ...bundle.project, description: bundle.project.description ?? '' }
    })) ?? null
  return {
    undoable: true,
    entity: 'project',
    action: parsed.action as ProjectHistoryPayload['action'],
    label: parsed.label,
    before: withDescription(before),
    after: withDescription(after)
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

function isCommentRow(value: unknown): value is CommentRow {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.content === 'string' &&
    typeof value.updated_at === 'string' &&
    (value.deleted_at === null || typeof value.deleted_at === 'string')
  )
}

function normalizeComment(parsed: Record<string, unknown>): CommentHistoryPayload | null {
  if (parsed.undoable !== true || (parsed.action !== 'create' && parsed.action !== 'update' && parsed.action !== 'delete')) return null
  if (typeof parsed.label !== 'string' || !isCommentRow(parsed.before) || !isCommentRow(parsed.after)) return null
  const removed = Array.isArray(parsed.removedAttachments)
    ? (parsed.removedAttachments.filter(
        (row) => isRecord(row) && typeof row.id === 'string' && typeof row.file_path === 'string'
      ) as AttachmentRowRaw[])
    : undefined
  return {
    undoable: true,
    entity: 'comment',
    action: parsed.action,
    label: parsed.label,
    before: parsed.before,
    after: parsed.after,
    ...(removed && removed.length ? { removedAttachments: removed } : {})
  }
}

function isRowArray(value: unknown): value is Row[] {
  return Array.isArray(value) && value.every((row) => isRecord(row) && typeof row.id === 'string')
}

function normalizeRows(parsed: Record<string, unknown>): RowHistoryPayload | null {
  const actions = ['create', 'update', 'delete', 'reorder'] as const
  if (parsed.undoable !== true || !actions.includes(parsed.action as (typeof actions)[number])) return null
  if (typeof parsed.label !== 'string' || !isRowArray(parsed.before) || !isRowArray(parsed.after)) return null
  return {
    undoable: true,
    entity: parsed.entity as RowEntity,
    action: parsed.action as RowHistoryPayload['action'],
    label: parsed.label,
    before: parsed.before,
    after: parsed.after
  }
}

/**
 * Rows an undo or redo writes back, and the ids it removes: undo restores
 * `before` and removes what only `after` had (a creation); redo the opposite.
 */
export function planRows(
  payload: HistoryPayload,
  direction: HistoryDirection
): { entity: RowEntity; write: Row[]; remove: string[] } | null {
  if (!ROW_ENTITIES.has(payload.entity ?? '')) return null
  const rows = payload as RowHistoryPayload
  const write = direction === 'undo' ? rows.before : rows.after
  const other = direction === 'undo' ? rows.after : rows.before
  const kept = new Set(write.map((row) => row.id))
  return { entity: rows.entity, write, remove: other.map((row) => row.id).filter((id) => !kept.has(id)) }
}

/** The comment row an undo or redo writes back. */
export function planComment(payload: HistoryPayload, direction: HistoryDirection): CommentRow | null {
  if (payload.entity !== 'comment') return null
  return direction === 'undo' ? payload.before : payload.after
}

function normalizeSingle(parsed: Record<string, unknown>): HistoryPayload | null {
  if (parsed.entity === 'comment') return normalizeComment(parsed)
  if (typeof parsed.entity === 'string' && ROW_ENTITIES.has(parsed.entity)) return normalizeRows(parsed)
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
    return normalizeSingle(parsed)
  } catch {
    return null
  }
}

export function planHistory(
  payload: HistoryPayload,
  direction: HistoryDirection
): HistoryPlan {
  if (payload.entity === 'comment' || ROW_ENTITIES.has(payload.entity ?? '')) {
    return { entity: 'task', action: 'none', taskSnapshots: [], projectBundles: [], labelBundles: [], restoreLabelLinks: false }
  }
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

  if (!isTaskPayload(payload)) {
    return { entity: 'task', action: 'none', taskSnapshots: [], projectBundles: [], labelBundles: [], restoreLabelLinks: false }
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
