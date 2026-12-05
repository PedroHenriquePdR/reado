import type { ArchiveSnapshot } from '@shared/types'
import { getSqlite } from './database'
import { logChange, nowIso } from './helpers'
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
  return {
    tasks: listArchivedTasks(),
    projects: listArchivedProjects()
  }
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
  // Subtasks archived (or deleted) earlier keep their own state and archive
  // date; overwriting it would make restoring the parent bring them back.
  const before = uniqueSnapshots(ids).filter(
    (snapshot) => !snapshot.archivedAt && !snapshot.deletedAt
  )
  if (before.length === 0) return { count: 0 }

  const connection = getSqlite()
  setTasksArchived(
    before.map((snapshot) => snapshot.id),
    nowIso()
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
function coArchivedSnapshots(ids: string[]): TaskSnapshot[] {
  const map = new Map<string, TaskSnapshot>()
  for (const id of ids) {
    const family = collectTaskSnapshots(id)
    const root = family.find((snapshot) => snapshot.id === id)
    if (!root?.archivedAt) continue
    for (const snapshot of family) {
      if (snapshot.archivedAt === root.archivedAt) map.set(snapshot.id, snapshot)
    }
  }
  return [...map.values()]
}

export function restoreArchivedTasks(ids: string[]): { count: number; movedToInbox: number } {
  const before = coArchivedSnapshots(ids)
  if (before.length === 0) return { count: 0, movedToInbox: 0 }

  const connection = getSqlite()
  const restoredIds = before.map((snapshot) => snapshot.id)
  let movedToInbox = 0
  const run = connection.transaction(() => {
    setTasksArchived(restoredIds, null)
    // A task of an archived/deleted project would come back invisible.
    movedToInbox = sanitizeTaskContainers(restoredIds).length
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
  const timestamp = nowIso()

  const run = connection.transaction(() => {
    setTasksArchived(activeTaskIds, timestamp)
    const archive = connection.prepare(
      'UPDATE projects SET archived_at = ?, updated_at = ? WHERE id = ?'
    )
    for (const projectId of ids) archive.run(timestamp, timestamp, projectId)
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
export function restoreArchivedProject(id: string): { count: number } {
  const root = getProjectSnapshot(id)
  if (!root || root.deletedAt) throw new AppError('project.notFound', 'Projeto não encontrado')
  const projectArchivedAt = root.archivedAt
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
