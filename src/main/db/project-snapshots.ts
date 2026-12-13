import { eq } from 'drizzle-orm'
import { isViewLayout } from '@shared/view-options'
import type { Project, Section } from '@shared/types'
import { getDatabase, getSqlite } from './database'
import { nowIso } from './helpers'
import { projects, sections } from './schema'
import {
  getTaskSnapshot,
  restoreTaskSnapshots,
  sanitizeTaskContainers,
  type TaskSnapshot
} from './tasks'

export interface ProjectSnapshot extends Project {
  deletedAt: string | null
  archivedAt: string | null
}

export interface SectionSnapshot extends Section {
  deletedAt: string | null
}

export interface ProjectBundle {
  project: ProjectSnapshot
  sections: SectionSnapshot[]
  tasks: TaskSnapshot[]
}

export function getProjectSnapshot(id: string): ProjectSnapshot | null {
  const row = getDatabase().select().from(projects).where(eq(projects.id, id)).get()
  if (!row) return null
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    parentId: row.parentId,
    childOrder: row.childOrder,
    isFavorite: row.isFavorite,
    viewStyle: isViewLayout(row.viewStyle) ? row.viewStyle : 'list',
    description: row.description,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    archivedAt: row.archivedAt,
    deletedAt: row.deletedAt
  }
}

function getSectionSnapshots(projectId: string): SectionSnapshot[] {
  return getDatabase()
    .select()
    .from(sections)
    .where(eq(sections.projectId, projectId))
    .all()
    .map((row) => ({
      id: row.id,
      projectId: row.projectId,
      name: row.name,
      sectionOrder: row.sectionOrder,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt
    }))
}

export function getProjectBundle(id: string): ProjectBundle | null {
  const project = getProjectSnapshot(id)
  if (!project) return null

  const rows = getSqlite()
    .prepare(
      `SELECT id FROM tasks
       WHERE project_id = ?
          OR section_id IN (SELECT id FROM sections WHERE project_id = ?)`
    )
    .all(id, id) as Array<{ id: string }>

  const tasks = rows
    .map((row) => getTaskSnapshot(row.id))
    .filter((snapshot): snapshot is TaskSnapshot => snapshot !== null)

  return {
    project,
    sections: getSectionSnapshots(id),
    tasks
  }
}

export function restoreProjectBundles(bundles: ProjectBundle[]): void {
  if (bundles.length === 0) return
  const connection = getSqlite()

  const run = connection.transaction(() => {
    connection.pragma('defer_foreign_keys = ON')
    for (const bundle of bundles) {
      const project = bundle.project
      connection
        .prepare(
          `INSERT INTO projects (
             id, name, color, parent_id, child_order, is_favorite, view_style,
             description, created_at, updated_at, deleted_at, archived_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             color = excluded.color,
             parent_id = excluded.parent_id,
             child_order = excluded.child_order,
             is_favorite = excluded.is_favorite,
             description = excluded.description,
             -- List/board is not undoable (E17d): an undo keeps the current one.
             created_at = excluded.created_at,
             updated_at = excluded.updated_at,
             deleted_at = excluded.deleted_at,
             archived_at = excluded.archived_at`
        )
        .run(
          project.id,
          project.name,
          project.color,
          project.parentId,
          project.childOrder,
          project.isFavorite ? 1 : 0,
          project.viewStyle,
          // Snapshots from before v20 have no description (plan E55).
          project.description ?? '',
          project.createdAt,
          project.updatedAt,
          project.deletedAt,
          project.archivedAt
        )

      for (const section of bundle.sections) {
        connection
          .prepare(
            `INSERT INTO sections (
               id, project_id, name, section_order, created_at, updated_at, deleted_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET
               project_id = excluded.project_id,
               name = excluded.name,
               section_order = excluded.section_order,
               created_at = excluded.created_at,
               updated_at = excluded.updated_at,
               deleted_at = excluded.deleted_at`
          )
          .run(
            section.id,
            section.projectId,
            section.name,
            section.sectionOrder,
            section.createdAt,
            section.updatedAt,
            section.deletedAt
          )
      }

      restoreTaskSnapshots(bundle.tasks)
    }
  })

  run()
}

/**
 * Undoing "Criar projeto" (or redoing "Excluir projeto") removes what the
 * entry recorded: the project and the sections and tasks of its bundle
 * (plan E29.4). A task that reached the project another way is not deleted
 * with it: it goes to the Inbox. Sections that are not in the bundle stay
 * with the (deleted) project, so redo brings them back with it.
 */
export function softDeleteProjectBundles(bundles: ProjectBundle[]): void {
  if (bundles.length === 0) return
  const connection = getSqlite()
  const timestamp = nowIso()
  const deleteTask = connection.prepare(
    'UPDATE tasks SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL'
  )
  const deleteSection = connection.prepare(
    'UPDATE sections SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL'
  )
  const deleteProject = connection.prepare(
    'UPDATE projects SET deleted_at = ?, updated_at = ? WHERE id = ?'
  )
  const leftovers = connection.prepare(
    `SELECT id FROM tasks
     WHERE deleted_at IS NULL
       AND (project_id = ? OR section_id IN (SELECT id FROM sections WHERE project_id = ?))`
  )

  const run = connection.transaction(() => {
    for (const bundle of bundles) {
      for (const task of bundle.tasks) deleteTask.run(timestamp, timestamp, task.id)
      for (const section of bundle.sections) deleteSection.run(timestamp, timestamp, section.id)
      deleteProject.run(timestamp, timestamp, bundle.project.id)
    }
    const orphans = bundles.flatMap((bundle) =>
      (leftovers.all(bundle.project.id, bundle.project.id) as Array<{ id: string }>).map(
        (row) => row.id
      )
    )
    sanitizeTaskContainers(orphans)
  })

  run()
}
