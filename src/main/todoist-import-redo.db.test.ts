import path from 'node:path'
import { expect, it } from 'vitest'
import { redo, undo } from './history'
import { useTestDatabase } from './testing/database'
import { getSqlite } from './db/database'
import { importTodoistFile } from './todoist-import-core'

useTestDatabase()

it('importação do Todoist: Refazer traz tudo de volta, com a seção no projeto (E35a)', () => {
  importTodoistFile(path.join(process.cwd(), 'fixtures', 'todoist-sync-sample.json'))
  expect(undo()).toMatchObject({ performed: true, action: 'todoist.import' })
  expect(redo()).toMatchObject({ performed: true, action: 'todoist.import' })
  const visible = getSqlite()
    .prepare(
      // The Inbox's tasks have no project since E35b.
      `SELECT t.content AS task, s.name AS section FROM tasks t
       LEFT JOIN projects p ON p.id = t.project_id
       LEFT JOIN sections s ON s.id = t.section_id
       WHERE t.deleted_at IS NULL AND (t.project_id IS NULL OR p.deleted_at IS NULL) ORDER BY t.content`
    )
    .all()
  expect(visible).toContainEqual({ task: 'Limpar a cozinha', section: 'Cozinha' })
  expect(visible).toHaveLength(7)
})
