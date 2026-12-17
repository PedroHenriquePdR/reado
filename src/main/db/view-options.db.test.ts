import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { getHistoryStatus, redo, undo } from '../history'
import { DEFAULT_VIEW_OPTIONS as plain, type ViewOptions } from '@shared/view-options'
import { localIso } from '@shared/testing/clock'
import { useTestDatabase } from '../testing/database'
import { LATEST_SCHEMA_VERSION, applyMigrations, getSqlite } from './database'
import { createProject, getProject, updateProject } from './projects'
import { getSettings, updateSettings } from './settings'
import { createTask, getTask, getTaskSnapshot, reorderTasks, toggleTask, updateTask } from './tasks'

useTestDatabase()

function journalSize(): number {
  return (getSqlite().prepare('SELECT COUNT(*) AS n FROM change_log').get() as { n: number }).n
}

describe('migração v12: ordem do dia (E17b)', () => {
  it('acrescenta tasks.day_order vazio às tarefas que já existem', () => {
    const connection = new Database(':memory:')
    applyMigrations(connection, ':memory:', 11)
    connection
      .prepare(
        `INSERT INTO tasks (id, content, description, priority, child_order, is_completed, created_at, updated_at)
         VALUES ('t1', 'Antiga', '', 4, 1, 0, '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z')`
      )
      .run()

    applyMigrations(connection, ':memory:')
    expect(connection.pragma('user_version', { simple: true })).toBe(LATEST_SCHEMA_VERSION)
    expect(LATEST_SCHEMA_VERSION).toBeGreaterThanOrEqual(12)
    expect(connection.prepare('SELECT day_order FROM tasks WHERE id = ?').get('t1')).toEqual({
      day_order: null
    })
    connection.close()
  })
})

describe('ordem do dia no Hoje e no Em breve (E17b)', () => {
  it('reordenar o dia não mexe na ordem do projeto; um desfazer volta', () => {
    const a = createTask({ content: 'A', dueDate: '2026-12-05' })
    const b = createTask({ content: 'B', dueDate: '2026-12-05' })
    const orders = (): Array<[number, number | null]> =>
      [a, b].map((task) => [getTask(task.id)!.childOrder, getTask(task.id)!.dayOrder])
    const before = orders()

    reorderTasks({ items: [{ id: b.id, dayOrder: 1 }, { id: a.id, dayOrder: 2 }] })
    expect(orders()).toEqual([
      [before[0][0], 2],
      [before[1][0], 1]
    ])

    undo()
    expect(orders()).toEqual(before)
    redo()
    expect(getTask(b.id)?.dayOrder).toBe(1)
  })

  it('outra data zera a ordem do dia; mudar só a hora no mesmo dia mantém', () => {
    const task = createTask({ content: 'Reunião', dueDate: '2026-12-05' })
    reorderTasks({ items: [{ id: task.id, dayOrder: 3 }] })

    // 15h no fuso local: o mesmo dia em qualquer um dos 5 fusos dos testes.
    updateTask({ id: task.id, dueDatetime: localIso(2026, 12, 5, 15, 0) })
    expect(getTask(task.id)).toMatchObject({ dueDate: '2026-12-05', dayOrder: 3 })

    updateTask({ id: task.id, dueDate: '2026-12-06' })
    expect(getTask(task.id)?.dayOrder).toBeNull()

    undo()
    expect(getTask(task.id)?.dayOrder).toBe(3)
  })

  it('a próxima ocorrência de uma recorrente começa sem ordem no dia', () => {
    const task = createTask({
      content: 'Regar',
      dueDate: '2026-12-05',
      recurrence: 'FREQ=DAILY'
    })
    reorderTasks({ items: [{ id: task.id, dayOrder: 1 }] })
    toggleTask({ id: task.id, completed: true })
    expect(getTask(task.id)).toMatchObject({ isCompleted: false, dayOrder: null })
  })
})

describe('lista ou quadro não entra no desfazer (E17d)', () => {
  it('trocar a visualização não grava histórico nem apaga o refazer', () => {
    const project = createProject({ name: 'Obra' })
    updateProject({ id: project.id, name: 'Obra 2' })
    undo()
    expect(getHistoryStatus().canRedo).toBe(true)
    const size = journalSize()

    updateProject({ id: project.id, viewStyle: 'board' })
    expect(getProject(project.id)?.viewStyle).toBe('board')
    expect(journalSize()).toBe(size)
    expect(getHistoryStatus().canRedo).toBe(true)
  })

  it('desfazer outra edição do projeto mantém a visualização escolhida depois', () => {
    const project = createProject({ name: 'Obra' })
    updateProject({ id: project.id, name: 'Obra 2' })
    updateProject({ id: project.id, viewStyle: 'board' })

    undo()
    expect(getProject(project.id)).toMatchObject({ name: 'Obra', viewStyle: 'board' })
  })
})

