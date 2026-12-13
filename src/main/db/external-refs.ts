import type Database from 'better-sqlite3'
import { nowIso } from './helpers'

/** Tables whose rows an import can point to, and how "still here" reads. */
const ALIVE = {
  comment: 'SELECT 1 FROM comments WHERE id = ? AND task_id IS NULL AND project_id IS ? AND deleted_at IS NULL',
  project: 'SELECT 1 FROM projects WHERE id = ? AND deleted_at IS NULL',
  section: 'SELECT 1 FROM sections WHERE id = ? AND deleted_at IS NULL',
  task: 'SELECT 1 FROM tasks WHERE id = ? AND deleted_at IS NULL',
  filter: 'SELECT 1 FROM filters WHERE id = ? AND deleted_at IS NULL',
  completion: 'SELECT 1 FROM task_completions WHERE id = ?'
}

/**
 * Where an imported record lives here (plan E35b, external_refs): the local
 * id while it still exists, so a second import of the same export reuses
 * it; a record deleted here (or undone) is created again.
 */
export function importRefs(connection: Database.Database, source: string) {
  const find = connection.prepare('SELECT local_id FROM external_refs WHERE source = ? AND entity = ? AND external_id = ? ORDER BY created_at DESC, rowid DESC')
  const save = connection.prepare(
    `INSERT INTO external_refs (source, entity, external_id, local_id, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(source, entity, external_id, local_id) DO NOTHING`
  )
  return {
    existing(entity: keyof typeof ALIVE, externalId: string, projectId: string | null = null): string | null {
      const rows = find.all(source, entity, externalId) as Array<{ local_id: string }>
      if (rows.length === 0) return null
      const alive = connection.prepare(ALIVE[entity])
      for (const { local_id } of rows) {
        if (entity === 'comment' ? alive.get(local_id, projectId) : alive.get(local_id)) return local_id
      }
      return null
    },
    remember(entity: keyof typeof ALIVE, externalId: string, localId: string): void {
      save.run(source, entity, externalId, localId, nowIso())
    }
  }
}
