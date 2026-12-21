import { and, asc, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm'
import type {
  BulkTaskAction,
  CreateTaskInput,
  MoveTasksInput,
  ReorderTasksInput,
  TaskChanges,
  ToggleTaskInput,
  UpdateTaskInput,
  PickedFile
} from '@shared/api'
import { effectiveDatetime, localClock, storedClock } from '@shared/floating-time'
import { normalizeDuePatch } from '@shared/due'
import { formatDateKey, localTimeZone } from '@shared/date'
import { firstOccurrenceOnOrAfter, invalidSeriesStart, nextOccurrence } from '@shared/recurrence'
import type { ArchivedTask, Task } from '@shared/types'
import { getDatabase, getSqlite, type AppDatabase } from './database'
import { atomic, logChange, mutation, newId, nextOrder, nowIso } from './helpers'
import {
  recordCompletion,
  removeLatestCompletion,
  type CompletionRow
} from './completions'
import { ensureLabel, findLabelByName } from './labels'
import { normalizeText } from '@shared/text'
import { createProject } from './projects'
import { createSection } from './sections'
import { assertParent, descendantIds, endOrder, propagateContainer } from './task-tree'
import { applyReminderEdits, listReminderTimes, syncAutoReminder, writeReminderTimes, type ReminderTime } from './reminders'
import { getSettings } from './settings'
import { planCopies } from './duplicate-plan'
import { createComment } from './comments'
import { isUncompletable, postponeDue } from '@shared/postpone'
import { planReminderShift } from '@shared/reminders'
import { reminderChanges } from '../reminder-shift'
import { LIMITS } from '@shared/limits'
import { taskLabels, tasks } from './schema'
import { AppError, isAppError } from '@shared/errors'

export interface TaskSnapshot extends Task {
  /** Raw instant and civil time. Older log entries only have the instant. */
  dueLocalTime?: string | null
  deletedAt: string | null
  archivedAt: string | null
}

function toTask(row: typeof tasks.$inferSelect, labelIds: string[]): Task {
  return {
    id: row.id,
    content: row.content,
    description: row.description,
    projectId: row.projectId,
    sectionId: row.sectionId,
    parentId: row.parentId,
    priority: (row.priority >= 1 && row.priority <= 4 ? row.priority : 4) as Task['priority'],
    dueDate: row.dueDate,
    deadline: row.deadline ?? null,
    durationAmount: row.durationAmount ?? null,
    durationUnit: row.durationUnit === 'minute' || row.durationUnit === 'day' ? row.durationUnit : null,
    dueDatetime: effectiveDatetime(row),
    dueLocalTime: row.dueLocalTime,
    dueTimezone: row.dueTimezone,
    dueString: row.dueString,
    isRecurring: row.isRecurring,
    recurrence: row.recurrence,
    recurrenceMode: row.recurrenceMode === 'completion' ? 'completion' : 'due',
    childOrder: row.childOrder,
    dayOrder: row.dayOrder ?? null,
    isCompleted: row.isCompleted,
    completedAt: row.completedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    labelIds
  }
}

/** A deadline is a day (AAAA-MM-DD); with a time it is refused, as in the original (plan E42a). */
function checkedDeadline(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  // Check the civil date in UTC so a local clock transition cannot affect it.
  const midnight = new Date(`${value}T00:00:00.000Z`)
  if (!Number.isFinite(midnight.getTime()) || midnight.toISOString().slice(0, 10) !== value) {
    throw new AppError('task.deadlineDay', 'O prazo é um dia, sem hora')
  }
  return value
}

/** A duration in minutes, 1–1,439, as in the original (plan E43a); days only come from an import. */
function checkedDuration(
  amount: number | null | undefined,
  unit: 'minute' | 'day' | null | undefined
): { durationAmount: number | null; durationUnit: 'minute' | 'day' | null } {
  if (amount === undefined || amount === null) return { durationAmount: null, durationUnit: null }
  const resolved = unit ?? 'minute'
  const max = resolved === 'day' ? 365 : 1_439
  if (!Number.isInteger(amount) || amount < 1 || amount > max) {
    throw new AppError('task.durationRange', 'A duração vai de 1 minuto a 23 h 59')
  }
  return { durationAmount: amount, durationUnit: resolved }
}

// Only the statements belong to the connection. Each call reads the current
// row and labels, including changes made inside an open transaction.
function prepareTaskReads(db: AppDatabase) {
  const id = sql.placeholder('id')
  const task = db.select().from(tasks).where(eq(tasks.id, id)).prepare()
  const labels = db.select().from(taskLabels).where(eq(taskLabels.taskId, id)).prepare()
  return {
    byId: (id: string) => task.get({ id }),
    labelIds: (id: string) => labels.all({ id }).map(link => link.labelId)
  }
}

const readers = new WeakMap<AppDatabase, ReturnType<typeof prepareTaskReads>>()

function taskReads() {
  const db = getDatabase()
  let reads = readers.get(db)
  if (!reads) {
    reads = prepareTaskReads(db)
    readers.set(db, reads)
  }
  return reads
}

export function getTaskSnapshot(id: string): TaskSnapshot | null {
  const reads = taskReads()
  const row = reads.byId(id)
  return row ? snapshotOf(row, reads.labelIds(id)) : null
}

function snapshotOf(row: typeof tasks.$inferSelect, labelIds: string[]): TaskSnapshot {
  return {
    ...toTask(row, labelIds),
    dueDatetime: row.dueDatetime,
    dueLocalTime: row.dueLocalTime,
    deletedAt: row.deletedAt,
    archivedAt: row.archivedAt
  }
}

export function collectTaskSnapshots(id: string): TaskSnapshot[] {
  const rows = getSqlite()
    .prepare(
      `WITH RECURSIVE descendants(id) AS (
         SELECT id FROM tasks WHERE id = ?
         UNION
         SELECT t.id FROM tasks t JOIN descendants d ON t.parent_id = d.id
       )
       SELECT id FROM descendants`
    )
    .all(id) as Array<{ id: string }>
  return rows
    .map((row) => getTaskSnapshot(row.id))
    .filter((snapshot): snapshot is TaskSnapshot => snapshot !== null)
}

export function restoreTaskSnapshots(snapshots: TaskSnapshot[]): void {
  if (snapshots.length === 0) return
  const connection = getSqlite()
  const db = getDatabase()
  // Undoing is a change too: the row is "updated now", not back in time (E32.14).
  const restoredAt = nowIso()
  const existingLabels = new Set(
    (connection.prepare('SELECT id FROM labels').all() as Array<{ id: string }>).map(
      (row) => row.id
    )
  )

  const run = connection.transaction(() => {
    // Snapshots may list a child before its parent: check foreign keys at
    // the commit of the outermost transaction instead of row by row (the old
    // foreign_keys=OFF had no effect inside a transaction, and the global
    // foreign_key_check scanned the whole database on every undo).
    connection.pragma('defer_foreign_keys = ON')
    for (const snapshot of snapshots) {
      connection
        .prepare(
          `INSERT INTO tasks (
             id, content, description, project_id, section_id, parent_id, priority,
             due_date, due_datetime, due_local_time, due_timezone, due_string, is_recurring,
             recurrence, recurrence_mode, child_order, day_order, is_completed, completed_at,
             created_at, updated_at, deleted_at, archived_at, deadline, duration_amount, duration_unit
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             content = excluded.content,
             description = excluded.description,
             project_id = excluded.project_id,
             section_id = excluded.section_id,
             parent_id = excluded.parent_id,
             priority = excluded.priority,
             due_date = excluded.due_date,
             due_datetime = excluded.due_datetime,
             due_local_time = excluded.due_local_time,
             due_timezone = excluded.due_timezone,
             due_string = excluded.due_string,
             is_recurring = excluded.is_recurring,
             recurrence = excluded.recurrence,
             recurrence_mode = excluded.recurrence_mode,
             child_order = excluded.child_order,
             day_order = excluded.day_order,
             is_completed = excluded.is_completed,
             completed_at = excluded.completed_at,
             created_at = excluded.created_at,
             updated_at = excluded.updated_at,
             deleted_at = excluded.deleted_at,
             archived_at = excluded.archived_at,
             deadline = excluded.deadline,
             duration_amount = excluded.duration_amount,
             duration_unit = excluded.duration_unit`
        )
        .run(
          snapshot.id,
          snapshot.content,
          snapshot.description,
          snapshot.projectId,
          snapshot.sectionId,
          snapshot.parentId,
          snapshot.priority,
          snapshot.dueDate,
          snapshot.dueDatetime,
          storedClock(snapshot),
          snapshot.dueTimezone,
          snapshot.dueString,
          snapshot.isRecurring ? 1 : 0,
          snapshot.recurrence,
          snapshot.recurrenceMode ?? 'due',
          snapshot.childOrder,
          // Payloads written before v12 have no day order.
          snapshot.dayOrder ?? null,
          snapshot.isCompleted ? 1 : 0,
          snapshot.completedAt,
          snapshot.createdAt,
          restoredAt,
          snapshot.deletedAt,
          snapshot.archivedAt,
          // Payloads written before v15 have no deadline, before v16 no duration.
          snapshot.deadline ?? null,
          snapshot.durationAmount ?? null,
          snapshot.durationUnit ?? null
        )

      db.delete(taskLabels).where(eq(taskLabels.taskId, snapshot.id)).run()
      const labelIds = snapshot.labelIds.filter((id) => existingLabels.has(id))
      if (labelIds.length > 0) {
        db.insert(taskLabels)
          .values(labelIds.map((labelId) => ({ taskId: snapshot.id, labelId })))
          .run()
      }
    }

    // A snapshot may point to a section/project removed after it was taken;
    // without this the restored task would be invisible.
    sanitizeTaskContainers(snapshots.map((snapshot) => snapshot.id))
  })
  run()
}

/**
 * Keeps active tasks reachable: a task whose project is archived, deleted or
 * missing goes to the Inbox, and a task whose section is deleted or missing
 * leaves the section. Archived/deleted tasks are left untouched (they belong
 * to whatever archive or deletion they are part of). Returns the ids moved to
 * the Inbox.
 */
export function sanitizeTaskContainers(ids: string[], connection: ReturnType<typeof getSqlite> = getSqlite()): string[] {
  if (ids.length === 0) return []
  const timestamp = nowIso()
  const toInbox = connection.prepare(
    `UPDATE tasks SET project_id = NULL, section_id = NULL, updated_at = ?
     WHERE id = ? AND archived_at IS NULL AND deleted_at IS NULL
       AND project_id IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM projects p
         WHERE p.id = tasks.project_id AND p.deleted_at IS NULL AND p.archived_at IS NULL
       )`
  )
  const leaveSection = connection.prepare(
    `UPDATE tasks SET section_id = NULL, updated_at = ?
     WHERE id = ? AND archived_at IS NULL AND deleted_at IS NULL
       AND section_id IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM sections s WHERE s.id = tasks.section_id AND s.deleted_at IS NULL AND s.archived_at IS NULL
       )`
  )
  const moved: string[] = []
  const run = connection.transaction(() => {
    for (const id of ids) {
      if (toInbox.run(timestamp, id).changes > 0) moved.push(id)
      leaveSection.run(timestamp, id)
    }
  })
  run()
  return moved
}

/**
 * Set-based version of sanitizeTaskContainers for every active task, used
 * after importing or merging a backup. Returns how many tasks changed.
 */
export function sanitizeAllTaskContainers(connection: ReturnType<typeof getSqlite> = getSqlite()): number {
  const timestamp = nowIso()
  const toInbox = connection
    .prepare(
      `UPDATE tasks SET project_id = NULL, section_id = NULL, updated_at = ?
       WHERE archived_at IS NULL AND deleted_at IS NULL AND project_id IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM projects p
           WHERE p.id = tasks.project_id AND p.deleted_at IS NULL AND p.archived_at IS NULL
         )`
    )
    .run(timestamp).changes
  const leaveSection = connection
    .prepare(
      `UPDATE tasks SET section_id = NULL, updated_at = ?
       WHERE archived_at IS NULL AND deleted_at IS NULL AND section_id IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM sections s WHERE s.id = tasks.section_id AND s.deleted_at IS NULL AND s.archived_at IS NULL
         )`
    )
    .run(timestamp).changes
  return toInbox + leaveSection
}

export function softDeleteTaskSnapshots(ids: string[]): void {
  if (ids.length === 0) return
  const connection = getSqlite()
  const timestamp = nowIso()
  const run = connection.transaction(() => {
    const statement = connection.prepare(
      'UPDATE tasks SET deleted_at = ?, updated_at = ? WHERE id = ?'
    )
    for (const id of ids) statement.run(timestamp, timestamp, id)
  })
  run()
}

function labelMap(): Map<string, string[]> {
  const links = getDatabase().select().from(taskLabels).all()
  const map = new Map<string, string[]>()
  for (const link of links) {
    const current = map.get(link.taskId) ?? []
    current.push(link.labelId)
    map.set(link.taskId, current)
  }
  return map
}


export function listTasks(): Task[] {
  const links = labelMap()
  return getDatabase()
    .select()
    .from(tasks)
    .where(and(isNull(tasks.deletedAt), isNull(tasks.archivedAt)))
    .orderBy(asc(tasks.childOrder), asc(tasks.createdAt))
    .all()
    .map((row) => toTask(row, links.get(row.id) ?? []))
}

export function listArchivedTasks(): ArchivedTask[] {
  const links = labelMap()
  return getDatabase()
    .select()
    .from(tasks)
    .where(and(isNull(tasks.deletedAt), isNotNull(tasks.archivedAt)))
    .orderBy(desc(tasks.archivedAt), asc(tasks.childOrder))
    .all()
    .map((row) => ({
      ...toTask(row, links.get(row.id) ?? []),
      archivedAt: row.archivedAt as string
    }))
}

export function getTask(id: string): Task | null {
  const reads = taskReads()
  const row = reads.byId(id)
  if (!row || row.deletedAt !== null) return null
  return toTask(row, reads.labelIds(id))
}

/** Active (not deleted, not archived) tasks with these ids, labels included. */
function activeTasksByIds(ids: string[]): Task[] {
  return activeRowsByIds(ids, toTask)
}

function activeRowsByIds<T>(ids: string[], read: (row: typeof tasks.$inferSelect, labels: string[]) => T): T[] {
  const result: T[] = []
  // SQLite caps bound parameters: 500 ids per query.
  for (let start = 0; start < ids.length; start += 500) {
    const chunk = ids.slice(start, start + 500)
    const rows = getDatabase()
      .select()
      .from(tasks)
      .where(and(inArray(tasks.id, chunk), isNull(tasks.deletedAt), isNull(tasks.archivedAt)))
      .all()
    const labelsOf = new Map<string, string[]>()
    for (const link of getDatabase().select().from(taskLabels).where(inArray(taskLabels.taskId, chunk)).all()) {
      const list = labelsOf.get(link.taskId) ?? []
      list.push(link.labelId)
      labelsOf.set(link.taskId, list)
    }
    for (const row of rows) result.push(read(row, labelsOf.get(row.id) ?? []))
  }
  return result
}

/**
 * The tasks an action touched, as they are now (plan E36e): the renderer
 * merges them instead of reloading 10 000 tasks. Touched tasks that are no
 * longer active (deleted, archived) are listed apart.
 */
export function taskChanges(ids: Iterable<string>, count: number): TaskChanges {
  const unique = [...new Set(ids)]
  const changed = activeTasksByIds(unique)
  const active = new Set(changed.map((task) => task.id))
  return { count, tasks: changed, removedIds: unique.filter((id) => !active.has(id)) }
}

/** The tasks and all their subtasks. */
export function withDescendants(ids: Iterable<string>): Set<string> {
  const family = new Set<string>()
  for (const id of ids) {
    family.add(id)
    for (const child of descendantIds(id)) family.add(child)
  }
  return family
}

function resolveLabelIds(input: { labelIds?: string[]; labelNames?: string[] }): string[] {
  const ids = new Set<string>(input.labelIds ?? [])
  if (ids.size) {
    const active = getSqlite().prepare('SELECT 1 FROM labels WHERE id = ? AND deleted_at IS NULL')
    for (const id of ids) {
      if (!active.get(id)) throw new AppError('label.notFound', 'Etiqueta não encontrada')
    }
  }
  for (const name of input.labelNames ?? []) {
    const trimmed = name.trim()
    if (!trimmed) continue
    const existing = findLabelByName(trimmed)
    ids.add((existing ?? ensureLabel(trimmed)).id)
  }
  // The IPC validates both arrays. Count their union after resolution, also
  // for bulk edits which add labels to tasks that already have some.
  if (ids.size > LIMITS.labelsPerTask) throw new AppError('task.labelLimit', 'Limite de etiquetas por tarefa excedido')
  return [...ids]
}

function replaceTaskLabels(taskId: string, labelIds: string[]): void {
  const db = getDatabase()
  db.delete(taskLabels).where(eq(taskLabels.taskId, taskId)).run()
  if (labelIds.length === 0) return
  db.insert(taskLabels)
    .values(labelIds.map((labelId) => ({ taskId, labelId })))
    .run()
}

function deriveDueDate(dueDatetime: string | null): string | null {
  if (!dueDatetime) return null
  const date = new Date(dueDatetime)
  if (Number.isNaN(date.getTime())) return null
  return formatDateKey(date)
}

/** Check the final local clock, after resolving a possible first occurrence.
 * A rule with an end but no remaining start cannot create a dateless series. */
function checkSeriesEnd(
  recurrence: string | null, dueDate: string | null, dueDatetime: string | null, dueLocalTime?: string | null
): void {
  if (recurrence && invalidSeriesStart(recurrence, { dueDate, dueDatetime, dueLocalTime })) {
    throw new AppError('task.afterEnd', 'Essa data fica depois do fim da repetição')
  }
}

function activeSectionProject(id: string): string {
  const row = getSqlite().prepare(
    'SELECT project_id FROM sections WHERE id = ? AND deleted_at IS NULL AND archived_at IS NULL'
  ).get(id) as { project_id: string } | undefined
  if (!row) throw new AppError('section.notFound', 'Seção não encontrada')
  return row.project_id
}

function checkTarget(projectId: string | null, sectionId: string | null): void {
  if (projectId && !getSqlite().prepare(
    'SELECT 1 FROM projects WHERE id = ? AND deleted_at IS NULL AND archived_at IS NULL'
  ).get(projectId)) throw new AppError('project.notFound', 'Projeto não encontrado')
  if (sectionId && activeSectionProject(sectionId) !== projectId) {
    throw new AppError('section.notFound', 'Seção não encontrada')
  }
}

/** Resolve names once per submission, inside the same journal and transaction
 * as all of its tasks. Previously the renderer committed these rows first. */
function resolveDestination(input: CreateTaskInput, created: Map<string, string>): CreateTaskInput {
  if (!input.newProjectName && !input.newSectionName) return input
  const { newProjectName, newSectionName, ...task } = input
  if (input.parentId || input.sectionId || (newProjectName && input.projectId)) {
    throw new AppError('task.editConflict', 'A tarefa mudou durante a edição')
  }
  // Reuse only destinations created by this submission. A name taken
  // meanwhile needs a fresh choice, including when the paths are homonyms.
  const occupied = (): never => {
    throw new AppError('task.destinationTaken', 'O destino já existe. Escolha o projeto ou a seção novamente.')
  }
  if (newProjectName) {
    const name = normalizeText(newProjectName)
    const key = 'project:' + name
    if (!created.has(key)) {
      const rows = getSqlite().prepare(
        'SELECT name FROM projects WHERE deleted_at IS NULL AND archived_at IS NULL'
      ).iterate() as Iterable<{ name: string }>
      for (const row of rows) if (normalizeText(row.name) === name) occupied()
    }
    task.projectId = created.get(key) ?? createProject({ name: newProjectName }).id
    created.set(key, task.projectId)
  }
  if (newSectionName) {
    if (!task.projectId) throw new AppError('project.notFound', 'Projeto não encontrado')
    checkTarget(task.projectId, null)
    const name = normalizeText(newSectionName)
    const key = JSON.stringify([task.projectId, name])
    if (!created.has(key)) {
      const rows = getSqlite().prepare(
        'SELECT name FROM sections WHERE project_id = ? AND deleted_at IS NULL AND archived_at IS NULL'
      ).iterate(task.projectId) as Iterable<{ name: string }>
      for (const row of rows) if (normalizeText(row.name) === name) occupied()
    }
    task.sectionId = created.get(key) ?? createSection({ projectId: task.projectId, name: newSectionName }).id
    created.set(key, task.sectionId)
  }
  return task
}

export function createTask(input: CreateTaskInput, source: 'interactive' | 'local' = 'local'): Task {
  if (input.newProjectName || input.newSectionName) {
    return mutation('task.create', () => createTask(resolveDestination(input, new Map()), source),
      { count: 1 }, { taskBatch: true })
  }
  const content = input.content.trim()
  if (!content) throw new Error('O conteúdo da tarefa é obrigatório')

  const connection = getSqlite()
  const db = getDatabase()
  const id = newId()
  const timestamp = nowIso()
  const order = input.childOrder ?? nextOrder(connection, 'tasks', 'child_order')
  const recurrence = input.recurrence ?? null
  // A recurrence without a date starts at its first occurrence from today.
  const first =
    recurrence && !input.dueDate && !input.dueDatetime
      ? firstOccurrenceOnOrAfter({ rrule: recurrence, now: new Date() })
      : null
  const dueDatetime = input.dueDatetime ?? null
  const dueDate = input.dueDate ?? first?.dueDate ?? deriveDueDate(dueDatetime)
  const dueLocalTime = localClock(dueDatetime)
  checkSeriesEnd(recurrence, dueDate, dueDatetime, dueLocalTime)

  // A subtask inherits its parent's destination. Local imports can still
  // leave the previous project's section behind (E32.2). For an explicit
  // selection in the UI, reject a stale section instead of redirecting it.
  const parent = input.parentId ? assertParent(null, input.parentId) : null
  const projectId = parent ? parent.project_id : input.projectId ?? null
  let sectionId = parent ? parent.section_id : input.sectionId ?? null
  if (!parent && source === 'local' && sectionId && activeSectionProject(sectionId) !== projectId) {
    sectionId = null
  }
  checkTarget(projectId, sectionId)
  const run = connection.transaction(() => {
    const labelIds = resolveLabelIds(input)
    db.insert(tasks)
      .values({
        id,
        content,
        description: input.description ?? '',
        projectId,
        sectionId,
        parentId: parent?.id ?? null,
        priority: input.priority ?? 4,
        dueDate,
        deadline: checkedDeadline(input.deadline),
        ...checkedDuration(input.durationAmount, input.durationUnit),
        dueDatetime,
        dueLocalTime,
        dueTimezone: dueDate ? (input.dueTimezone ?? localTimeZone()) : null,
        dayOrder: input.dayOrder ?? null,
        dueString: input.dueString ?? null,
        isRecurring: Boolean(recurrence),
        recurrence,
        recurrenceMode: input.recurrenceMode ?? 'due',
        childOrder: order,
        isCompleted: false,
        completedAt: null,
        createdAt: timestamp,
        updatedAt: timestamp
      })
      .run()
    replaceTaskLabels(id, labelIds)
    syncAutoReminder(id, getSettings().autoReminderMinutes)
    // A pasted batch or a task with attachments is still a single undo step.
    if (input.reminders?.length) applyReminderEdits(id, { add: input.reminders, remove: [] }, [])
    const added = input.reminders?.length ? reminderChanges([], listReminderTimes(id), timestamp) : null
    const after = getTaskSnapshot(id)
    logChange(connection, 'task', id, 'create', {
      undoable: true,
      action: 'create',
      label: 'Criar tarefa',
      before: null,
      after: after ? [after] : [],
      ...(added ? { reminders: added } : {})
    })
  })
  run()

  const created = getTask(id)
  if (!created) throw new Error('Falha ao criar a tarefa')
  return created
}

/**
 * Several tasks at once, in one undo step (plan E40f: lines pasted into
 * "Adicionar tarefa").
 */
export function createTasks(inputs: CreateTaskInput[]): Task[] {
  const created = new Map<string, string>()
  return mutation('task.create', () => inputs.map(input => createTask(resolveDestination(input, created), 'interactive')),
    { count: inputs.length }, { taskBatch: true })
}

/**
 * A task with files attached in a comment, in one undo step (plan E19b:
 * a file pasted on a project list becomes a task named after it).
 */
export function createTaskWithAttachments(input: CreateTaskInput, attachments: PickedFile[]): Task {
  return mutation('task.create', () => {
    const task = createTask(input, 'interactive')
    if (attachments.length > 0) createComment({ taskId: task.id, content: '', attachments })
    return task
  })
}

/** Check the renderer's original values against the same local view (E120). */
function checkTaskEdit(input: UpdateTaskInput, current: Task, before: TaskSnapshot | null): void {
  const connection = getSqlite()
  const conflict = (): never => {
    throw new AppError('task.editConflict', 'A tarefa mudou durante a edição')
  }
  if (!before || before.archivedAt || before.deletedAt) conflict()
  const expected = input.expected ?? {}
  for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
    if (key === 'labelIds') {
      const ids = new Set(expected.labelIds)
      // Deleting a label also removes all its links. Accept an explicit
      // removal of that deleted label, never changes to live links.
      if (input.labelIds && ids.size > current.labelIds.length) {
        const live = connection.prepare('SELECT 1 FROM labels WHERE id = ? AND deleted_at IS NULL')
        for (const id of ids) if (!input.labelIds.includes(id) && !live.get(id)) ids.delete(id)
      }
      if (current.labelIds.length !== ids.size || current.labelIds.some(id => !ids.has(id))) conflict()
    } else if (current[key] !== expected[key]) conflict()
  }
  const project = input.projectId === undefined ? current.projectId : input.projectId
  const section = input.sectionId === undefined ? current.sectionId : input.sectionId
  if (project && !connection.prepare(
    'SELECT 1 FROM projects WHERE id = ? AND archived_at IS NULL AND deleted_at IS NULL'
  ).get(project)) conflict()
  if (section && !connection.prepare(
    'SELECT 1 FROM sections WHERE id = ? AND project_id = ? AND archived_at IS NULL AND deleted_at IS NULL'
  ).get(section, project)) conflict()
  if (input.labelIds) {
    const active = connection.prepare('SELECT 1 FROM labels WHERE id = ? AND deleted_at IS NULL')
    if (input.labelIds.some(id => !active.get(id))) conflict()
  }
}

