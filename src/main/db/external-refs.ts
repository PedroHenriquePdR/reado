import type Database from 'better-sqlite3'
import { nowIso } from './helpers'

/** Tables whose rows an import can point to, and how "still here" reads. */
const ALIVE: Record<string, string> = {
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
  const find = connection.prepare('SELECT local_id FROM external_refs WHERE source = ? AND entity = ? AND external_id = ?')
  const save = connection.prepare(
    `INSERT INTO external_refs (source, entity, external_id, local_id, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(source, entity, external_id) DO UPDATE SET local_id = excluded.local_id, created_at = excluded.created_at`
  )
  return {
    existing(entity: keyof typeof ALIVE, externalId: string): string | null {
      const row = find.get(source, entity, externalId) as { local_id: string } | undefined
      if (!row) return null
      return connection.prepare(ALIVE[entity]).get(row.local_id) ? row.local_id : null
    },
    remember(entity: keyof typeof ALIVE, externalId: string, localId: string): void {
      save.run(source, entity, externalId, localId, nowIso())
    }
  }
}
