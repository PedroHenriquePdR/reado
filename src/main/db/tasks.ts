import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { RRule } from 'rrule'
import type {
  CreateTaskInput,
  ReorderTasksInput,
  ToggleTaskInput,
  UpdateTaskInput
} from '@shared/api'
import { formatDateKey, localTimeZone, parseDateKey } from '@shared/date'
import type { Task, TaskLabel } from '@shared/types'
import { getDatabase, getSqlite } from './database'
import { logChange, newId, nextOrder, nowIso } from './helpers'
import { ensureLabel, findLabelByName } from './labels'
import { sections } from './schema'
import { taskLabels, tasks } from './schema'

function toTask(row: typeof tasks.$inferSelect, labelIds: string[]): Task {
  return {
    id: row.id,
    content: row.content,
    description: row.description,
    projectId: row.projectId,
    sectionId: row.sectionId,
    parentId: row.parentId,
    priority: (row.priority >= 1 && row.priority <= 4 ? row.priority : 1) as Task['priority'],
    dueDate: row.dueDate,
    dueDatetime: row.dueDatetime,
    dueTimezone: row.dueTimezone,
    dueString: row.dueString,
    isRecurring: row.isRecurring,
    recurrence: row.recurrence,
    childOrder: row.childOrder,
    isCompleted: row.isCompleted,
    completedAt: row.completedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    labelIds
  }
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

export function listTaskLabelLinks(): TaskLabel[] {
  return getDatabase().select().from(taskLabels).all()
}

export function listTasks(): Task[] {
  const links = labelMap()
  return getDatabase()
    .select()
    .from(tasks)
    .where(isNull(tasks.deletedAt))
    .orderBy(asc(tasks.childOrder), asc(tasks.createdAt))
    .all()
    .map((row) => toTask(row, links.get(row.id) ?? []))
}

export function getTask(id: string): Task | null {
  const row = getDatabase()
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, id), isNull(tasks.deletedAt)))
    .get()
  if (!row) return null
  const links = getDatabase().select().from(taskLabels).where(eq(taskLabels.taskId, id)).all()
  return toTask(
    row,
    links.map((link) => link.labelId)
  )
}

