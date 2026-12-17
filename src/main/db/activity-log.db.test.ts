import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { ACTIVITY_RETENTION, listActivity, recordActivity } from './activity-log'
import { archiveSection } from './archive'
import { createComment, deleteComment } from './comments'
import { applyMigrations, getSqlite } from './database'
import { createProject } from './projects'
import { createSection } from './sections'
import { createTask, reorderTasks, toggleTask } from './tasks'

useTestDatabase()

const kinds = (items: Array<{ objectType: string; eventType: string }>) => items.map((item) => `${item.objectType}:${item.eventType}`)

/** Plan E25e: the activity log, filled by every change. */
describe('atividade (E25e)', () => {
  it('cada ação gera o seu evento, e o desfazer também', () => {
    const projectId = createProject({ name: 'Obra' }).id
    const task = createTask({ content: 'Sapatas', projectId })
    toggleTask({ id: task.id, completed: true })
    undo()
    createComment({ taskId: task.id, content: 'Olhar o concreto' })
    const sectionId = createSection({ projectId, name: 'Fase' }).id
    archiveSection(sectionId)

    expect(kinds(listActivity().items).reverse()).toEqual([
      'project:added',
      'task:added',
      'task:completed',
      'task:uncompleted',
      'comment:added',
      'section:added',
      'section:archived'
    ])
    const comment = listActivity({ objectTypes: ['comment'] }).items[0]
    expect(comment).toMatchObject({ taskId: task.id, projectId })
  })

  it('reordenar não é evento', () => {
    const a = createTask({ content: 'A' })
    const b = createTask({ content: 'B' })
    const count = listActivity().items.length
    reorderTasks({ items: [{ id: b.id, childOrder: 0 }, { id: a.id, childOrder: 1 }] } as never)
    expect(listActivity().items.length).toBe(count)
  })

  it('filtra por projeto, tipo, tarefa e Caixa de entrada, e pagina', () => {
    const projectId = createProject({ name: 'Obra' }).id
    const inbox = createTask({ content: 'Na entrada' })
    for (let index = 0; index < 5; index += 1) createTask({ content: `T${index}`, projectId })
    toggleTask({ id: inbox.id, completed: true })

    expect(listActivity({ projectId }).items.map((item) => item.title)).toEqual(['T4', 'T3', 'T2', 'T1', 'T0', 'Obra'])
    expect(kinds(listActivity({ projectId: 'inbox' }).items)).toEqual(['task:completed', 'task:added'])
    expect(listActivity({ eventTypes: ['completed'] }).items.map((item) => item.title)).toEqual(['Na entrada'])
    expect(listActivity({ taskId: inbox.id }).items).toHaveLength(2)
    // Object and event together, as the original's filter ("Tarefas concluídas").
    createComment({ taskId: inbox.id, content: 'Oi' })
    expect(kinds(listActivity({ kinds: ['task:completed', 'comment:added'] }).items)).toEqual(['comment:added', 'task:completed'])

    const first = listActivity({ projectId, limit: 4 })
    expect(first.items).toHaveLength(4)
    const second = listActivity({ projectId, limit: 4, before: first.nextBefore! })
    expect(second.items.map((item) => item.title)).toEqual(['T0', 'Obra'])
    expect(second.nextBefore).toBeNull()
  })

  it('guarda só os 100 mil eventos mais novos (decisão 14)', () => {
    const connection = getSqlite()
    const insert = connection.prepare(
      "INSERT INTO activity_log (event_date, object_type, object_id, event_type, title) VALUES ('2026-01-01T00:00:00.000Z', 'task', 'x', 'added', 'velho')"
    )
    connection.transaction(() => {
      for (let index = 0; index < ACTIVITY_RETENTION + 10; index += 1) insert.run()
    })()
    recordActivity(connection, [{ objectType: 'task', objectId: 'n', eventType: 'added', title: 'novo', projectId: null, taskId: 'n' }], new Date().toISOString())
    const count = connection.prepare('SELECT COUNT(*) AS count FROM activity_log').get() as { count: number }
    expect(count.count).toBe(ACTIVITY_RETENTION)
    expect(listActivity({ limit: 1 }).items[0].title).toBe('novo')
  })

  it('a migração v18 cria a tabela vazia', () => {
    const legacy = new Database(':memory:')
    applyMigrations(legacy, ':memory:', 17)
    applyMigrations(legacy, ':memory:')
    expect(legacy.prepare('SELECT COUNT(*) AS count FROM activity_log').get()).toEqual({ count: 0 })
    legacy.close()
  })
})

it('E152: fechar o período na meia-noite seguinte mesmo numa mudança de hora', () => {
  const mark = (at: Date) => recordActivity(getSqlite(), [{
    objectId: 'a', taskId: 'a', title: 'A', projectId: null, objectType: 'task', eventType: 'added'
  }], at.toISOString())
  mark(new Date(2018, 10, 4, 20))
  mark(new Date(2018, 10, 5, 0, 25))
  expect(listActivity({ from: '2018-11-04', to: '2018-11-04' }).items).toHaveLength(1)
})

it('E152: inclui o último dia representável dos relatórios', () => {
  createTask({ content: 'Registro' })
  expect(listActivity({ to: '9999-12-31' }).items).toHaveLength(1)
})

it('E152: a API de atividade não entrega o corpo de um comentário legado', () => {
  const task = createTask({ content: 'Destino' })
  const note = createComment({ taskId: task.id, content: 'Rever' })
  getSqlite().prepare("UPDATE activity_log SET title = 'Nota de revisão' WHERE object_type = 'comment' AND object_id = ?").run(note.id)
  const [row] = listActivity({ objectTypes: ['comment'] }).items
  expect(row.title).toBe('')
  expect(row.taskId).toBe(task.id)
})

describe('privacidade da atividade dos comentários (E153)', () => {
  it('registra criação no projeto e na Entrada e resolve o projeto da tarefa', () => {
    const projectId = createProject({ name: 'Revisão' }).id
    const taskId = createTask({ projectId, content: 'Texto' }).id
    const content = 'Só nos comentários'
    const project = createComment({ projectId, content })
    const inbox = createComment({ projectId: null, content })
    const task = createComment({ taskId, content })
    const query = { kinds: ['comment:added'] } as const
    expect(listActivity({ kinds: [...query.kinds], projectId }).items.map(e => e.objectId)).toEqual([task.id, project.id])
    expect(listActivity({ kinds: [...query.kinds], projectId: 'inbox' }).items.map(e => e.objectId)).toEqual([inbox.id])
  })

  it('nem a exclusão nem o registro direto copiam o texto para o banco de atividade', () => {
    const content = 'Nota local reservada'
    const { id } = createComment({ projectId: null, content })
    deleteComment(id)
    recordActivity(getSqlite(), [{
      objectType: 'comment', eventType: 'added', title: content, objectId: id, projectId: null, taskId: null
    }], new Date().toISOString())
    const rows = getSqlite().prepare("SELECT title FROM activity_log WHERE object_type = 'comment'").all()
    expect(rows).toEqual([{ title: '' }, { title: '' }, { title: '' }])
  })
})
