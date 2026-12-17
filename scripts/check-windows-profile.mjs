import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'

// The Sync API sample omits deleted and completed tasks on import (E35).
// A truncated first import could otherwise match both exports.
const expectedRows = { projects: 1, sections: 2, tasks: 7, task_labels: 2, labels: 2, comments: 1 }
export const profileTables = Object.keys(expectedRows)

/** The export alone cannot prove which database was opened. Read the same
 * six tables independently, after the installed CLI has exited. Both
 * versions in this upgrade test use schema 25. Log no row contents. */
export function verifyWindowsProfile(db, result, version) {
  assert.equal(result.formatVersion, 2, 'Formato de backup incorreto')
  assert.equal(result.appVersion, version, 'O executável não corresponde à versão instalada')
  assert.equal(result.schemaVersion, 25, 'Esquema da exportação incorreto')
  assert.equal(db.pragma('user_version', { simple: true }), result.schemaVersion, 'Esquema do banco incorreto')
  assert.equal(db.pragma('integrity_check', { simple: true }), 'ok', 'Falha de integridade no perfil')
  assert.equal(db.pragma('foreign_key_check').length, 0, 'Vínculo inválido no perfil')
  for (const name of profileTables) {
    const rows = db.prepare(`SELECT * FROM ${name}`).all()
    assert.equal(rows.length, expectedRows[name], 'Contagem incorreta no perfil de ensaio, ' + name)
    assert.ok(isDeepStrictEqual(rows, result.tables?.[name]), 'Banco e exportação divergem em ' + name)
  }
  return result.tables
}
