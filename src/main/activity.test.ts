import { describe, expect, it } from 'vitest'
import { makeTask } from '@shared/testing/factories'
import { deriveActivity } from './activity'

const task = (patch: Record<string, unknown> = {}) => ({ ...makeTask({ id: 't', content: 'Relatório', projectId: 'p' }), deletedAt: null, archivedAt: null, ...patch })

/** Plan E25e: the original's event types, from a history payload. */
describe('atividade derivada do histórico (E25e)', () => {
  const types = (entityType: string, operation: string, payload: unknown, action = 'legacy') =>
    deriveActivity(entityType, operation, payload, action).map((event) => `${event.objectType}:${event.eventType}`)

  it('tarefas: adicionada, concluída, reaberta, movida, atualizada, arquivada, excluída', () => {
    expect(types('task', 'create', { before: null, after: [task()] })).toEqual(['task:added'])
    expect(types('task', 'update', { before: [task()], after: [task({ isCompleted: true })] })).toEqual(['task:completed'])
    expect(types('task', 'update', { before: [task({ isCompleted: true })], after: [task()] })).toEqual(['task:uncompleted'])
    expect(types('task', 'update', { before: [task()], after: [task({ projectId: 'q' })] })).toEqual(['task:moved'])
    expect(types('task', 'update', { before: [task()], after: [task({ content: 'Outro' })] })).toEqual(['task:updated'])
    expect(types('task', 'update', { before: [task()], after: [task({ archivedAt: 'x' })] })).toEqual(['task:archived'])
    expect(types('task', 'update', { before: [task({ archivedAt: 'x' })], after: [task()] })).toEqual(['task:unarchived'])
    expect(types('task', 'delete', { before: [task()], after: [task({ deletedAt: 'x' })] })).toEqual(['task:deleted'])
  })

  it('a ordem sozinha não é evento; a recorrente concluída avança a data e conta como concluída', () => {
    expect(types('task', 'update', { before: [task()], after: [task({ childOrder: 9 })] })).toEqual([])
    // A drag that reorders and changes the section is a move, even as a reorder.
    expect(types('task', 'update', { before: [task()], after: [task({ sectionId: 's2', childOrder: 9 })] }, 'task.reorder')).toEqual([
      'task:moved'
    ])
    expect(
      types('task', 'update', { before: [task({ dueDate: '2026-12-06' })], after: [task({ dueDate: '2026-12-07' })] }, 'task.complete')
    ).toEqual(['task:completed'])
  })

  it('projeto, seção e comentário', () => {
    const project = { id: 'p', name: 'Obra', parentId: null, deletedAt: null, archivedAt: null }
    expect(types('project', 'create', { entity: 'project', before: null, after: [{ project, sections: [], tasks: [] }] })).toEqual(['project:added'])
    expect(
      types('project', 'update', {
        entity: 'project',
        before: [{ project, sections: [], tasks: [] }],
        after: [{ project: { ...project, archivedAt: 'x' }, sections: [], tasks: [] }]
      })
    ).toEqual(['project:archived'])
    const section = { id: 's', project_id: 'p', name: 'Fase', deleted_at: null, archived_at: null }
    expect(types('section', 'create', { entity: 'section', before: [], after: [section] })).toEqual(['section:added'])
    expect(types('section', 'update', { entity: 'section', before: [section], after: [{ ...section, project_id: 'q' }] })).toEqual(['section:moved'])
    expect(types('section', 'update', { entity: 'section', before: [section], after: [{ ...section, section_order: 3 }] })).toEqual([])
    expect(types('comment', 'create', { taskId: 't', attachments: 0 })).toEqual(['comment:added'])
    expect(deriveActivity('comment', 'create', { taskId: 't', attachments: 0 }, 'legacy', 'c9')[0]).toMatchObject({ objectId: 'c9', taskId: 't' })
    expect(types('comment', 'delete', { entity: 'comment', before: { id: 'c', task_id: 't', content: 'Oi', deleted_at: null }, after: { id: 'c', task_id: 't', content: 'Oi', deleted_at: 'x' } })).toEqual(['comment:deleted'])
  })

  it('lote: um evento por item; e o título e a tarefa vão junto', () => {
    const events = deriveActivity('batch', 'update', {
      entity: 'batch',
      items: [
        { before: [task()], after: [task({ isCompleted: true })] },
        { before: [task({ id: 'u', content: 'Outra' })], after: [task({ id: 'u', content: 'Outra', isCompleted: true })] }
      ]
    }, 'task.complete')
    expect(events.map((event) => [event.objectId, event.title, event.taskId, event.projectId])).toEqual([
      ['t', 'Relatório', 't', 'p'],
      ['u', 'Outra', 'u', 'p']
    ])
  })
})

it('distingue a Entrada de carga ausente e evita o texto excluído (E153)', () => {
  const create = (value: unknown) => deriveActivity('comment', 'create', value, 'legacy', 'c')
  expect(create({})).toEqual([])
  expect(create({ taskId: null, projectId: null })[0]).toMatchObject({ taskId: null, projectId: null, eventType: 'added' })
  expect(create({ taskId: null, projectId: 'p' })[0]).toMatchObject({ taskId: null, projectId: 'p' })
  const before = { id: 'c', content: 'Privado', deleted_at: null }
  const after = { ...before, deleted_at: 'x' }
  expect(deriveActivity('comment', 'delete', { before, after }, 'legacy')[0].title).toBe('')
})