export function updateTask(input: UpdateTaskInput): Task {
  const current = getTask(input.id)
  if (!current) throw new AppError('task.notFound', 'Tarefa não encontrada')
  const before = getTaskSnapshot(input.id)
  if (before?.archivedAt) throw new AppError('task.editConflict', 'A tarefa mudou durante a edição')

  const connection = getSqlite()
  const db = getDatabase()
  const patch: Partial<typeof tasks.$inferInsert> = { updatedAt: nowIso() }

  if (input.content !== undefined) {
    const content = input.content.trim()
    if (!content) throw new Error('O conteúdo da tarefa é obrigatório')
    patch.content = content
  }
  if (input.description !== undefined) patch.description = input.description
  if (input.projectId !== undefined) patch.projectId = input.projectId
  if (input.sectionId !== undefined) {
    patch.sectionId = input.sectionId
    if (input.sectionId && input.projectId === undefined && !input.parentId) {
      patch.projectId = activeSectionProject(input.sectionId)
    }
  } else if (input.projectId !== undefined && input.projectId !== current.projectId) {
    patch.sectionId = null
  }
  if (input.parentId !== undefined) {
    if (input.parentId) {
      // Under a parent, the task goes to its project and section.
      const parent = assertParent(input.id, input.parentId)
      patch.projectId = parent.project_id
      patch.sectionId = parent.section_id
    }
    patch.parentId = input.parentId
  } else if (
    current.parentId &&
    ((patch.projectId !== undefined && patch.projectId !== current.projectId) ||
      (patch.sectionId !== undefined && patch.sectionId !== current.sectionId))
  ) {
    // Moved out of its parent's project/section: it becomes top level.
    patch.parentId = null
  }
  const containerChanged =
    (patch.projectId !== undefined && patch.projectId !== current.projectId) ||
    (patch.sectionId !== undefined && patch.sectionId !== current.sectionId)
  if (input.priority !== undefined) patch.priority = input.priority
  if (input.deadline !== undefined) patch.deadline = checkedDeadline(input.deadline)
  if (input.durationAmount !== undefined) Object.assign(patch, checkedDuration(input.durationAmount, input.durationUnit))
  if (input.childOrder !== undefined) patch.childOrder = input.childOrder

  const touchesDue =
    input.dueDate !== undefined ||
    input.dueDatetime !== undefined ||
    input.dueString !== undefined ||
    input.recurrence !== undefined

  if (touchesDue) {
    // Only a new day keeps the time; a new date drops the old typed text.
    const due = normalizeDuePatch(
      { dueDate: input.dueDate, dueDatetime: input.dueDatetime, dueString: input.dueString },
      { dueDate: current.dueDate, dueDatetime: current.dueDatetime, dueString: current.dueString }
    )
    const recurrence = input.recurrence !== undefined ? input.recurrence : input.dueDate === null ? null : current.recurrence

    patch.dueDate = due.dueDate
    // Carry the saved clock across a skipped DST hour, even if Date had
    // normalized it to the next valid time on the previous day.
    const keepClock = input.dueDatetime === undefined || input.dueDatetime === current.dueDatetime
    patch.dueLocalTime = due.dueDatetime && keepClock && before?.dueLocalTime
      ? before.dueLocalTime
      : localClock(due.dueDatetime)
    patch.dueDatetime = effectiveDatetime({ ...due, dueLocalTime: patch.dueLocalTime })
    patch.dueTimezone = due.dueDate ? localTimeZone() : null
    patch.dueString = due.dueString
    patch.recurrence = recurrence
    patch.isRecurring = Boolean(recurrence)
    if (recurrence && !due.dueDate) {
      // A recurrence without a date starts at its first occurrence from today.
      const first = firstOccurrenceOnOrAfter({ rrule: recurrence, now: new Date() })
      if (first) {
        patch.dueDate = first.dueDate
        patch.dueTimezone = localTimeZone()
      }
    }
    // Another day: the place it had inside the old day no longer applies.
    if ((patch.dueDate ?? null) !== current.dueDate) patch.dayOrder = null
  }
  if (input.recurrenceMode !== undefined) patch.recurrenceMode = input.recurrenceMode

  const shouldReplaceLabels = input.labelIds !== undefined || input.labelNames !== undefined
  if (input.expected || input.reminderEdits) checkTaskEdit({ ...input,
    projectId: patch.projectId, sectionId: patch.sectionId
  }, current, before)
  else if (containerChanged) checkTarget(
    patch.projectId === undefined ? current.projectId : patch.projectId,
    patch.sectionId === undefined ? current.sectionId : patch.sectionId
  )
  // Do not block unrelated edits of a legacy or imported task.
  if (touchesDue && (patch.dueDate !== current.dueDate || patch.dueDatetime !== current.dueDatetime ||
      patch.recurrence !== current.recurrence)) {
    checkSeriesEnd(patch.recurrence ?? null, patch.dueDate ?? null, patch.dueDatetime ?? null, patch.dueLocalTime)
  }

  // When the task changes project/section, its subtasks go along (E14);
  // the undo step then holds the whole subtree.
  const familyBefore = containerChanged ? collectTaskSnapshots(input.id) : null
  const run = connection.transaction(() => {
    const originalReminders = input.reminderEdits ? listReminderTimes(input.id) : null
    db.update(tasks).set(patch).where(eq(tasks.id, input.id)).run()
    if (shouldReplaceLabels) replaceTaskLabels(input.id, resolveLabelIds(input))
    if (containerChanged) {
      const moved = getTask(input.id)
      if (moved) propagateContainer(input.id, moved.projectId, moved.sectionId, patch.updatedAt ?? nowIso())
    }
    // A new date takes the reminders along (E21).
    let reminderShift = touchesDue
      ? shiftReminders(input.id, current, {
          dueDate: patch.dueDate ?? null,
          dueDatetime: patch.dueDatetime ?? null
        }, getSettings().autoReminderMinutes)
      : null
    if (input.reminderEdits && originalReminders) {
      applyReminderEdits(input.id, input.reminderEdits, originalReminders)
      reminderShift = reminderChanges(originalReminders, listReminderTimes(input.id), nowIso())
    }
    const after = familyBefore ? collectTaskSnapshots(input.id) : getTaskSnapshot(input.id)
    logChange(connection, 'task', input.id, 'update', {
      undoable: true,
      action: 'update',
      label: 'Editar tarefa',
      before: familyBefore ?? (before ? [before] : null),
      after: Array.isArray(after) ? after : after ? [after] : null,
      ...(reminderShift ? { reminders: reminderShift } : {})
    })
  })
  run()

  const updated = getTask(input.id)
  if (!updated) throw new AppError('task.notFound', 'Tarefa não encontrada')
  return updated
}

