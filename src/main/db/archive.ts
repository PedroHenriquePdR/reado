import type { ArchiveSnapshot } from '@shared/types'
import { getSqlite } from './database'
import { logChange, nowIso } from './helpers'
import { getProjectBundle } from './project-snapshots'
import { listArchivedProjects } from './projects'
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

export function archiveProject(id: string): { count: number } {
  const before = getProjectBundle(id)
  if (!before) throw new AppError('project.notFound', 'Projeto não encontrado')
  if (before.project.archivedAt) return { count: 0 }

  const activeTaskIds = before.tasks
    .filter((task) => !task.deletedAt && !task.archivedAt)
    .map((task) => task.id)
  const connection = getSqlite()
  const timestamp = nowIso()

  setTasksArchived(activeTaskIds, timestamp)
  connection
    .prepare('UPDATE projects SET archived_at = ?, updated_at = ? WHERE id = ?')
    .run(timestamp, timestamp, id)
  const after = getProjectBundle(id)
  logChange(connection, 'project', id, 'update', {
    undoable: true,
    entity: 'project',
    action: 'archive',
    label: 'Arquivar projeto',
    before: [before],
    after: after ? [after] : null
  })

  return { count: activeTaskIds.length }
}

export function restoreArchivedProject(id: string): { count: number } {
  const before = getProjectBundle(id)
  if (!before) throw new AppError('project.notFound', 'Projeto não encontrado')

  // Only tasks archived together with the project (same timestamp, see
  // archiveProject). Tasks archived on their own before stay archived.
  const projectArchivedAt = before.project.archivedAt
  const archivedTaskIds = before.tasks
    .filter(
      (task) =>
        !task.deletedAt && task.archivedAt !== null && task.archivedAt === projectArchivedAt
    )
    .map((task) => task.id)
  const connection = getSqlite()
  const timestamp = nowIso()

  setTasksArchived(archivedTaskIds, null)
  connection
    .prepare('UPDATE projects SET archived_at = NULL, updated_at = ? WHERE id = ?')
    .run(timestamp, id)
  const after = getProjectBundle(id)
  logChange(connection, 'project', id, 'update', {
    undoable: true,
    entity: 'project',
    action: 'restore',
    label: 'Restaurar projeto',
    before: [before],
    after: after ? [after] : null
  })

  return { count: archivedTaskIds.length }
}