describe('preferência viewOptions (E17a)', () => {
  it('guarda as opções por visão e descarta o que não é válido', () => {
    expect(getSettings().viewOptions).toEqual({})
    // Written by v0.6 (three fields): the rest comes from the defaults (E44).
    updateSettings({
      viewOptions: { today: { sortBy: 'priority', sortDirection: 'asc', groupBy: 'project' } as never }
    })
    expect(getSettings().viewOptions).toEqual({
      today: { sortBy: 'priority', sortDirection: 'asc', groupBy: 'project', showCompleted: false, filterBy: {} }
    })

    getSqlite()
      .prepare("UPDATE settings SET value = ? WHERE key = 'viewOptions'")
      .run(JSON.stringify({ today: { sortBy: 'cor' }, 'nada disso': {} }))
    expect(getSettings().viewOptions).toEqual({})
  })
})

it('E133: ao trocar de projeto, a ordem do dia e as filhas inativas continuam no histórico', () => {
  const project = createProject({ name: 'Outro projeto' })
  const root = createTask({ content: 'Grupo' })
  const first = createTask({ content: 'Arquivada', parentId: root.id })
  const second = createTask({ content: 'Excluída', parentId: root.id })
  const ids = [root.id, first.id, second.id]
  const db = getSqlite()
  db.prepare("UPDATE tasks SET archived_at = '2026-01-01' WHERE id = ?").run(first.id)
  db.prepare("UPDATE tasks SET deleted_at = '2026-01-02' WHERE id = ?").run(second.id)
  db.prepare('UPDATE tasks SET day_order = 7 WHERE id = ?').run(root.id)
  const read = () => ids.map(id => getTaskSnapshot(id)!)
  const before = read()
  const result = reorderTasks({ items: [{ id: root.id, childOrder: 3, projectId: project.id }] })
  expect(result.tasks.map(row => row.id)).toEqual([root.id])
  expect(result.removedIds.sort()).toEqual([first.id, second.id].sort())
  const check = () => {
    const rows = read()
    expect(rows.every(task => task.projectId === project.id)).toBe(true)
    expect(rows[0]).toMatchObject({ dayOrder: 7, childOrder: 3 })
    expect(rows[1]).toMatchObject({ parentId: root.id, archivedAt: '2026-01-01', childOrder: first.childOrder })
    expect(rows[2]).toMatchObject({ parentId: root.id, deletedAt: '2026-01-02', childOrder: second.childOrder })
  }
  check()
  expect(undo().performed).toBe(true)
  // Undo records the restoration time as updatedAt (E32.14).
  expect(read()).toEqual(before.map(task => ({ ...task, updatedAt: expect.any(String) })))
  expect(redo().performed).toBe(true)
  check()
})