/**
 * Applies a new due date to the task's reminders (plan E21a): see
 * planReminderShift. Returns the times before and after for the undo step
 * (undo used to leave the reminders moved and re-armed).
 */
function shiftReminders(
  taskId: string,
  from: { dueDate: string | null; dueDatetime: string | null },
  to: { dueDate: string | null; dueDatetime: string | null },
  autoMinutes?: number | null
): { before: ReminderTime[]; after: ReminderTime[] } | null {
  const before = listReminderTimes(taskId)
  const changed = from.dueDate !== to.dueDate || from.dueDatetime !== to.dueDatetime
  const shifted = changed ? planReminderShift(before, from, to, Date.now()) : null
  if (shifted) writeReminderTimes(shifted)
  const sync = autoMinutes !== undefined && syncAutoReminder(taskId, autoMinutes)
  const after = sync ? listReminderTimes(taskId) : shifted
  return after ? reminderChanges(before, after, nowIso()) : null
}

export function toggleTask(input: ToggleTaskInput): Task {
  // The notification action also calls this entry point outside IPC.
  return atomic(() => applyToggleTask(input))
}

function applyToggleTask(input: ToggleTaskInput): Task {
  const current = getTask(input.id)
  if (!current) throw new AppError('task.notFound', 'Tarefa não encontrada')
  const before = getTaskSnapshot(input.id)

  const connection = getSqlite()
  const db = getDatabase()
  const timestamp = nowIso()

  // Nothing to do (e.g. reopening an active recurring task): no empty undo
  // step (E7f).
  if (!input.completed && !current.isCompleted) return current
  if (input.completed && current.isCompleted) return current
  // "* Título" cannot be completed, from anywhere (plan E40c).
  if (input.completed && isUncompletable(current.content)) {
    throw new AppError('task.uncompletable', 'Esta tarefa não pode ser concluída')
  }

  // "Concluir para sempre" (E40b) skips the advance: the task is completed.
  if (input.completed && !input.forever && current.isRecurring && current.recurrence) {
    const next = nextOccurrence({
      rrule: current.recurrence,
      mode: current.recurrenceMode,
      dueDate: current.dueDate,
      dueDatetime: current.dueDatetime,
      dueLocalTime: current.dueLocalTime,
      now: new Date()
    })
    if (next) {
      const dueLocalTime = /FREQ=HOURLY/i.test(current.recurrence)
        ? localClock(next.dueDatetime)
        : before?.dueLocalTime ?? localClock(next.dueDatetime)
      next.dueDatetime = effectiveDatetime({ ...next, dueLocalTime })
      const family = collectTaskSnapshots(input.id)
      db.update(tasks)
        .set({
          dueDate: next.dueDate,
          dueDatetime: next.dueDatetime,
          dueLocalTime,
          dueTimezone: localTimeZone(),
          recurrence: next.rrule,
          dayOrder: null,
          updatedAt: timestamp
        })
        .where(eq(tasks.id, input.id))
        .run()
      // The next occurrence starts with its checklist open again (E8i),
      // unless the preference says otherwise (E40g, decision 21).
      const settings = getSettings()
      if (settings.resetRecurringSubtasks) {
        const reopen = connection.prepare(
          `UPDATE tasks SET is_completed = 0, completed_at = NULL, updated_at = ?
           WHERE id = ? AND is_completed = 1 AND deleted_at IS NULL AND archived_at IS NULL`
        )
        for (const snapshot of family) {
          if (snapshot.id !== input.id) reopen.run(timestamp, snapshot.id)
        }
      }
      // The first timed occurrence can create an automatic reminder.
      // A later completion must not revive one the user removed.
      const reminderShift = shiftReminders(input.id, current, next,
        !current.dueDatetime && next.dueDatetime ? settings.autoReminderMinutes : undefined)
      // This occurrence counts for productivity like any completion (E7b).
      const completion = recordCompletion(current, timestamp)
      const after = family
        .map((snapshot) => getTaskSnapshot(snapshot.id))
        .filter((snapshot): snapshot is TaskSnapshot => snapshot !== null)
      logChange(connection, 'task', input.id, 'update', {
        undoable: true,
        action: 'update',
        label: 'Avançar recorrência',
        before: family,
        after,
        completions: { added: [completion], removed: [] },
        ...(reminderShift ? { reminders: reminderShift } : {})
      })
      const advanced = getTask(input.id)
      if (!advanced) throw new AppError('task.notFound', 'Tarefa não encontrada')
      return advanced
    }
  }

  db.update(tasks)
    .set({
      isCompleted: input.completed,
      completedAt: input.completed ? timestamp : null,
      updatedAt: timestamp
    })
    .where(eq(tasks.id, input.id))
    .run()

  const added = input.completed ? [recordCompletion(current, timestamp)] : []
  const removed = input.completed ? [] : [removeLatestCompletion(input.id, current.completedAt)].filter(
    (row): row is CompletionRow => row !== null
  )
  const after = getTaskSnapshot(input.id)
  logChange(connection, 'task', input.id, 'update', {
    undoable: true,
    action: 'update',
    label: input.completed ? (input.forever && current.isRecurring ? 'Concluir para sempre' : 'Concluir tarefa') : 'Reabrir tarefa',
    before: before ? [before] : null,
    after: after ? [after] : null,
    completions: { added, removed }
  })

  const updated = getTask(input.id)
  if (!updated) throw new AppError('task.notFound', 'Tarefa não encontrada')
  return updated
}

