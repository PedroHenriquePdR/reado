import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { TodoistImportData, TodoistImportTask } from '@shared/todoist-import'
import { undo } from './history'
import { useTestDatabase } from './testing/database'
import { getSqlite } from './db/database'
import { applyTodoistImport, importTodoistFile, taskDepths } from './todoist-import-core'

useTestDatabase()

const count = (table: string): number =>
  (getSqlite().prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE deleted_at IS NULL`).get() as { n: number }).n

const undoSteps = (): string[] =>
  (getSqlite().prepare('SELECT action FROM change_log WHERE undoable = 1 AND undone_at IS NULL').all() as Array<{
    action: string
  }>).map((row) => row.action)

function task(key: string, parentKey: string | null, extra: Partial<TodoistImportTask> = {}): TodoistImportTask {
  return {
    key,
    content: key,
    description: '',
    projectKey: 'p',
    sectionKey: null,
    parentKey,
    priority: 4,
    dueDate: null,
    dueDatetime: null,
    deadline: null,
    durationAmount: null,
    durationUnit: null,
    recurrence: null,
    dueString: null,
    labels: [],
    order: 1,
    ...extra
  }
}

function data(tasks: TodoistImportTask[], extra: Partial<TodoistImportData> = {}): TodoistImportData {
  return {
    source: 'json',
    projects: [{ key: 'p', name: 'Importado', color: 'charcoal', order: 1 }],
    sections: [],
    tasks,
    skipped: { completed: 0, deleted: 0, archived: 0 },
    warnings: [],
    ...extra
  }
}

describe('importação do Todoist no banco (E35a)', () => {
  it('o exemplo da Sync API entra inteiro e sai num só Desfazer', () => {
    const summary = importTodoistFile(path.join(process.cwd(), 'fixtures', 'todoist-sync-sample.json'))
    expect(summary).toMatchObject({ projects: 2, sections: 1, tasks: 6, labels: 2 })
    expect(summary.skipped).toEqual({ completed: 1, deleted: 2, archived: 5 })
    expect(count('tasks')).toBe(6)
    expect(undoSteps()).toEqual(['todoist.import'])

    const child = getSqlite()
      .prepare(
        `SELECT c.section_id AS section, p.content AS parent FROM tasks c JOIN tasks p ON p.id = c.parent_id
         WHERE c.content = 'Secar a louça'`
      )
      .get() as { section: string; parent: string }
    expect(child.parent).toBe('Limpar a cozinha')
    expect(child.section).not.toBeNull()
    expect(
      getSqlite().prepare("SELECT recurrence, due_string AS dueString FROM tasks WHERE content = 'Regar as plantas'").get()
    ).toEqual({ recurrence: 'FREQ=DAILY', dueString: 'every day' })

    undo()
    expect(count('tasks')).toBe(0)
    expect(count('projects')).toBe(0)
    // Sections are not undoable yet (E24a): the one created stays with its
    // deleted project, out of sight, and comes back with Redo.
    expect(
      (
        getSqlite()
          .prepare(
            `SELECT COUNT(*) AS n FROM sections s JOIN projects p ON p.id = s.project_id
             WHERE s.deleted_at IS NULL AND p.deleted_at IS NULL`
          )
          .get() as { n: number }
      ).n
    ).toBe(0)
  })

  it('uma falha no meio não deixa nada para trás', () => {
    const broken = data([task('a', null)], {
      sections: [{ key: 's', projectKey: 'p', name: '   ', order: 1 }]
    })
    expect(() => applyTodoistImport(broken)).toThrow()
    expect(count('projects')).toBe(0)
    expect(count('tasks')).toBe(0)
    expect(undoSteps()).toEqual([])
  })

  it('subtarefa além de 5 níveis fica no 5º, com aviso, em vez de falhar', () => {
    const chain = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7'].map((key, index, keys) =>
      task(key, index === 0 ? null : keys[index - 1], { order: index + 1 })
    )
    const summary = applyTodoistImport(data(chain))
    expect(summary.tasks).toBe(7)
    expect(summary.warnings).toEqual([
      { code: 'tooDeep', task: 'n6' },
      { code: 'tooDeep', task: 'n7' }
    ])
    const parentOf = (content: string): string | null =>
      (
        getSqlite()
          .prepare('SELECT p.content AS parent FROM tasks c LEFT JOIN tasks p ON p.id = c.parent_id WHERE c.content = ?')
          .get(content) as { parent: string | null }
      ).parent
    expect([parentOf('n5'), parentOf('n6'), parentOf('n7')]).toEqual(['n4', 'n4', 'n4'])
  })
})

describe('profundidade das tarefas importadas', () => {
  it('ciclo e pai ausente recomeçam no topo; cadeia longa não estoura a pilha', () => {
    const depths = taskDepths([task('a', 'b'), task('b', 'a'), task('c', 'fora')])
    expect(depths.get('c')).toBe(0)
    expect([depths.get('a'), depths.get('b')].sort()).toEqual([0, 1])

    const long = Array.from({ length: 200_000 }, (_, index) => task(`t${index}`, index === 0 ? null : `t${index - 1}`))
    expect(taskDepths(long).get('t199999')).toBe(199_999)
  })
})
