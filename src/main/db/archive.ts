import type { ArchivedSection, ArchiveSnapshot } from '@shared/types'
import { archiveStamp, archiveStamps, rememberArchiveStamp } from './archive-stamp'
import { getSqlite } from './database'
import { atomic, logChange, mutation, nowIso } from './helpers'
import { logRows, readRows } from './rows'
import { getProjectBundle, getProjectSnapshot, type ProjectBundle } from './project-snapshots'
import { listArchivedProjects, projectSubtreeIds } from './projects'
import {
  collectTaskSnapshots,
  getTaskSnapshot,
  listArchivedTasks,
  sanitizeTaskContainers,
  type TaskSnapshot
} from './tasks'
import { AppError } from '@shared/errors'

function uniqueSnapshots(ids: string[]): TaskSnapshot[] {
  const map = new Map<string, TaskSnapshot>()
  for (const id of ids) {
    for (const snapshot of collectTaskSnapshots(id)) {
      map.set(snapshot.id, snapshot)
    }
  }
  return [...map.values()]
}

export function listArchive(): ArchiveSnapshot {
  const snapshot = {
    tasks: listArchivedTasks(),
    projects: listArchivedProjects(),
    sections: listArchivedSections()
  }
  for (const items of [snapshot.projects, snapshot.sections, snapshot.tasks]) {
    for (const item of items) rememberArchiveStamp(item.archivedAt)
  }
  return snapshot
}

function listArchivedSections(): ArchivedSection[] {
  const rows = getSqlite()
    .prepare(
      `SELECT s.id, s.project_id, s.name, s.archived_at,
              (SELECT COUNT(*) FROM tasks t
                WHERE t.section_id = s.id AND t.deleted_at IS NULL AND t.archived_at = s.archived_at) AS task_count
         FROM sections s
         JOIN projects p ON p.id = s.project_id
        WHERE s.archived_at IS NOT NULL AND s.deleted_at IS NULL
          AND p.deleted_at IS NULL AND p.archived_at IS NULL
        ORDER BY s.archived_at DESC`
    )
    .all() as Array<{ id: string; project_id: string; name: string; archived_at: string; task_count: number }>
  return rows.map((row) => ({
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    archivedAt: row.archived_at,
    taskCount: row.task_count
  }))
}

function sectionInActiveProject(id: string) {
  const section = readRows('section', [id], getSqlite())[0]
  if (!section || section.deleted_at) throw new AppError('section.notFound', 'Seção não encontrada')
  const project = getProjectSnapshot(section.project_id as string)
  if (!project || project.deletedAt || project.archivedAt) {
    throw new AppError('task.editConflict', 'O projeto mudou durante a edição')
  }
  return section
}

/**
 * Archives the section with its active tasks, all with one timestamp
 * (plan E25a, decision 22); one undo step brings both back.
 */
export function archiveSection(id: string): { count: number } {
  return archiveSections([id])
}

/** Import can archive many sections in one step. Each keeps its own group. */
export function archiveSections(ids: string[]): { count: number } {
  if (ids.length === 0) return { count: 0 }
  return mutation('section.archive', () => {
    const connection = getSqlite()
    const active = [...new Set(ids)].map(sectionInActiveProject).filter(section => !section.archived_at)
    const timestamp = nowIso()
    const stamps = archiveStamps(timestamp, active.length)
    let count = 0
    for (const [index, section] of active.entries()) {
      const id = section.id
      const stamp = stamps[index]
      const taskIds = (
        connection
          .prepare('SELECT id FROM tasks WHERE section_id = ? AND deleted_at IS NULL AND archived_at IS NULL')
          .all(id) as Array<{ id: string }>
      ).map((row) => row.id)
      const before = taskIds.map((taskId) => getTaskSnapshot(taskId)).filter((snapshot): snapshot is TaskSnapshot => snapshot !== null)
      setTasksArchived(taskIds, stamp)
      if (before.length > 0) {
        logChange(connection, 'task', before[0].id, 'update', {
          undoable: true,
          action: 'update',
          label: 'Arquivar seção',
          before,
          after: taskIds.map((taskId) => getTaskSnapshot(taskId)).filter((snapshot): snapshot is TaskSnapshot => snapshot !== null)
        })
      }
      connection.prepare('UPDATE sections SET archived_at = ?, updated_at = ? WHERE id = ?').run(stamp, timestamp, id)
      logRows('section', id, 'update', 'section.archive', [section], readRows('section', [id], connection), connection)
      count += taskIds.length
    }
    return { count }
  })
}