export function reorderTasks(input: ReorderTasksInput): TaskChanges {
  return mutation(null, () => applyReorder(input), undefined, { taskBatch: true })
}

function applyReorder(input: ReorderTasksInput): TaskChanges {
  const connection = getSqlite()
  const db = getDatabase()
  const timestamp = nowIso()

  const affectedIds = new Set<string>()
  const updates: Array<{
    id: string
    childOrder: number | undefined
    dayOrder: number | undefined
    projectId: string | null
    sectionId: string | null
    moved: boolean
  }> = []

  const descendantIds = connection.prepare(
    `WITH RECURSIVE descendants(id) AS (
       SELECT id FROM tasks WHERE parent_id = ?
       UNION
       SELECT t.id FROM tasks t JOIN descendants d ON t.parent_id = d.id
     )
     SELECT id FROM descendants`
  )

  const reads = taskReads()
  if (input.expectedDay) {
    // A drop can change just two positions. A third row that moved to a
    // different day or position invalidates the same ordering decision.
    const seen = new Set<string>()
    const conflict = () => new AppError('task.editConflict', 'A tarefa mudou durante a edição')
    for (const base of input.expectedDay) {
      const row = reads.byId(base.id)
      if (!row || row.deletedAt || row.archivedAt || seen.has(base.id) ||
        row.dueDate !== base.dueDate || effectiveDatetime(row) !== base.dueDatetime ||
        row.projectId !== base.projectId || row.sectionId !== base.sectionId ||
        row.parentId !== base.parentId || row.isCompleted !== base.isCompleted ||
        row.dayOrder !== base.dayOrder || row.childOrder !== base.childOrder) throw conflict()
      seen.add(base.id)
    }
    for (const item of input.items) {
      if (!seen.delete(item.id) || item.dayOrder === undefined || item.childOrder !== undefined ||
        item.projectId !== undefined || item.sectionId !== undefined) throw conflict()
    }
  }
  for (const item of input.items) {
    const current = reads.byId(item.id)
    if (!current) continue

    const nextProjectId = item.projectId !== undefined ? item.projectId : current.projectId
    const nextSectionId = item.sectionId !== undefined ? item.sectionId : current.sectionId
    const moved = nextProjectId !== current.projectId || nextSectionId !== current.sectionId

    affectedIds.add(item.id)
    if (moved) {
      for (const row of descendantIds.all(item.id) as Array<{ id: string }>) {
        affectedIds.add(row.id)
      }
    }

    updates.push({
      id: item.id,
      childOrder: item.childOrder,
      dayOrder: item.dayOrder,
      projectId: nextProjectId,
      sectionId: nextSectionId,
      moved
    })
  }

  const before = [...affectedIds]
    .map((id) => getTaskSnapshot(id))
    .filter((snapshot): snapshot is TaskSnapshot => snapshot !== null)

  const moveChild = connection.prepare(
    'UPDATE tasks SET project_id = ?, section_id = ?, updated_at = ? WHERE id = ?'
  )
  for (const update of updates) {
    db.update(tasks)
      .set({
        // Hoje/Em breve reorder the day (dayOrder) and leave the project
        // order alone (E17b).
        ...(update.childOrder !== undefined ? { childOrder: update.childOrder } : {}),
        ...(update.dayOrder !== undefined ? { dayOrder: update.dayOrder } : {}),
        projectId: update.projectId,
        sectionId: update.sectionId,
        updatedAt: timestamp
      })
      .where(eq(tasks.id, update.id))
      .run()

    if (update.moved) {
      // Subtasks follow their parent when it changes project/section.
      for (const row of descendantIds.all(update.id) as Array<{ id: string }>) {
        moveChild.run(update.projectId, update.sectionId, timestamp, row.id)
      }
    }
  }

  const after = before
    .map((snapshot) => getTaskSnapshot(snapshot.id))
    .filter((snapshot): snapshot is TaskSnapshot => snapshot !== null)
  const changedBefore = before.filter((snapshot, index) => {
    const current = after[index]
    return (
      current &&
      (current.childOrder !== snapshot.childOrder ||
        current.dayOrder !== snapshot.dayOrder ||
        current.projectId !== snapshot.projectId ||
        current.sectionId !== snapshot.sectionId)
    )
  })
  const beforeById = new Map(before.map((snapshot) => [snapshot.id, snapshot]))
  const changedAfter = after.filter((snapshot) => {
    const previous = beforeById.get(snapshot.id)
    return (
      previous &&
      (previous.childOrder !== snapshot.childOrder ||
        previous.dayOrder !== snapshot.dayOrder ||
        previous.projectId !== snapshot.projectId ||
        previous.sectionId !== snapshot.sectionId)
    )
  })

  if (changedBefore.length > 0) {
    logChange(connection, 'task', changedBefore[0].id, 'update', {
      undoable: true,
      entity: 'task',
      action: 'update',
      label: updates.some((update) => update.moved)
        ? 'Mover tarefa'
        : changedBefore.length === 1
          ? 'Reordenar tarefa'
          : 'Reordenar tarefas',
      before: changedBefore,
      after: changedAfter
    })
  }

  return taskChanges(affectedIds, updates.length)
}

