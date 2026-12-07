import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { applyMigrations, getSqlite } from './db/database'
import { HISTORY_KEEP_UNDO, pruneHistory } from './db/helpers'
import { createProject, listProjects } from './db/projects'
import { createComment } from './db/comments'
import { createSection, listSections } from './db/sections'
import { createProjectFromTemplate, createTemplateFromProject } from './db/templates'
import { bulkTasks, createTask, getTask, listTasks, updateTask } from './db/tasks'
import { getHistoryStatus, redo, undo } from './history'
import { useTestDatabase } from './testing/database'

useTestDatabase()

interface LogRow {
  seq: number
  undoable: number
  action: string
  entity_type: string
  undone_at: string | null
}

function journal(): LogRow[] {
  return getSqlite()
    .prepare('SELECT seq, undoable, action, entity_type, undone_at FROM change_log ORDER BY seq')
    .all() as LogRow[]
}

function undoSteps(): LogRow[] {
  return journal().filter((row) => row.undoable === 1)
}

describe('migração v8 do change_log', () => {
  it('ordena, marca desfazíveis e traduz rótulos antigos sem perder o refazer', () => {
    const connection = new Database(':memory:')
    applyMigrations(connection, ':memory:', 7)
    const insert = connection.prepare(
      `INSERT INTO change_log (id, entity_type, entity_id, operation, payload, created_at, undone_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    const payload = (label: string, undoable = true): string =>
      JSON.stringify({ undoable, action: 'update', label, before: [], after: [] })
    insert.run('b', 'task', 't1', 'update', payload('Concluir tarefa'), '2026-12-02T00:00:00.000Z', null)
    insert.run('a', 'task', 't1', 'create', payload('Criar tarefa'), '2026-12-01T00:00:00.000Z', null)
    insert.run('c', 'section', 's1', 'create', JSON.stringify({ name: 'S' }), '2026-12-03T00:00:00.000Z', null)
    insert.run('d', 'label', 'l1', 'update', payload('Editar etiqueta'), '2026-12-04T00:00:00.000Z', '2026-12-05T00:00:00.000Z')
    insert.run('e', 'task', 't2', 'update', 'não é json', '2026-12-06T00:00:00.000Z', null)

    applyMigrations(connection, ':memory:')
    const rows = connection
      .prepare('SELECT id, seq, undoable, action, undone_at FROM change_log ORDER BY seq')
      .all()
    expect(rows).toEqual([
      { id: 'a', seq: 1, undoable: 1, action: 'task.create', undone_at: null },
      { id: 'b', seq: 2, undoable: 1, action: 'task.complete', undone_at: null },
      { id: 'c', seq: 3, undoable: 0, action: 'legacy', undone_at: null },
      { id: 'd', seq: 4, undoable: 1, action: 'label.update', undone_at: '2026-12-05T00:00:00.000Z' },
      { id: 'e', seq: 5, undoable: 0, action: 'legacy', undone_at: null }
    ])
    connection.close()
  })
})

describe('uma ação, um passo de desfazer (E9b/E24d)', () => {
  it('concluir em lote vira uma entrada e desfaz/refaz tudo de uma vez', () => {
    const ids = ['A', 'B', 'C'].map((content) => createTask({ content }).id)
    const before = undoSteps().length

    expect(bulkTasks({ action: 'complete', ids, completed: true }).count).toBe(3)
    const steps = undoSteps()
    expect(steps).toHaveLength(before + 1)
    expect(steps.at(-1)).toMatchObject({ entity_type: 'batch', action: 'task.complete' })

    const undone = undo()
    expect(undone).toMatchObject({ performed: true, action: 'task.complete' })
    expect(undone.description).toBe('Desfeito: Concluir tarefas')
    expect(ids.map((id) => getTask(id)?.isCompleted)).toEqual([false, false, false])

    expect(redo().performed).toBe(true)
    expect(ids.map((id) => getTask(id)?.isCompleted)).toEqual([true, true, true])
  })

  it('aplicar template vira uma entrada que o desfazer remove inteira', () => {
    const source = createProject({ name: 'Modelo' })
    createSection({ projectId: source.id, name: 'Etapa' })
    createTask({ content: 'Passo 1', projectId: source.id })
    createTask({ content: 'Passo 2', projectId: source.id })
    const template = createTemplateFromProject({ projectId: source.id, name: 'Modelo' })
    const before = undoSteps().length

    const created = createProjectFromTemplate({ templateId: template.id, name: 'Cópia' })
    expect(undoSteps()).toHaveLength(before + 1)
    expect(listTasks().filter((task) => task.projectId === created.id)).toHaveLength(2)

    expect(undo().performed).toBe(true)
    expect(listProjects().some((project) => project.id === created.id)).toBe(false)
    expect(listTasks().filter((task) => task.projectId === created.id)).toHaveLength(0)
  })

  it('aplica o modelo num projeto que já existe, num passo de desfazer, sem criar outro (E55)', () => {
    const source = createProject({ name: 'Origem do modelo' })
    const section = createSection({ projectId: source.id, name: 'Etapa' })
    createTask({ content: 'Na seção', projectId: source.id, sectionId: section.id })
    createTask({ content: 'Solta', projectId: source.id })
    const template = createTemplateFromProject({ projectId: source.id, name: 'Modelo' })
    const target = createProject({ name: 'Projeto vazio' })
    const projectsBefore = listProjects().length
    const before = undoSteps().length

    const result = createProjectFromTemplate({ templateId: template.id, name: target.name, projectId: target.id })
    expect(result.id).toBe(target.id)
    expect(listProjects()).toHaveLength(projectsBefore)
    expect(undoSteps()).toHaveLength(before + 1)
    expect(listTasks().filter((task) => task.projectId === target.id).map((task) => task.content).sort()).toEqual([
      'Na seção',
      'Solta'
    ])
    expect(listSections().filter((item) => item.projectId === target.id).map((item) => item.name)).toEqual(['Etapa'])

    expect(undo().performed).toBe(true)
    expect(listProjects().some((project) => project.id === target.id)).toBe(true)
    expect(listTasks().filter((task) => task.projectId === target.id)).toHaveLength(0)
    expect(listSections().filter((item) => item.projectId === target.id)).toHaveLength(0)
  })
})

describe('pilha de refazer', () => {
  it('ação não desfazível (comentário criado) não descarta o refazer; ação desfazível descarta', () => {
    const task = createTask({ content: 'Original' })
    updateTask({ id: task.id, content: 'Editada' })
    undo()
    expect(getHistoryStatus().canRedo).toBe(true)

    createProject({ name: 'P' })
    undo() // desfaz a criação do projeto; o refazer agora tem 2 passos
    // Sections are undoable since E24a: a new comment is still informative.
    createComment({ taskId: task.id, content: 'Nota' })
    expect(getHistoryStatus().canRedo).toBe(true)

    createTask({ content: 'Nova' })
    expect(getHistoryStatus().canRedo).toBe(false)
  })
})

describe('desfazer "Criar projeto" (E29.4)', () => {
  it('apaga só o que veio com o projeto; tarefa que chegou depois vai para a Caixa de entrada', () => {
    const project = createProject({ name: 'Viagem' })
    const section = createSection({ projectId: project.id, name: 'Malas' })
    const later = createTask({ content: 'Passaporte', projectId: project.id, sectionId: section.id })
    // A task that reached the project by a step that cannot be undone
    // (dropped or informative entry): before E29.4 it was deleted too.
    getSqlite().prepare('UPDATE change_log SET undoable = 0 WHERE entity_id = ?').run(later.id)

    // Since E24a the section is a step of its own: undo it, then the project.
    undo()
    expect(listSections().map((item) => item.id)).not.toContain(section.id)
    expect(listTasks().find((task) => task.id === later.id)).toMatchObject({ projectId: project.id, sectionId: null })
    undo()
    expect(listProjects().map((item) => item.id)).not.toContain(project.id)
    expect(listTasks().find((task) => task.id === later.id)).toMatchObject({
      projectId: null,
      sectionId: null
    })

    redo()
    expect(listProjects().map((item) => item.id)).toContain(project.id)
    redo()
    expect(listSections().map((item) => item.id)).toContain(section.id)
  })
})

describe('desfazer pelo toast (E31h)', () => {
  it('desfaz só o próprio passo; se outro veio depois, recusa sem mexer em nada', () => {
    createTask({ content: 'Primeira' })
    const own = getHistoryStatus().undoSeq
    expect(own).not.toBeNull()
    createTask({ content: 'Segunda' })

    expect(undo(own!)).toMatchObject({ performed: false, error: 'history.stale' })
    expect(listTasks().map((task) => task.content).sort()).toEqual(['Primeira', 'Segunda'])

    const top = getHistoryStatus().undoSeq!
    expect(top).toBeGreaterThan(own!)
    expect(undo(top)).toMatchObject({ performed: true })
    expect(listTasks().map((task) => task.content)).toEqual(['Primeira'])
  })
})

describe('entrada inválida não trava o desfazer (E9c/d)', () => {
  it('payload corrompido é descartado e o próximo desfazer segue', () => {
    const task = createTask({ content: 'Antes' })
    updateTask({ id: task.id, content: 'Depois' })
    const seq = (getSqlite().prepare('SELECT MAX(seq) AS seq FROM change_log').get() as { seq: number }).seq
    getSqlite()
      .prepare(
        `INSERT INTO change_log (id, entity_type, entity_id, operation, payload, created_at, undoable, action, seq)
         VALUES ('lixo', 'task', 'x', 'update', '{"undoable":true,"before":"lixo"}', ?, 1, 'task.update', ?)`
      )
      .run(new Date().toISOString(), seq + 1)

    expect(undo()).toMatchObject({ performed: false, error: 'history.invalid' })
    expect(undo().performed).toBe(true)
    expect(getTask(task.id)?.content).toBe('Antes')
  })

  it('falha ao aplicar desfaz a transação inteira e descarta a entrada', () => {
    const task = createTask({ content: 'Intacta' })
    const snapshot = getSqlite().prepare('SELECT * FROM tasks WHERE id = ?').get(task.id) as Record<
      string,
      unknown
    >
    const seq = (getSqlite().prepare('SELECT MAX(seq) AS seq FROM change_log').get() as { seq: number }).seq
    // Restores the task under a parent that does not exist: the deferred
    // foreign key fails at commit.
    const broken = {
      undoable: true,
      action: 'update',
      label: 'Editar tarefa',
      before: [
        {
          ...getTask(task.id),
          content: 'Não pode aparecer',
          parentId: 'pai-inexistente',
          deletedAt: null,
          archivedAt: null
        }
      ],
      after: null
    }
    getSqlite()
      .prepare(
        `INSERT INTO change_log (id, entity_type, entity_id, operation, payload, created_at, undoable, action, seq)
         VALUES ('quebrada', 'task', ?, 'update', ?, ?, 1, 'task.update', ?)`
      )
      .run(task.id, JSON.stringify(broken), new Date().toISOString(), seq + 1)

    expect(undo()).toMatchObject({ performed: false, error: 'history.applyFailed' })
    expect(getSqlite().prepare('SELECT * FROM tasks WHERE id = ?').get(task.id)).toEqual(snapshot)
    expect(
      (getSqlite().prepare("SELECT action FROM change_log WHERE id = 'quebrada'").get() as {
        action: string
      }).action
    ).toBe('history.invalid')
  })
})

describe('poda do histórico (E9e)', () => {
  it('mantém os últimos passos e nunca apaga o que ainda pode ser refeito', () => {
    for (let index = 0; index < HISTORY_KEEP_UNDO + 100; index += 1) {
      createTask({ content: `Tarefa ${index}` })
    }
    undo()
    undo()
    pruneHistory()

    const steps = undoSteps()
    const redoable = steps.filter((row) => row.undone_at !== null && row.undone_at !== 'discarded')
    expect(redoable).toHaveLength(2)
    expect(steps.filter((row) => row.undone_at === null)).toHaveLength(HISTORY_KEEP_UNDO - 2)
    expect(redo().performed).toBe(true)
    expect(redo().performed).toBe(true)
  })
})