function resolveLabelIds(input: { labelIds?: string[]; labelNames?: string[] }): string[] {
  const ids = new Set<string>(input.labelIds ?? [])
  for (const name of input.labelNames ?? []) {
    const trimmed = name.trim()
    if (!trimmed) continue
    const existing = findLabelByName(trimmed)
    ids.add((existing ?? ensureLabel(trimmed)).id)
  }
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

export function createTask(input: CreateTaskInput): Task {
  const content = input.content.trim()
  if (!content) throw new Error('O conteúdo da tarefa é obrigatório')

  const connection = getSqlite()
  const db = getDatabase()
  const id = newId()
  const timestamp = nowIso()
  const order = nextOrder(connection, 'tasks', 'child_order')
  const dueDatetime = input.dueDatetime ?? null
  const dueDate = input.dueDate ?? deriveDueDate(dueDatetime)
  const recurrence = input.recurrence ?? null

  const labelIds = resolveLabelIds(input)
  const run = connection.transaction(() => {
    db.insert(tasks)
      .values({
        id,
        content,
        description: input.description ?? '',
        projectId: input.projectId ?? null,
        sectionId: input.sectionId ?? null,
        parentId: input.parentId ?? null,
        priority: input.priority ?? 1,
        dueDate,
        dueDatetime,
        dueTimezone: dueDate ? localTimeZone() : null,
        dueString: input.dueString ?? null,
        isRecurring: Boolean(recurrence),
        recurrence,
        childOrder: order,
        isCompleted: false,
        completedAt: null,
        createdAt: timestamp,
        updatedAt: timestamp
      })
      .run()
    replaceTaskLabels(id, labelIds)
    logChange(connection, 'task', id, 'create', { content })
  })
  run()

  const created = getTask(id)
  if (!created) throw new Error('Falha ao criar a tarefa')
  return created
}

export function updateTask(input: UpdateTaskInput): Task {
  const current = getTask(input.id)
  if (!current) throw new Error('Tarefa não encontrada')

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
    if (input.sectionId && input.projectId === undefined) {
      const section = db
        .select()
        .from(sections)
        .where(and(eq(sections.id, input.sectionId), isNull(sections.deletedAt)))
        .get()
      if (section) patch.projectId = section.projectId
    }
  }
  if (input.parentId !== undefined) {
    if (input.parentId === input.id) throw new Error('Uma tarefa não pode ser subtarefa de si mesma')
    patch.parentId = input.parentId
  }
  if (input.priority !== undefined) patch.priority = input.priority
  if (input.childOrder !== undefined) patch.childOrder = input.childOrder

  const touchesDue =
    input.dueDate !== undefined ||
    input.dueDatetime !== undefined ||
    input.dueString !== undefined ||
    input.recurrence !== undefined

  if (touchesDue) {
    const dueDatetime =
      input.dueDatetime !== undefined ? input.dueDatetime : input.dueDate === null ? null : current.dueDatetime
    const dueDate =
      input.dueDate !== undefined ? input.dueDate : input.dueDatetime !== undefined ? deriveDueDate(dueDatetime) : current.dueDate
    const recurrence = input.recurrence !== undefined ? input.recurrence : input.dueDate === null ? null : current.recurrence

    patch.dueDate = dueDate
    patch.dueDatetime = dueDate ? dueDatetime : null
    patch.dueTimezone = dueDate ? localTimeZone() : null
    patch.dueString = dueDate ? (input.dueString !== undefined ? input.dueString : current.dueString) : null
    patch.recurrence = recurrence
    patch.isRecurring = Boolean(recurrence)
  }

  const shouldReplaceLabels = input.labelIds !== undefined || input.labelNames !== undefined
  const labelIds = shouldReplaceLabels ? resolveLabelIds(input) : []

  const run = connection.transaction(() => {
    db.update(tasks).set(patch).where(eq(tasks.id, input.id)).run()
    if (shouldReplaceLabels) replaceTaskLabels(input.id, labelIds)
    logChange(connection, 'task', input.id, 'update', input)
  })
  run()

  const updated = getTask(input.id)
  if (!updated) throw new Error('Tarefa não encontrada')
  return updated
}

function nextRecurringDue(task: Task): { dueDate: string; dueDatetime: string | null } | null {
  if (!task.recurrence) return null
  const baseDate = task.dueDatetime
    ? new Date(task.dueDatetime)
    : task.dueDate
      ? parseDateKey(task.dueDate)
      : new Date()
  if (Number.isNaN(baseDate.getTime())) return null

  try {
    const options = RRule.parseString(task.recurrence)
    options.dtstart = baseDate
    const rule = new RRule(options)
    const next = rule.after(baseDate, false)
    if (!next) return null

    if (task.dueDatetime) {
      const withTime = new Date(next)
      withTime.setHours(
        baseDate.getHours(),
        baseDate.getMinutes(),
        baseDate.getSeconds(),
        0
      )
      return {
        dueDate: formatDateKey(withTime),
        dueDatetime: withTime.toISOString()
      }
    }

    return { dueDate: formatDateKey(next), dueDatetime: null }
  } catch {
    return null
  }
}

