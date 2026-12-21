import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'

// The Sync API sample omits deleted and completed tasks on import (E35).
// A truncated first import could otherwise match both exports.
const expectedRows = { projects: 1, sections: 2, tasks: 7, task_labels: 2, labels: 2, comments: 1 }
export const profileTables = Object.keys(expectedRows)

/** The expected schema must come from the installed release, never from
 * the database under test or its export. */
export function profileSchema(version) {
  assert.match(version, /^0\.(47|48|49|50|51|52)\.\d+$/)
  return Number(version.split('.')[1]) >= 50 ? 26 : 25
}

/** The export alone cannot prove which database was opened. Read the same
 * tables independently after the installed CLI has exited. Log no row contents. */
export function verifyWindowsProfile(db, result, version, expectedFocus = 0) {
  assert.equal(result.formatVersion, 2, 'Formato de backup incorreto')
  assert.equal(result.appVersion, version, 'O executável não corresponde à versão instalada')
  const schema = profileSchema(version)
  assert.equal(result.schemaVersion, schema, 'Esquema da exportação incorreto')
  assert.equal(db.pragma('user_version', { simple: true }), result.schemaVersion, 'Esquema do banco incorreto')
  assert.equal(db.pragma('integrity_check', { simple: true }), 'ok', 'Falha de integridade no perfil')
  assert.equal(db.pragma('foreign_key_check').length, 0, 'Vínculo inválido no perfil')
  for (const name of profileTables) {
    const rows = db.prepare(`SELECT * FROM ${name}`).all()
    assert.equal(rows.length, expectedRows[name], 'Contagem incorreta no perfil de ensaio, ' + name)
    assert.ok(isDeepStrictEqual(rows, result.tables?.[name]), 'Banco e exportação divergem em ' + name)
  }
  if (schema === 26) {
    const sessions = db.prepare('SELECT * FROM focus_sessions').all()
    assert.equal(sessions.length, expectedFocus, 'Contagem incorreta de sessões de foco')
    assert.ok(isDeepStrictEqual(sessions, result.tables?.focus_sessions), 'Banco e exportação divergem em focus_sessions')
    const index = db.pragma('index_list(focus_sessions)').find(row => row.name === 'focus_one_open')
    assert.ok(index?.unique === 1 && index.partial === 1, 'Índice de sessão aberta ausente')
  } else {
    assert.equal(db.pragma('table_info(focus_sessions)').length, 0, 'Tabela de foco no esquema anterior')
    assert.ok(!Object.hasOwn(result.tables, 'focus_sessions'), 'Sessões de foco no backup anterior')
  }
  return result.tables
}
