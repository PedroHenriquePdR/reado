import type Database from 'better-sqlite3'
import { getSqlite } from './database'

const MIGRATED_KEY = 'subtasksCollapsedMigrated'

/** A restore, even of a pre-v24 backup, wins over the old browser profile. */
export function finishCollapseMigration(connection: Database.Database): void {
  connection.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(MIGRATED_KEY, 'true')
}

export function readCollapsedTasks(legacy?: string[]): string[] {
  const connection = getSqlite()
  if (legacy && !connection.prepare('SELECT 1 FROM settings WHERE key = ?').get(MIGRATED_KEY)) {
    connection.transaction(() => {
      if (legacy.length) writeCollapsed(legacy, true)
      finishCollapseMigration(connection)
    })()
  }
  return connection.prepare(
    'SELECT id FROM tasks WHERE subtasks_collapsed = 1 AND deleted_at IS NULL AND archived_at IS NULL'
  ).pluck().all() as string[]
}

function writeCollapsed(ids: string[], collapsed: boolean): void {
  // UI state belongs to this row, outside task history and updated_at.
  getSqlite().prepare(`
    UPDATE tasks SET subtasks_collapsed = ?
    WHERE deleted_at IS NULL AND id IN (SELECT value FROM json_each(?))
  `).run(Number(collapsed), JSON.stringify(ids))
}

/** Deltas keep two windows from overwriting unrelated choices. */
export function setTasksCollapsed(input: { ids: string[]; collapsed: boolean }): string[] {
  writeCollapsed(input.ids, input.collapsed)
  return readCollapsedTasks()
}
