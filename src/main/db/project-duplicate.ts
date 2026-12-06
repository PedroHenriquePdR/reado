import type { Project } from '@shared/types'
import { AppError } from '@shared/errors'
import { getSqlite } from './database'
import { logChange, mutation, newId, nowIso } from './helpers'
import { getProjectSnapshot } from './project-snapshots'
import { getProject } from './projects'
import { createSection, listSections } from './sections'
import { getSettings, updateSettings } from './settings'
import { collectTaskSnapshots, getTaskSnapshot, insertTaskCopies, type TaskSnapshot } from './tasks'

/**
 * Duplicates a project as the original does (plan E25c): "Cópia de <nome>"
 * right below it, with its color, layout, view options, sections and active
 * tasks (dates, priorities, labels, subtasks). Comments, reminders,
 * completed tasks, archived sections, the favorite mark and subprojects stay
 * behind. One undo step removes the copy.
 */
export function duplicateProject(id: string): Project {
  return mutation('project.duplicate', () => {
    const source = getProject(id)
    if (!source) throw new AppError('project.notFound', 'Projeto não encontrado')
    const connection = getSqlite()
    const timestamp = nowIso()

    // Right below the original, among its siblings.
    const next = connection
      .prepare(
        `SELECT MIN(child_order) AS next FROM projects
          WHERE deleted_at IS NULL AND parent_id IS ? AND child_order > ?`
      )
      .get(source.parentId, source.childOrder) as { next: number | null }
    const order = next.next === null ? source.childOrder + 1 : (source.childOrder + next.next) / 2
    const copyId = newId()
    connection
      .prepare(
        `INSERT INTO projects (id, name, color, parent_id, child_order, is_favorite, view_style, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`
      )
      .run(copyId, `Cópia de ${source.name}`, source.color, source.parentId, order, source.viewStyle, timestamp, timestamp)
    const snapshot = getProjectSnapshot(copyId)
    logChange(connection, 'project', copyId, 'create', {
      undoable: true,
      entity: 'project',
      action: 'create',
      label: 'Duplicar projeto',
      before: null,
      after: snapshot ? [{ project: snapshot, sections: [], tasks: [] }] : []
    })

    // Active sections, in their order (archived ones stay behind).
    const sectionIds = new Map<string, string>()
    for (const section of listSections().filter((item) => item.projectId === id)) {
      sectionIds.set(section.id, createSection({ projectId: copyId, name: section.name }).id)
    }

    // Active tasks with their active subtasks; a completed one is left out
    // with everything under it, as duplicating a task does (E40d).
    const roots = (
      connection
        .prepare(
          `SELECT t.id FROM tasks t
            WHERE t.project_id = ? AND t.deleted_at IS NULL AND t.archived_at IS NULL AND t.is_completed = 0
              AND (t.parent_id IS NULL OR NOT EXISTS (SELECT 1 FROM tasks p WHERE p.id = t.parent_id AND p.project_id = t.project_id))`
        )
        .all(id) as Array<{ id: string }>
    ).map((row) => row.id)
    const family: TaskSnapshot[] = []
    for (const root of roots) {
      const skipped = new Set<string>()
      for (const item of collectTaskSnapshots(root)) {
        const leave =
          item.deletedAt !== null || item.archivedAt !== null || item.isCompleted || skipped.has(item.parentId ?? '')
        if (leave) skipped.add(item.id)
        else family.push(item)
      }
    }
    const ids = new Map(family.map((item) => [item.id, newId()]))
    insertTaskCopies(family, ids, timestamp, (item) => ({
      projectId: copyId,
      sectionId: item.sectionId ? (sectionIds.get(item.sectionId) ?? null) : null,
      parentId: item.parentId ? (ids.get(item.parentId) ?? null) : null,
      childOrder: item.childOrder
    }))
    if (ids.size > 0) {
      logChange(connection, 'task', [...ids.values()][0], 'create', {
        undoable: true,
        action: 'create',
        label: 'Duplicar projeto',
        before: null,
        after: [...ids.values()]
          .map((taskId) => getTaskSnapshot(taskId))
          .filter((item): item is TaskSnapshot => item !== null)
      })
    }

    // The view options come along (they live in the settings).
    const options = getSettings().viewOptions
    const own = options[`project:${id}`]
    if (own) updateSettings({ viewOptions: { ...options, [`project:${copyId}`]: own } })

    const copy = getProject(copyId)
    if (!copy) throw new AppError('project.notFound', 'Projeto não encontrado')
    return copy
  })
}