/**
 * The active tasks under `roots` with their active subtasks, parents first;
 * a completed one is left out with everything under it, as duplicating a
 * task does (E40d). Shared by duplicating a project and a section (E25c/d).
 */
export function activeTaskFamilies(roots: string[]): TaskSnapshot[] {
  const family: TaskSnapshot[] = []
  for (const root of roots) {
    const skipped = new Set<string>()
    for (const item of collectTaskSnapshots(root)) {
      const leave = item.deletedAt !== null || item.archivedAt !== null || item.isCompleted || skipped.has(item.parentId ?? '')
      if (leave) skipped.add(item.id)
      else family.push(item)
    }
  }
  return family
}

/**
 * Inserts copies of `family` under the ids of `ids`, with every field of the
 * task (dates, recurrence, deadline, duration, labels) and the place `place`
 * gives (plan E25c shares it with duplicating a task).
 */
export function insertTaskCopies(
  family: TaskSnapshot[],
  ids: Map<string, string>,
  timestamp: string,
  place: (snapshot: TaskSnapshot) => { projectId: string | null; sectionId: string | null; parentId: string | null; childOrder: number }
): void {
  const db = getDatabase()
  for (const snapshot of family) {
    const copyId = ids.get(snapshot.id) as string
    const where = place(snapshot)
    db.insert(tasks)
      .values({
        id: copyId,
        content: snapshot.content,
        description: snapshot.description,
        projectId: where.projectId,
        sectionId: where.sectionId,
        parentId: where.parentId,
        priority: snapshot.priority,
        dueDate: snapshot.dueDate,
        deadline: snapshot.deadline,
        durationAmount: snapshot.durationAmount,
        durationUnit: snapshot.durationUnit,
        dueDatetime: snapshot.dueDatetime,
        dueLocalTime: storedClock(snapshot),
        dueTimezone: snapshot.dueTimezone,
        dueString: snapshot.dueString,
        isRecurring: snapshot.isRecurring,
        recurrence: snapshot.recurrence,
        recurrenceMode: snapshot.recurrenceMode,
        childOrder: where.childOrder,
        isCompleted: snapshot.isCompleted,
        completedAt: snapshot.completedAt,
        createdAt: timestamp,
        updatedAt: timestamp
      })
      .run()
    replaceTaskLabels(copyId, snapshot.labelIds)
  }
}

