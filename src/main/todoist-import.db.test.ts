import Database from 'better-sqlite3'
import { applyMigrations } from './db/database'
import { listSections } from './db/sections'
import { deleteTask } from './db/tasks'
import { listFilters } from './db/filters'
import { listComments } from './db/comments'
import { listCompletions } from './db/completions'
import { listReminders } from './db/reminders'
import { listArchive } from './db/archive'
import { listLabels } from './db/labels'
import { listProjects } from './db/projects'
import { listTasks } from './db/tasks'
import { parseTodoistJson } from '@shared/todoist-import'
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
    // E35b: the Inbox's tasks go to ReaDo's Inbox (no project), and the
    // archived section comes archived with its task.
    expect(summary).toMatchObject({ projects: 1, sections: 2, tasks: 7, labels: 2 })
    expect(summary.skipped).toEqual({ completed: 1, deleted: 2, archived: 3 })
    expect(count('tasks')).toBe(7)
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

/** Plan E35b, part 1: what the Sync API export brings now lands in the database. */
describe('importação completa no banco: projetos, seções e etiquetas (E35b)', () => {
  const data = parseTodoistJson(
    JSON.stringify({
      projects: [
        { id: 'inbox', name: 'Inbox', inbox_project: true },
        { id: 'a', name: 'Casa', color: 'blue', is_favorite: true, view_style: 'board' },
        { id: 'b', name: 'Cozinha', parent_id: 'a' },
        { id: 'c', name: 'Armários', parent_id: 'b' },
        { id: 'd', name: 'Gavetas', parent_id: 'c' },
        { id: 'e', name: 'Talheres', parent_id: 'd' }
      ],
      sections: [{ id: 's1', project_id: 'a', name: 'Feito', is_archived: true }],
      labels: [{ id: 'l1', name: 'urgente', color: 'red', is_favorite: true }],
      items: [
        { id: 't1', content: 'Na entrada', project_id: 'inbox' },
        { id: 't2', content: 'Na gaveta', project_id: 'e', labels: ['urgente'] },
        { id: 't3', content: 'Já feito', project_id: 'a', section_id: 's1' }
      ]
    })
  )

  it('Caixa de entrada, árvore de projetos com teto, favorito, quadro e etiquetas', () => {
    const summary = applyTodoistImport(data)
    expect(listTasks().find((task) => task.content === 'Na entrada')?.projectId).toBeNull()
    const projects = listProjects()
    const byName = new Map(projects.map((project) => [project.name, project]))
    expect(byName.has('Inbox')).toBe(false)
    expect(byName.get('Casa')).toMatchObject({ isFavorite: true, viewStyle: 'board', color: 'blue' })
    expect(byName.get('Cozinha')?.parentId).toBe(byName.get('Casa')?.id)
    // Root + 3 levels: "Talheres" (4 levels down) goes under "Armários"' level.
    expect(byName.get('Gavetas')?.parentId).toBe(byName.get('Armários')?.id)
    expect(byName.get('Talheres')?.parentId).toBe(byName.get('Armários')?.id)
    expect(summary.warnings).toContainEqual({ code: 'projectTooDeep', project: 'Talheres' })
    const label = listLabels().find((item) => item.name === 'urgente')
    expect(label).toMatchObject({ color: 'red', isFavorite: true })
  })

  it('a seção arquivada entra arquivada, com as tarefas dela', () => {
    applyTodoistImport(data)
    const archived = listArchive().sections
    expect(archived.map((section) => section.name)).toEqual(['Feito'])
    expect(archived[0].taskCount).toBe(1)
    expect(listTasks().some((task) => task.content === 'Já feito')).toBe(false)
  })
})