export function toggleTask(input: ToggleTaskInput): Task {
  const current = getTask(input.id)
  if (!current) throw new Error('Tarefa não encontrada')

  const connection = getSqlite()
  const db = getDatabase()
  const timestamp = nowIso()

  if (input.completed && current.isRecurring) {
    const next = nextRecurringDue(current)
    if (next) {
      db.update(tasks)
        .set({
          dueDate: next.dueDate,
          dueDatetime: next.dueDatetime,
          dueTimezone: localTimeZone(),
          updatedAt: timestamp
        })
        .where(eq(tasks.id, input.id))
        .run()
      logChange(connection, 'task', input.id, 'update', {
        advancedRecurrence: next
      })
      const advanced = getTask(input.id)
      if (!advanced) throw new Error('Tarefa não encontrada')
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

  logChange(connection, 'task', input.id, 'update', {
    isCompleted: input.completed
  })

  const updated = getTask(input.id)
  if (!updated) throw new Error('Tarefa não encontrada')
  return updated
}

export function reorderTasks(input: ReorderTasksInput): Task[] {
  const connection = getSqlite()
  const db = getDatabase()
  const timestamp = nowIso()

  const run = connection.transaction(() => {
    for (const item of input.items) {
      const current = db.select().from(tasks).where(eq(tasks.id, item.id)).get()
      if (!current) continue

      const nextProjectId =
        item.projectId !== undefined ? item.projectId : current.projectId
      const nextSectionId =
        item.sectionId !== undefined ? item.sectionId : current.sectionId
      const moved =
        nextProjectId !== current.projectId || nextSectionId !== current.sectionId

      db.update(tasks)
        .set({
          childOrder: item.childOrder,
          projectId: nextProjectId,
          sectionId: nextSectionId,
          updatedAt: timestamp
        })
        .where(eq(tasks.id, item.id))
        .run()

      if (moved) {
        // Subtasks follow their parent when it changes project/section.
        connection
          .prepare(
            `WITH RECURSIVE descendants(id) AS (
               SELECT id FROM tasks WHERE parent_id = ?
               UNION ALL
               SELECT t.id FROM tasks t JOIN descendants d ON t.parent_id = d.id
             )
             UPDATE tasks
             SET project_id = ?, section_id = ?, updated_at = ?
             WHERE id IN (SELECT id FROM descendants)`
          )
          .run(item.id, nextProjectId, nextSectionId, timestamp)
      }

      logChange(connection, 'task', item.id, 'update', {
        reorder: {
          childOrder: item.childOrder,
          projectId: nextProjectId,
          sectionId: nextSectionId
        }
      })
    }
  })

  run()
  return listTasks()
}

export function deleteTask(id: string): void {
  const current = getTask(id)
  if (!current) throw new Error('Tarefa não encontrada')

  const connection = getSqlite()
  const timestamp = nowIso()
  connection
    .prepare(
      `WITH RECURSIVE descendants(id) AS (
         SELECT id FROM tasks WHERE id = ?
         UNION ALL
         SELECT t.id FROM tasks t JOIN descendants d ON t.parent_id = d.id
       )
       UPDATE tasks
       SET deleted_at = ?, updated_at = ?
       WHERE id IN (SELECT id FROM descendants)`
    )
    .run(id, timestamp, timestamp)

  logChange(connection, 'task', id, 'delete', { id })
}

export function countOpenTasksByProject(): Map<string, number> {
  const rows = getDatabase()
    .select({ projectId: tasks.projectId, count: sql<number>`count(*)` })
    .from(tasks)
    .where(and(isNull(tasks.deletedAt), eq(tasks.isCompleted, false), sql`${tasks.projectId} IS NOT NULL`))
    .groupBy(tasks.projectId)
    .all()

  const map = new Map<string, number>()
  for (const row of rows) {
    if (row.projectId) map.set(row.projectId, row.count)
  }
  return map
}

export function countOpenTasksByLabel(): Map<string, number> {
  const rows = getSqlite()
    .prepare(
      `SELECT tl.label_id AS labelId, COUNT(*) AS count
       FROM task_labels tl
       JOIN tasks t ON t.id = tl.task_id
       WHERE t.deleted_at IS NULL AND t.is_completed = 0
       GROUP BY tl.label_id`
    )
    .all() as Array<{ labelId: string; count: number }>
  return new Map(rows.map((row) => [row.labelId, row.count]))
}

export function listTasksByIds(ids: string[]): Task[] {
  if (ids.length === 0) return []
  const links = labelMap()
  return getDatabase()
    .select()
    .from(tasks)
    .where(and(isNull(tasks.deletedAt), inArray(tasks.id, ids)))
    .all()
    .map((row) => toTask(row, links.get(row.id) ?? []))
}