/** Unarchives the section and only the tasks archived together with it. */
export function restoreArchivedSection(id: string, expectedArchivedAt?: string): { count: number } {
  return mutation('section.restore', () => {
    const connection = getSqlite()
    const section = sectionInActiveProject(id)
    const archivedAt = section.archived_at as string | null
    checkArchiveDate(archivedAt, expectedArchivedAt)
    if (!archivedAt) return { count: 0 }
    const taskIds = (
      connection
        .prepare('SELECT id FROM tasks WHERE section_id = ? AND deleted_at IS NULL AND archived_at = ?')
        .all(id, archivedAt) as Array<{ id: string }>
    ).map((row) => row.id)
    const before = taskIds.map((taskId) => getTaskSnapshot(taskId)).filter((snapshot): snapshot is TaskSnapshot => snapshot !== null)
    setTasksArchived(taskIds, null)
    if (before.length > 0) {
      logChange(connection, 'task', before[0].id, 'update', {
        undoable: true,
        action: 'update',
        label: 'Desarquivar seção',
        before,
        after: taskIds.map((taskId) => getTaskSnapshot(taskId)).filter((snapshot): snapshot is TaskSnapshot => snapshot !== null)
      })
    }
    const timestamp = nowIso()
    connection.prepare('UPDATE sections SET archived_at = NULL, updated_at = ? WHERE id = ?').run(timestamp, id)
    logRows('section', id, 'update', 'section.restore', [section], readRows('section', [id], connection), connection)
    return { count: taskIds.length }
  })
}

function setTasksArchived(ids: string[], archivedAt: string | null): void {
  if (ids.length === 0) return
  const connection = getSqlite()
  const timestamp = nowIso()
  const run = connection.transaction(() => {
    const statement = connection.prepare(
      'UPDATE tasks SET archived_at = ?, updated_at = ? WHERE id = ?'
    )
    for (const id of ids) statement.run(archivedAt, timestamp, id)
  })
  run()
}

export function archiveTasks(ids: string[]): { count: number } {
  return atomic(() => applyArchive(ids))
}

function applyArchive(ids: string[]): { count: number } {
  // Subtasks archived (or deleted) earlier keep their own state and archive
  // date; overwriting it would make restoring the parent bring them back.
  const before = uniqueSnapshots(ids).filter(
    (snapshot) => !snapshot.archivedAt && !snapshot.deletedAt
  )
  if (before.length === 0) return { count: 0 }

  const connection = getSqlite()
  setTasksArchived(
    before.map((snapshot) => snapshot.id),
    archiveStamp(nowIso())
  )
  const after = before
    .map((snapshot) => getTaskSnapshot(snapshot.id))
    .filter((snapshot): snapshot is TaskSnapshot => snapshot !== null)

  logChange(connection, 'task', before[0].id, 'update', {
    undoable: true,
    action: 'update',
    label: before.length === 1 ? 'Arquivar tarefa' : 'Arquivar tarefas',
    before,
    after
  })

  return { count: after.length }
}

/**
 * Snapshots to restore for the requested archived tasks: each task plus only
 * the descendants archived together with it (same `archived_at`). Subtasks
 * archived separately, earlier or later, stay archived.
 */
function coArchivedSnapshots(ids: string[], expectedArchivedAt?: string): TaskSnapshot[] {
  const map = new Map<string, TaskSnapshot>()
  for (const id of ids) {
    const family = collectTaskSnapshots(id)
    const root = family.find((snapshot) => snapshot.id === id)
    checkArchiveDate(root?.deletedAt ? null : root?.archivedAt, expectedArchivedAt)
    if (!root?.archivedAt || root.deletedAt) continue
    for (const snapshot of family) {
      if (!snapshot.deletedAt && snapshot.archivedAt === root.archivedAt) map.set(snapshot.id, snapshot)
    }
  }
  return [...map.values()]
}

function checkArchiveDate(value: string | null | undefined, expected: string | undefined): void {
  if (expected !== undefined && value !== expected) {
    throw new AppError('task.editConflict', 'O item mudou durante a edição')
  }
}

