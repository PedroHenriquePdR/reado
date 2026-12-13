import type Database from 'better-sqlite3'
import { normalizeViewOptionsMap, type ViewOptionsMap } from '@shared/view-options'

export function storedViewOptions(raw: unknown): ViewOptionsMap {
  if (typeof raw !== 'string') return {}
  try {
    return normalizeViewOptionsMap(JSON.parse(raw))
  } catch {
    return {}
  }
}

/** Before v24, Calendar and Table could live only in the view options.
 * An archived project may temporarily disappear from that map. */
export function backfillProjectLayouts(connection: Database.Database): void {
  const raw = connection.prepare("SELECT value FROM settings WHERE key = 'viewOptions'").pluck().get()
  const update = connection.prepare('UPDATE projects SET view_style = ? WHERE id = ?')
  for (const [key, options] of Object.entries(storedViewOptions(raw))) {
    if (key.startsWith('project:') && options.layout) update.run(options.layout, key.slice('project:'.length))
  }
}