describe('alteração de uma única visão por vez (E148)', () => {
  const conflict = expect.objectContaining({ code: 'view.changed' })
  const write = (value: ViewOptions) => updateSettings({ viewOptions: { inbox: value } }, { key: 'inbox', before: plain })

  it('preserva as demais visões e os outros campos da mesma tela', () => {
    updateSettings({ viewOptions: {
      today: { ...plain, sortBy: 'priority' },
      inbox: { ...plain, groupBy: 'deadline', filterBy: { priorities: [3] } }
    } })
    const { viewOptions } = write({ ...plain, filterBy: { labelIds: ['a'] } })
    expect(viewOptions.today.sortBy).toBe('priority')
    expect(viewOptions.inbox).toMatchObject({ groupBy: 'deadline', filterBy: { priorities: [3], labelIds: ['a'] } })
  })

  it('recusa concorrência no mesmo campo, incluindo a troca da ordenação', () => {
    write({ ...plain, filterBy: { priorities: [1] } })
    expect(() => write({ ...plain, filterBy: { priorities: [2] } })).toThrow(conflict)
    expect(getSettings().viewOptions.inbox.filterBy.priorities).toEqual([1])
    write({ ...plain, sortBy: 'name' })
    expect(() => write({ ...plain, sortDirection: 'desc' })).toThrow(conflict)
  })

  it('a redefinição não apaga os campos novos de outra janela', () => {
    write({ ...plain, filterBy: { priorities: [1] } })
    expect(() => updateSettings({ viewOptions: { inbox: plain } },
      { key: 'inbox', before: plain, replace: true })).toThrow(conflict)
    expect(getSettings().viewOptions.inbox.filterBy.priorities).toEqual([1])
  })

  it('a troca de modo com redefinição é indivisível e não mexe em Desfazer', () => {
    const project = createProject({ name: 'Agenda' })
    const key = 'project:' + project.id
    const before = { ...plain, showCompleted: true }
    updateSettings({ viewOptions: { [key]: before } })
    const history = getHistoryStatus()
    const change = { key, before, replace: true, project: { from: 'list', to: 'table' } } as const
    const save = () => updateSettings({ viewOptions: { [key]: plain } }, change)
    const db = getSqlite()
    db.exec(`CREATE TEMP TRIGGER deny_settings BEFORE UPDATE ON settings WHEN NEW.key = 'viewOptions'
             BEGIN SELECT RAISE(ABORT, 'recusado'); END`)
    expect(save).toThrow('recusado')
    expect(getProject(project.id)?.viewStyle).toBe('list')
    expect(getSettings().viewOptions[key]).toEqual(before)
    db.exec('DROP TRIGGER deny_settings')
    expect(save().viewOptions[key]).toBeUndefined()
    expect(getProject(project.id)?.viewStyle).toBe('table')
    expect(getHistoryStatus()).toEqual(history)
  })

  it('um modo antigo não pode ser restaurado sobre o mais novo', () => {
    const project = createProject({ name: 'Agenda' })
    const key = 'project:' + project.id
    updateProject({ id: project.id, viewStyle: 'calendar' })
    expect(() => updateSettings({ viewOptions: { [key]: plain } },
      { key, before: plain, project: { from: 'list', to: 'board' } })).toThrow(conflict)
    expect(getProject(project.id)?.viewStyle).toBe('calendar')
  })

  it('não reintroduz uma visão que já não existe', () => {
    expect(() => updateSettings({ viewOptions: { 'label:antiga': { ...plain, sortBy: 'name' } } },
      { key: 'label:antiga', before: plain })).toThrow(conflict)
    expect(getSettings().viewOptions).toEqual({})
  })
})

it('E148: uma escolha válida recupera o modo desconhecido de um projeto antigo', () => {
  const project = createProject({ name: 'Livro' })
  const key = 'project:' + project.id
  getSqlite().prepare('UPDATE projects SET view_style = ? WHERE id = ?').run('antigo', project.id)
  expect(getProject(project.id)?.viewStyle).toBe('list')
  updateSettings({ viewOptions: { [key]: plain } }, { key, before: plain, project: { from: 'list', to: 'calendar' } })
  expect(getProject(project.id)?.viewStyle).toBe('calendar')
})

it('E148: a substituição limpa o modo legado sem ignorar a coluna atual', () => {
  const project = createProject({ name: 'Revisão', viewStyle: 'board' })
  const key = 'project:' + project.id
  const before = { ...plain, layout: 'table' } as const
  updateSettings({ viewOptions: { [key]: before } })
  expect(getProject(project.id)?.viewStyle).toBe('board')
  expect(getSettings().viewOptions[key].layout).toBe('table')
  updateSettings({ viewOptions: { [key]: plain } }, { key, before, project: { from: 'board', to: 'table' } })
  expect(getProject(project.id)?.viewStyle).toBe('table')
  expect(getSettings().viewOptions[key]).toBeUndefined()
})

it('E148: no limite, libera só vagas de telas excluídas e não perde outra configuração', () => {
  const db = getSqlite()
  const insert = db.prepare("INSERT INTO labels (id, name, created_at, updated_at) VALUES (?, ?, 'x', 'x')")
  const many: Record<string, ViewOptions> = {}
  for (let i = 0; i < 1_000; i++) {
    insert.run('l' + i, 'Etiqueta ' + i)
    many['label:l' + i] = { ...plain, sortBy: 'name' }
  }
  updateSettings({ viewOptions: many })
  const save = () => updateSettings({ viewOptions: { inbox: { ...plain, showCompleted: true } } },
    { key: 'inbox', before: plain })
  expect(save).toThrow(expect.objectContaining({ code: 'view.limit' }))
  expect(getSettings().viewOptions).toEqual(many)
  db.prepare("UPDATE labels SET deleted_at = 'x' WHERE id = 'l700'").run()
  const result = save().viewOptions
  expect(Object.keys(result)).toHaveLength(1_000)
  expect(result['label:l700']).toBeUndefined()
  expect(result['label:l999']).toEqual(many['label:l999'])
  expect(result.inbox.showCompleted).toBe(true)
})