export function restoreArchivedTasks(ids: string[], expectedArchivedAt?: string): { count: number; movedToInbox: number } {
  const before = coArchivedSnapshots(ids, expectedArchivedAt)
  if (before.length === 0) return { count: 0, movedToInbox: 0 }

  const connection = getSqlite()
  const restoredIds = before.map((snapshot) => snapshot.id)
  let movedToInbox = 0
  const run = connection.transaction(() => {
    setTasksArchived(restoredIds, null)
    // A task of an archived/deleted project would come back invisible.
    movedToInbox = sanitizeTaskContainers(restoredIds).length
    // Restoring only a subtask makes it a root if its parent remains
    // archived. Check after restoring the entire batch to keep descendants.
    const detach = connection.prepare(`
      UPDATE tasks SET parent_id = NULL
       WHERE id = ? AND parent_id IS NOT NULL AND deleted_at IS NULL
         AND NOT EXISTS (
           SELECT 1 FROM tasks p
            WHERE p.id = tasks.parent_id AND p.archived_at IS NULL AND p.deleted_at IS NULL
              AND p.project_id IS tasks.project_id AND p.section_id IS tasks.section_id
         )`)
    for (const item of before) if (item.parentId) detach.run(item.id)
  })
  run()
  const after = before
    .map((snapshot) => getTaskSnapshot(snapshot.id))
    .filter((snapshot): snapshot is TaskSnapshot => snapshot !== null)

  logChange(connection, 'task', before[0].id, 'update', {
    undoable: true,
    action: 'update',
    label: before.length === 1 ? 'Restaurar tarefa' : 'Restaurar tarefas',
    before,
    after
  })

  return { count: after.length, movedToInbox }
}

function bundlesOf(ids: string[]): ProjectBundle[] {
  return ids
    .map((projectId) => getProjectBundle(projectId))
    .filter((bundle): bundle is ProjectBundle => bundle !== null)
}

/**
 * Archives the project and its active subprojects with one timestamp, so
 * restoring brings back exactly what went together (plan E16c).
 */
export function archiveProject(id: string): { count: number } {
  const root = getProjectBundle(id)
  if (!root) throw new AppError('project.notFound', 'Projeto não encontrado')
  if (root.project.archivedAt) return { count: 0 }

  const ids = [id, ...projectSubtreeIds(id)].filter((projectId) => {
    const snapshot = getProjectSnapshot(projectId)
    return snapshot !== null && !snapshot.archivedAt && !snapshot.deletedAt
  })
  const before = bundlesOf(ids)
  const activeTaskIds = before.flatMap((bundle) =>
    bundle.tasks.filter((task) => !task.deletedAt && !task.archivedAt).map((task) => task.id)
  )
  const connection = getSqlite()
  const run = connection.transaction(() => {
    const timestamp = nowIso()
    const stamp = archiveStamp(timestamp)
    setTasksArchived(activeTaskIds, stamp)
    const archive = connection.prepare(
      'UPDATE projects SET archived_at = ?, updated_at = ? WHERE id = ?'
    )
    for (const projectId of ids) archive.run(stamp, timestamp, projectId)
  })
  run()
  const after = bundlesOf(ids)
  logChange(connection, 'project', id, 'update', {
    undoable: true,
    entity: 'project',
    action: 'archive',
    label: 'Arquivar projeto',
    before,
    after
  })

  return { count: activeTaskIds.length }
}

/**
 * Restores the project, the subprojects archived together with it and the
 * tasks archived together with each. Things archived on their own, before
 * or after, stay archived. A subproject whose parent is still archived (or
 * was deleted) comes back at the top level, so it does not stay invisible.
 */
export function restoreArchivedProject(id: string, expectedArchivedAt?: string): { count: number } {
  const root = getProjectSnapshot(id)
  if (!root || root.deletedAt) throw new AppError('project.notFound', 'Projeto não encontrado')
  const projectArchivedAt = root.archivedAt
  checkArchiveDate(projectArchivedAt, expectedArchivedAt)
  if (!projectArchivedAt) return { count: 0 }

  const ids = [id, ...projectSubtreeIds(id)].filter(
    (projectId) => getProjectSnapshot(projectId)?.archivedAt === projectArchivedAt
  )
  const before = bundlesOf(ids)
  const archivedTaskIds = before.flatMap((bundle) =>
    bundle.tasks
      .filter((task) => !task.deletedAt && task.archivedAt === projectArchivedAt)
      .map((task) => task.id)
  )
  const parent = root.parentId ? getProjectSnapshot(root.parentId) : null
  const parentActive = parent !== null && !parent.archivedAt && !parent.deletedAt
  const connection = getSqlite()
  const timestamp = nowIso()

  const run = connection.transaction(() => {
    setTasksArchived(archivedTaskIds, null)
    const restore = connection.prepare(
      'UPDATE projects SET archived_at = NULL, updated_at = ? WHERE id = ?'
    )
    for (const projectId of ids) restore.run(timestamp, projectId)
    if (root.parentId && !parentActive) {
      connection
        .prepare('UPDATE projects SET parent_id = NULL WHERE id = ?')
        .run(id)
    }
  })
  run()
  const after = bundlesOf(ids)
  logChange(connection, 'project', id, 'update', {
    undoable: true,
    entity: 'project',
    action: 'restore',
    label: 'Restaurar projeto',
    before,
    after
  })

  return { count: archivedTaskIds.length }
}
