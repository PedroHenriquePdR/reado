import { afterEach, beforeEach } from 'vitest'
import { closeDatabase, initDatabase } from '../db/database'

/**
 * Gives every test of the calling file a fresh in-memory SQLite database
 * with all migrations applied. better-sqlite3 13 is an N-API addon, so the
 * same binary loads in Node (Vitest) and in Electron.
 */
export function useTestDatabase(): void {
  beforeEach(() => {
    initDatabase(':memory:')
  })
  afterEach(() => {
    closeDatabase()
  })
}