/** Plan E35b, part 2: completed tasks, notes and reminders land in the database. */
describe('importação completa no banco: concluídas, comentários e lembretes (E35b)', () => {
  const data = parseTodoistJson(
    JSON.stringify({
      projects: [{ id: 'a', name: 'Casa' }],
      items: [
        { id: 't1', content: 'Ativa', project_id: 'a', due: { date: '2026-12-10T15:00:00' } },
        { id: 't2', content: 'Sem hora', project_id: 'a' },
        { id: 't3', content: 'Feita', project_id: 'a', checked: true, completed_at: '2026-11-30T12:00:00Z', priority: 4 }
      ],
      notes: [{ id: 'n1', item_id: 't1', content: 'Primeira nota' }],
      reminders: [
        { id: 'r1', item_id: 't1', type: 'relative', minute_offset: 30 },
        { id: 'r2', item_id: 't2', type: 'relative', minute_offset: 10 }
      ]
    })
  )

  it('comentário, lembrete e conclusão no histórico; um Desfazer tira tudo', () => {
    const summary = applyTodoistImport(data)
    const ativa = listTasks().find((task) => task.content === 'Ativa')!
    expect(listComments(ativa.id).map((comment) => comment.content)).toEqual(['Primeira nota'])
    expect(listReminders(ativa.id)).toHaveLength(1)
    // A relative reminder needs a time: skipped with a warning, the import goes on.
    const semHora = listTasks().find((task) => task.content === 'Sem hora')!
    expect(listReminders(semHora.id)).toHaveLength(0)
    expect(summary.warnings).toContainEqual({ code: 'reminderNeedsTime', count: 1 })
    const done = listCompletions({})
    expect(done.map((record) => [record.content, record.completedAt, record.priority])).toEqual([
      ['Feita', '2026-11-30T12:00:00.000Z', 1]
    ])
    expect(summary.completions).toBe(1)

    undo()
    expect(listCompletions({})).toHaveLength(0)
    expect(listTasks().some((task) => task.content === 'Ativa')).toBe(false)
  })
})

describe('importação completa no banco: filtros (E35b)', () => {
  it('os filtros entram na ordem, com o favorito', () => {
    applyTodoistImport(
      parseTodoistJson(
        JSON.stringify({
          items: [{ id: 't', content: 'T' }],
          filters: [
            { id: 'f1', name: 'Hoje p1', query: 'today & p1', color: 'red', item_order: 1, is_favorite: true },
            { id: 'f2', name: 'Semana', query: '7 days', item_order: 2 }
          ]
        })
      )
    )
    expect(listFilters().map((filter) => [filter.name, filter.query, filter.isFavorite])).toEqual([
      ['Hoje p1', 'today & p1', true],
      ['Semana', '7 days', false]
    ])
  })
})

/** Plan E35b: importing the same export again does not duplicate (external_refs, v19). */
describe('reimportar sem duplicar (E35b)', () => {
  const file = JSON.stringify({
    projects: [{ id: 'a', name: 'Casa' }],
    sections: [{ id: 's', project_id: 'a', name: 'Cozinha' }],
    filters: [{ id: 'f', name: 'Hoje', query: 'today' }],
    items: [
      { id: 't1', content: 'Lavar', project_id: 'a', section_id: 's' },
      { id: 't2', content: 'Secar', project_id: 'a', parent_id: 't1' },
      { id: 't3', content: 'Feita', project_id: 'a', checked: true, completed_at: '2026-11-30T12:00:00Z' }
    ],
    notes: [{ id: 'n', item_id: 't1', content: 'Nota' }]
  })

  it('a segunda vez não cria nada de novo e conta o que já estava', () => {
    applyTodoistImport(parseTodoistJson(file))
    const second = applyTodoistImport(parseTodoistJson(file))
    expect(listProjects().filter((project) => project.name === 'Casa')).toHaveLength(1)
    expect(listSections().filter((section) => section.name === 'Cozinha')).toHaveLength(1)
    expect(listTasks().filter((task) => task.content === 'Lavar')).toHaveLength(1)
    expect(listFilters().filter((filter) => filter.name === 'Hoje')).toHaveLength(1)
    expect(listCompletions({})).toHaveLength(1)
    const lavar = listTasks().find((task) => task.content === 'Lavar')!
    expect(listComments(lavar.id)).toHaveLength(1)
    expect(second).toMatchObject({ projects: 0, sections: 0, tasks: 0, alreadyImported: 6 })
  })

  it('o que foi apagado aqui volta; depois do Desfazer, reimportar cria tudo de novo', () => {
    applyTodoistImport(parseTodoistJson(file))
    const secar = listTasks().find((task) => task.content === 'Secar')!
    deleteTask(secar.id)
    const again = applyTodoistImport(parseTodoistJson(file))
    expect(again.tasks).toBe(1)
    // The subtask comes back under its existing parent.
    const lavar = listTasks().find((task) => task.content === 'Lavar')!
    expect(listTasks().find((task) => task.content === 'Secar')?.parentId).toBe(lavar.id)

    // Undo the reimport, the deletion and the first import.
    undo()
    undo()
    undo()
    expect(listTasks().some((task) => task.content === 'Lavar')).toBe(false)
    expect(applyTodoistImport(parseTodoistJson(file)).tasks).toBe(2)
  })

  it('a migração v19 cria a tabela vazia', () => {
    const legacy = new Database(':memory:')
    applyMigrations(legacy, ':memory:', 18)
    applyMigrations(legacy, ':memory:')
    expect(legacy.prepare('SELECT COUNT(*) AS count FROM external_refs').get()).toEqual({ count: 0 })
    legacy.close()
  })
})