/**
 * Copies a task with its subtasks and labels right below it, in one undo
 * step (plan E11c). Comments, attachments and reminders stay with the
 * original (decision 10).
 */
export function duplicateTask(id: string): Task {
  return mutation('task.duplicate', () => {
    const source = getTask(id)
    if (!source) throw new AppError('task.notFound', 'Tarefa não encontrada')
    const connection = getSqlite()
    const timestamp = nowIso()
    // Only the active subtasks come along, as in the original (E40d); a
    // completed one is left out with everything under it.
    const skipped = new Set<string>()
    const family = collectTaskSnapshots(id).filter((snapshot) => {
      const leave =
        snapshot.deletedAt !== null ||
        snapshot.archivedAt !== null ||
        (snapshot.id !== id && (snapshot.isCompleted || skipped.has(snapshot.parentId ?? '')))
      if (leave) skipped.add(snapshot.id)
      return !leave
    })
    const ids = new Map(family.map((snapshot) => [snapshot.id, newId()]))
    const next = connection
      .prepare(
        `SELECT MIN(child_order) AS next FROM tasks
         WHERE deleted_at IS NULL AND archived_at IS NULL AND child_order > ?
           AND parent_id IS ? AND project_id IS ? AND section_id IS ?`
      )
      .get(source.childOrder, source.parentId, source.projectId, source.sectionId) as {
      next: number | null
    }
    const rootOrder =
      next.next === null ? source.childOrder + 1 : (source.childOrder + next.next) / 2

    insertTaskCopies(family, ids, timestamp, (snapshot) => ({
      projectId: snapshot.projectId,
      sectionId: snapshot.sectionId,
      parentId: snapshot.id === id ? snapshot.parentId : (ids.get(snapshot.parentId ?? '') ?? null),
      childOrder: snapshot.id === id ? rootOrder : snapshot.childOrder
    }))
    const copyId = ids.get(id) as string
    logChange(connection, 'task', copyId, 'create', {
      undoable: true,
      action: 'create',
      label: 'Duplicar tarefa',
      before: null,
      after: [...ids.values()]
        .map((taskId) => getTaskSnapshot(taskId))
        .filter((snapshot): snapshot is TaskSnapshot => snapshot !== null)
    })
    const copy = getTask(copyId)
    if (!copy) throw new AppError('task.notFound', 'Tarefa não encontrada')
    return copy
  })
}

