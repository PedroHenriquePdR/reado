import assert from 'node:assert/strict'
import test from 'node:test'
import Database from 'better-sqlite3'
import { verifyWindowsProfile } from './check-windows-profile.mjs'

/** No installer, network, temporary folder or real user profile. */
function fixture(check) {
  const db = new Database(':memory:')
  try {
    db.pragma('user_version = 25')
    const tables = {}
    for (const [name, total] of Object.entries({ projects: 1, sections: 2, tasks: 7, labels: 2, comments: 1 })) {
      db.exec(`CREATE TABLE ${name} (id INTEGER PRIMARY KEY, name TEXT NOT NULL CHECK (length(name) > 0))`)
      const add = db.prepare(`INSERT INTO ${name} VALUES (?, ?)`)
      for (let id = 1; id <= total; id++) add.run(id, 'Exemplo ' + id)
      tables[name] = db.prepare(`SELECT * FROM ${name}`).all()
    }
    db.exec('CREATE TABLE task_labels (task_id INTEGER REFERENCES tasks(id), label_id INTEGER REFERENCES labels(id))')
    db.exec('INSERT INTO task_labels VALUES (1, 1), (2, 2)')
    tables.task_labels = db.prepare('SELECT * FROM task_labels').all()
    check(db, { appVersion: '0.47.0', formatVersion: 2, schemaVersion: 25, tables })
  } finally {
    db.close()
  }
}

test('o banco e as seis tabelas exportadas conferem no perfil de ensaio', () => {
  fixture((db, data) => {
    verifyWindowsProfile(db, data, '0.47.0')
  })
})

test('a CLI de outra versão ou outro formato invalida a prova', () => {
  fixture((db, data) => {
    assert.throws(() => verifyWindowsProfile(db, { ...data, appVersion: '0.46.0' }, '0.47.0'))
    assert.throws(() => verifyWindowsProfile(db, { ...data, formatVersion: 1 }, '0.47.0'))
  })
})

test('uma exportação antiga não prova a atualização do perfil', () => {
  for (const table of ['projects', 'sections', 'tasks', 'labels', 'comments']) {
    fixture((db, data) => {
      db.exec(`UPDATE ${table} SET name = 'outro conteúdo' WHERE id = 1`)
      assert.throws(() => verifyWindowsProfile(db, data, '0.47.0'), new RegExp(table))
    })
  }
})

test('a etiqueta certa ligada à tarefa errada invalida a exportação', () => {
  fixture((db, data) => {
    data.tables.task_labels[0].task_id = 2
    assert.throws(() => verifyWindowsProfile(db, data, '0.47.0'), /task_labels/)
  })
})

test('chave estrangeira inválida reprova o perfil mesmo com exportação idêntica', () => {
  fixture((db, data) => {
    db.pragma('foreign_keys = OFF')
    db.exec('UPDATE task_labels SET task_id = 8 WHERE task_id = 1')
    data.tables.task_labels[0].task_id = 8
    assert.throws(() => verifyWindowsProfile(db, data, '0.47.0'), /[Vv]ínculo/)
  })
})

test('o esquema do banco precisa coincidir com o declarado pelas duas versões', () => {
  fixture((db, data) => {
    db.pragma('user_version = 24')
    assert.throws(() => verifyWindowsProfile(db, data, '0.47.0'), /[Ee]squema/)
    data.schemaVersion = 24
    assert.throws(() => verifyWindowsProfile(db, data, '0.47.0'), /[Ee]squema/)
  })
})

test('o perfil incompleto reprova mesmo quando o banco e a exportação coincidem', () => {
  fixture((db, data) => {
    db.exec('DELETE FROM tasks WHERE id = 7')
    data.tables.tasks.pop()
    assert.throws(() => verifyWindowsProfile(db, data, '0.47.0'), /[Cc]ontagem.*tasks/)
  })
})

test('a verificação de integridade detecta uma restrição violada no perfil', () => {
  fixture((db, data) => {
    db.pragma('ignore_check_constraints = ON')
    db.exec("UPDATE projects SET name = ''")
    db.pragma('ignore_check_constraints = OFF')
    data.tables.projects[0].name = ''
    assert.throws(() => verifyWindowsProfile(db, data, '0.47.0'), /[Ii]ntegridade/)
  })
})
