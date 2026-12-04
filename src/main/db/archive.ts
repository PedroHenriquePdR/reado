import type { ArchiveSnapshot } from '@shared/types'
import { getSqlite } from './database'
import { logChange, nowIso } from './helpers'
import { getProjectBundle } from './project-snapshots'
import { listArchivedProjects } from './projects'
import {
  collectTaskSnapshots,
  getTaskSnapshot,
  listArchivedTasks,
  type TaskSnapshot
} from './tasks'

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
  const before = uniqueSnapshots(ids)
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

export function restoreArchivedTasks(ids: string[]): { count: number } {
  const before = uniqueSnapshots(ids)
  if (before.length === 0) return { count: 0 }

  const connection = getSqlite()
  setTasksArchived(
    before.map((snapshot) => snapshot.id),
    null
  )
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

  return { count: after.length }
}

export function archiveProject(id: string): { count: number } {
  const before = getProjectBundle(id)
  if (!before) throw new Error('Projeto não encontrado')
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
  if (!before) throw new Error('Projeto não encontrado')

  const archivedTaskIds = before.tasks
    .filter((task) => !task.deletedAt && task.archivedAt)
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


