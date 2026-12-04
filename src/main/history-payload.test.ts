import { describe, expect, it } from 'vitest'
import {
  parseTaskHistoryPayload,
  planHistory,
  type TaskHistoryPayload
} from './history-payload'

const basePayload: TaskHistoryPayload = {
  undoable: true,
  action: 'update',
  label: 'Editar tarefa',
  before: [
    {
      id: 't1',
      content: 'Antes',
      description: '',
      projectId: null,
      sectionId: null,
      parentId: null,
      priority: 1,
      dueDate: null,
      dueDatetime: null,
      dueTimezone: null,
      dueString: null,
      isRecurring: false,
      recurrence: null,
      childOrder: 1,
      isCompleted: false,
      completedAt: null,
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
      labelIds: [],
      deletedAt: null,
      archivedAt: null
    }
  ],
  after: [
    {
      id: 't1',
      content: 'Depois',
      description: '',
      projectId: null,
      sectionId: null,
      parentId: null,
      priority: 2,
      dueDate: null,
      dueDatetime: null,
      dueTimezone: null,
      dueString: null,
      isRecurring: false,
      recurrence: null,
      childOrder: 1,
      isCompleted: false,
      completedAt: null,
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
      labelIds: [],
      deletedAt: null,
      archivedAt: null
    }
  ]
}

describe('history payload', () => {
  it('lê payload undoable válido', () => {
    const parsed = parseTaskHistoryPayload(JSON.stringify(basePayload))
    expect(parsed?.label).toBe('Editar tarefa')
    expect(parsed?.before?.[0].content).toBe('Antes')
  })

  it('rejeita payload inválido', () => {
    expect(parseTaskHistoryPayload('{"undoable":false}')).toBeNull()
    expect(parseTaskHistoryPayload('not json')).toBeNull()
  })

  it('planeja restaurar antes no undo e depois no redo', () => {
    expect(planHistory(basePayload, 'undo')).toMatchObject({
      action: 'restore',
      snapshots: [{ content: 'Antes' }]
    })
    expect(planHistory(basePayload, 'redo')).toMatchObject({
      action: 'restore',
      snapshots: [{ content: 'Depois' }]
    })
  })

  it('planeja apagar ao desfazer criação', () => {
    const createPayload: TaskHistoryPayload = {
      ...basePayload,
      action: 'create',
      before: null
    }
    expect(planHistory(createPayload, 'undo')).toMatchObject({
      action: 'delete',
      snapshots: [{ id: 't1' }]
    })
  })

  it('planeja restaurar ao desfazer exclusão', () => {
    const deletePayload: TaskHistoryPayload = {
      ...basePayload,
      action: 'delete',
      after: null
    }
    expect(planHistory(deletePayload, 'undo')).toMatchObject({
      action: 'restore',
      snapshots: [{ id: 't1' }]
    })
  })
})