describe('ordem do dia e fuso do original (E35b)', () => {
  it('day_order vira a ordem no Hoje (-1 é nenhuma) e o fuso fica como informação', () => {
    applyTodoistImport(
      parseTodoistJson(
        JSON.stringify({
          items: [
            { id: 'a', content: 'Primeira', day_order: 2, due: { date: '2026-12-10T15:00:00Z', timezone: 'Europe/Lisbon' } },
            { id: 'b', content: 'Sem ordem', day_order: -1, due: { date: '2026-12-10' } }
          ]
        })
      )
    )
    const byContent = new Map(listTasks().map((task) => [task.content, task]))
    expect(byContent.get('Primeira')).toMatchObject({ dayOrder: 2, dueTimezone: 'Europe/Lisbon' })
    expect(byContent.get('Sem ordem')?.dayOrder).toBeNull()
  })
})

describe('backup .zip do Todoist (E57)', () => {
  it('importa todos os CSVs de uma vez: Entrada sem projeto, nomes sem o [id], um passo de desfazer', () => {
    const summary = importTodoistFile(path.resolve('fixtures/todoist-backup-sample.zip'))
    expect(summary.projects).toBe(2)
    expect(summary.sections).toBe(2)
    expect(summary.tasks).toBe(6)
    const names = listProjects().map((project) => project.name)
    expect(names).toEqual(expect.arrayContaining(['Trabalho', 'Casa e jardim']))
    expect(names.some((name) => name.includes('['))).toBe(false)
    expect(names).not.toContain('Inbox')
    const tasks = listTasks()
    expect(tasks.filter((item) => item.projectId === null).map((item) => item.content).sort()).toEqual([
      'Comprar pão',
      'Ligar para a oficina'
    ])
    const child = tasks.find((item) => item.content === 'Separar notas')
    expect(tasks.find((item) => item.id === child?.parentId)?.content).toBe('Revisar orçamento')
    expect(undoSteps()).toEqual(['todoist.import'])
    undo()
    expect(count('tasks')).toBe(0)
    expect(count('projects')).toBe(0)
  })

})

it('E143: a data exata além da regra interpretada não interrompe a importação', () => {
  const text = 'every monday until dec 31'
  const recurring = { is_recurring: true, string: text }
  const file = JSON.stringify({
    items: [
      { id: 'a', content: 'Independente' },
      { id: 'b', content: 'Planejar', due: { ...recurring, date: '2027-01-04' } },
      { id: 'c', content: 'Reunião', due: { ...recurring, datetime: '2027-01-04T09:15:00' } },
      { id: 'd', content: 'Revisão', due: { ...recurring, date: '2026-12-28' } }
    ]
  })
  const data = parseTodoistJson(file, new Date(2026, 11, 4, 9))
  expect(applyTodoistImport(data).tasks).toBe(4)
  expect(data.warnings).toEqual([
    { code: 'recurrenceNotRecognized', task: 'Planejar', text },
    { code: 'recurrenceNotRecognized', task: 'Reunião', text }
  ])
  const rows = listTasks()
  expect(rows.find(t => t.content === 'Planejar')).toMatchObject({
    dueDate: '2027-01-04', dueDatetime: null, recurrence: null, dueString: null
  })
  expect(rows.find(t => t.content === 'Reunião')).toMatchObject({
    dueDate: '2027-01-04', dueLocalTime: '09:15:00.000', recurrence: null, dueString: null
  })
  expect(rows.find(t => t.content === 'Revisão')).toMatchObject({
    dueDate: '2026-12-28', recurrence: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20261231T235959Z', dueString: text
  })
  expect(undoSteps()).toHaveLength(1)
  undo()
  expect(listTasks()).toHaveLength(0)
})