/** Moves tasks with their subtasks in one undo step (plan E14). */
export function moveTasks(input: MoveTasksInput): TaskChanges {
  // A stale selection may still contain a deleted task. Include the requested
  // ids so taskChanges can tell the window which rows to remove.
  const touched = new Set(input.ids)
  const result = mutation('task.move', () => applyMove(input, touched),
    { count: input.ids.length }, { taskBatch: true })
  return taskChanges(touched, result.count)
}

function hasAncestorIn(id: string, ids: ReadonlySet<string>): boolean {
  const parentOf = getSqlite().prepare('SELECT parent_id FROM tasks WHERE id = ?')
  const seen = new Set<string>()
  let current = (parentOf.get(id) as { parent_id: string | null } | undefined)?.parent_id ?? null
  while (current && !seen.has(current)) {
    if (ids.has(current)) return true
    seen.add(current)
    current = (parentOf.get(current) as { parent_id: string | null } | undefined)?.parent_id ?? null
  }
  return false
}

function applyMove(input: MoveTasksInput, touched: Set<string>): { count: number } {
  const connection = getSqlite()
  const timestamp = nowIso()
  const selected = new Set(input.ids)
  const origins = input.expected && new Map(input.expected.map(row => [row.id, row]))
  if (origins && (origins.size !== selected.size || origins.size !== input.expected?.length)) {
    throw new AppError('task.editConflict', 'A tarefa mudou durante a edição')
  }
  // Inspect all origins before moving the first family. A selected child
  // can move in another window and cease to be a descendant of its root.
  const read = taskReads()
  for (const id of selected) {
    const row = read.byId(id)
    const expected = origins?.get(id)
    if (row?.archivedAt || (origins && (!row || row.deletedAt || !expected ||
        row.parentId !== expected.parentId || row.projectId !== expected.projectId || row.sectionId !== expected.sectionId))) {
      throw new AppError('task.editConflict', 'A tarefa mudou durante a edição')
    }
  }
  const roots = input.ids.filter((id) => !hasAncestorIn(id, selected))
  const owner = input.sectionId && !input.parentId ? activeSectionProject(input.sectionId) : null
  if (!input.parentId) {
    const project = input.projectId === undefined ? owner : input.projectId
    checkTarget(project, input.sectionId ?? null)
  }
  let count = 0

  for (const id of roots) {
    const current = getTask(id)
    if (!current) continue

    let parentId: string | null
    let projectId: string | null
    let sectionId: string | null
    if (input.parentId) {
      const parent = assertParent(id, input.parentId)
      parentId = parent.id
      projectId = parent.project_id
      sectionId = parent.section_id
    } else {
      projectId = input.projectId !== undefined ? input.projectId : current.projectId
      if (input.sectionId) {
        if (input.projectId === undefined) projectId = owner
        sectionId = input.sectionId
      } else if (input.sectionId === null) {
        sectionId = null
      } else {
        sectionId = projectId === current.projectId ? current.sectionId : null
      }
      const sameContainer = projectId === current.projectId && sectionId === current.sectionId
      parentId = input.parentId === null ? null : sameContainer ? current.parentId : null
    }

    const unchanged =
      parentId === current.parentId &&
      projectId === current.projectId &&
      sectionId === current.sectionId &&
      (input.childOrder === undefined || (roots.length === 1 && input.childOrder === current.childOrder))
    if (unchanged) continue

    const childOrder =
      roots.length === 1 && input.childOrder !== undefined
        ? input.childOrder
        : endOrder(parentId, projectId, sectionId)
    // Changing a slot or indent within a section leaves all descendants intact.
    const changesContainer = projectId !== current.projectId || sectionId !== current.sectionId
    const capture = (): TaskSnapshot[] => {
      if (changesContainer) return collectTaskSnapshots(id)
      const task = getTaskSnapshot(id)
      if (!task) throw new AppError('task.notFound', 'Tarefa não encontrada')
      return [task]
    }
    const before = capture()
    for (const row of before) touched.add(row.id)
    connection
      .prepare(
        `UPDATE tasks SET parent_id = ?, project_id = ?, section_id = ?, child_order = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(parentId, projectId, sectionId, childOrder, timestamp, id)
    if (changesContainer) propagateContainer(id, projectId, sectionId, timestamp)
    logChange(connection, 'task', id, 'update', {
      undoable: true,
      action: 'update',
      label: 'Mover tarefa',
      before,
      after: capture()
    })
    count += 1
  }
  return { count }
}

/** A bulk copy needs the sibling order and the tree before any inserts.
 * Read the small index once, then fetch full values only for the family. */
function duplicateSelection(ids: string[]): TaskChanges {
  const positions = getDatabase()
    .select({
      id: tasks.id, parentId: tasks.parentId, projectId: tasks.projectId, sectionId: tasks.sectionId,
      childOrder: tasks.childOrder, isCompleted: tasks.isCompleted
    })
    .from(tasks)
    .where(and(isNull(tasks.deletedAt), isNull(tasks.archivedAt)))
    .orderBy(asc(tasks.childOrder), asc(tasks.createdAt))
    .all()
  const { family, order, childOrder, reindex } = planCopies(positions, ids)
  if (order.size === 0) throw new AppError('task.notFound', 'Tarefa não encontrada')
  return mutation('task.duplicate', () => {
    // The reindex and the insert need different inverses in the same step.
    if (reindex.length) reorderTasks({ items: reindex })
    const byId = new Map(activeRowsByIds(family, snapshotOf).map(row => [row.id, row]))
    const sources = family.map(id => {
      const row = byId.get(id)
      if (!row) throw new AppError('task.notFound', 'Tarefa não encontrada')
      return row
    })
    const copies = new Map(family.map(id => [id, newId()]))
    insertTaskCopies(sources, copies, nowIso(), source => ({
      projectId: source.projectId,
      sectionId: source.sectionId,
      parentId: order.has(source.id) ? source.parentId : copies.get(source.parentId!)!,
      childOrder: order.get(source.id) ?? childOrder.get(source.id) ?? source.childOrder
    }))
    const created = [...copies.values()]
    logChange(getSqlite(), 'task', created[0], 'create', {
      undoable: true,
      entity: 'task',
      action: 'create',
      label: 'Duplicar tarefa',
      before: null,
      after: activeRowsByIds(created, snapshotOf)
    })
    return taskChanges([...created, ...reindex.map(row => row.id)], order.size)
  }, { count: order.size })
}

type BatchEdit = Exclude<BulkTaskAction, { action: 'duplicate' | 'move' }>

function bulkActionCode(input: BatchEdit): string {
  switch (input.action) {
    case 'complete':
      return input.completed ? 'task.complete' : 'task.reopen'
    case 'delete':
      return 'task.delete'
    case 'priority':
      return 'task.priority'
    case 'schedule':
      return 'task.schedule'
    case 'deadline':
      return 'task.deadline'
    case 'labels':
      return 'task.labels'
    case 'archive':
      return 'task.archive'
    case 'postpone':
      return 'task.postpone'
  }
}

/** Applies one action to many tasks as a single transaction and undo step. */
export function bulkTasks(input: BulkTaskAction): TaskChanges {
  if (input.action === 'duplicate') return atomic(() => duplicateSelection(input.ids))
  if (input.action === 'move') {
    return moveTasks({ ids: input.ids, expected: input.expected, projectId: input.projectId, sectionId: input.sectionId })
  }
  // Repeating a deadline must preserve the redo stack. Only selected
  // active rows with an actual change enter the transaction and its count.
  if (input.action === 'deadline') {
    const deadline = checkedDeadline(input.deadline)
    const ids = activeTasksByIds([...new Set(input.ids)])
      .filter((task) => task.deadline !== deadline)
      .map((task) => task.id)
    if (ids.length === 0) return { count: 0, tasks: [], removedIds: [] }
    input = { action: 'deadline', ids, deadline }
  }
  // These actions may also affect descendants (e.g. completing a parent).
  const touched = input.action === 'deadline' ? input.ids : withDescendants(input.ids)
  const result = mutation(bulkActionCode(input), () => applyBulk(input),
    { count: input.ids.length }, { taskBatch: true })
  return taskChanges(touched, result.count)
}

function applyBulk(input: BatchEdit): { count: number } {
  let count = 0
  const expected = input.action === 'schedule' || input.action === 'postpone' ? input.expected : undefined
  const previous = expected ? new Map(expected.map(({ id, ...base }) => [id, base])) : null
  if (previous && (
    previous.size !== expected?.length || previous.size !== input.ids.length ||
    new Set(input.ids).size !== input.ids.length || input.ids.some(id => !previous.has(id))
  )) throw new AppError('task.editConflict', 'O conjunto de tarefas mudou durante a edição')

  for (const id of input.ids) {
    try {
      if (input.action === 'complete') {
        toggleTask({ id, completed: input.completed })
        count += 1
        continue
      }

      if (input.action === 'delete') {
        deleteTask(id)
        count += 1
        continue
      }

      if (input.action === 'priority') {
        updateTask({ id, priority: input.priority })
        count += 1
        continue
      }

      if (input.action === 'deadline') {
        updateTask({ id, deadline: input.deadline })
        count += 1
        continue
      }

      if (input.action === 'schedule') {
        // normalizeDuePatch keeps each task's time on the new day.
        updateTask({ id, dueDate: input.dueDate, expected: previous?.get(id) })
        count += 1
        continue
      }

      if (input.action === 'postpone') {
        const task = getTask(id)
        if (!task && previous) throw new AppError('task.editConflict', 'A tarefa mudou durante a edição')
        if (!task) continue
        updateTask({ id, ...postponeDue(task, new Date()), expected: previous?.get(id) })
        count += 1
        continue
      }

      if (input.action !== 'labels') continue

      const task = getTask(id)
      if (!task) continue
      const remove = new Set(input.removeLabelIds)
      const next = task.labelIds.filter((labelId) => !remove.has(labelId))
      for (const labelId of input.addLabelIds) {
        if (!next.includes(labelId)) next.push(labelId)
      }
      updateTask({ id, labelIds: next })
      count += 1
    } catch (error) {
      if (previous && isAppError(error, 'task.notFound')) {
        throw new AppError('task.editConflict', 'A tarefa mudou durante a edição')
      }
      // A parent selected together with its child can disappear during bulk
      // delete. Skip entries that no longer exist instead of failing the batch.
      if (isAppError(error, 'task.notFound')) continue
      // An uncompletable task in a "complete" batch stays as it is (E40c).
      if (isAppError(error, 'task.uncompletable')) continue
      throw error
    }
  }

  return { count }
}

/** Only rows that actually left the active list belong to the UI update. */
export function deleteTask(id: string, expectedArchivedAt?: string | null): string[] {
  const current = getTask(id)
  if (!current) throw new AppError('task.notFound', 'Tarefa não encontrada')
  const before = collectTaskSnapshots(id)
  // A pending confirmation in another window may refer to a previous archive.
  const archivedAt = before.find(item => item.id === id)?.archivedAt
  // A legacy archive can still have a restored child linked to its parent.
  if ((expectedArchivedAt !== undefined && archivedAt !== expectedArchivedAt) ||
      (archivedAt && before.some(item => !item.deletedAt && !item.archivedAt))) {
    throw new AppError('task.editConflict', 'A tarefa mudou durante a edição')
  }

  const connection = getSqlite()
  const timestamp = nowIso()
  connection
    .prepare(
      `WITH RECURSIVE descendants(id) AS (
         SELECT id FROM tasks WHERE id = ?
         UNION
         SELECT t.id FROM tasks t JOIN descendants d ON t.parent_id = d.id
       )
       UPDATE tasks
       SET deleted_at = ?, updated_at = ?
       WHERE id IN (SELECT id FROM descendants)`
    )
    .run(id, timestamp, timestamp)

  logChange(connection, 'task', id, 'delete', {
    undoable: true,
    action: 'delete',
    label: 'Excluir tarefa',
    before,
    after: null
  })
  return before.filter(item => !item.archivedAt && !item.deletedAt).map(item => item.id)
}



