import { describe, expect, it } from 'vitest'
import {
  parseHistoryPayload,
  parseLabelHistoryPayload,
  parseProjectHistoryPayload,
  parseTaskHistoryPayload,
  planCompletions,
  planHistory,
  type LabelHistoryPayload,
  type ProjectHistoryPayload,
  type TaskHistoryPayload
} from './history-payload'

const taskBefore = {
  id: 't1',
  content: 'Antes',
  description: '',
  projectId: null,
  sectionId: null,
  parentId: null,
  priority: 1 as const,
  dueDate: null,
  dueDatetime: null,
  dueTimezone: null,
  dueString: null,
  isRecurring: false,
  recurrence: null,
  recurrenceMode: 'due' as const,
  childOrder: 1,
  dayOrder: null,
  deadline: null,
  durationAmount: null,
  durationUnit: null,
  isCompleted: false,
  completedAt: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  labelIds: [],
  deletedAt: null,
  archivedAt: null
}

const basePayload: TaskHistoryPayload = {
  undoable: true,
  action: 'update',
  label: 'Editar tarefa',
  before: [taskBefore],
  after: [
    {
      ...taskBefore,
      content: 'Depois',
      priority: 2 as const,
      childOrder: 2
    }
  ]
}

const projectSnapshot = {
  id: 'p1',
  name: 'Projeto',
  color: 'blue',
  parentId: null,
  childOrder: 1,
  isFavorite: false,
  viewStyle: 'list' as const,
  description: '',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  archivedAt: null,
  deletedAt: null
}

const baseBundle = {
  project: projectSnapshot,
  sections: [],
  tasks: []
}

const baseProjectPayload: ProjectHistoryPayload = {
  undoable: true,
  entity: 'project',
  action: 'update',
  label: 'Editar projeto',
  before: [baseBundle],
  after: [
    {
      ...baseBundle,
      project: { ...projectSnapshot, name: 'Projeto renomeado' }
    }
  ]
}

const baseLabelBundle = {
  label: {
    id: 'l1',
    name: 'urgente',
    color: 'red',
    isFavorite: false,
    labelOrder: 1,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    deletedAt: null
  },
  taskIds: ['t1']
}

const baseLabelPayload: LabelHistoryPayload = {
  undoable: true,
  entity: 'label',
  action: 'update',
  label: 'Editar etiqueta',
  before: [baseLabelBundle],
  after: [
    {
      ...baseLabelBundle,
      label: { ...baseLabelBundle.label, name: 'urgente-renomeada' }
    }
  ]
}

describe('history payload', () => {
  it('lê payload undoable de tarefa válido', () => {
    const parsed = parseTaskHistoryPayload(JSON.stringify(basePayload))
    expect(parsed?.label).toBe('Editar tarefa')
    expect(parsed?.entity).toBe('task')
    expect(parsed?.before?.[0].content).toBe('Antes')
  })

  it('lê payload legado sem campo entity como tarefa', () => {
    const parsed = parseHistoryPayload(
      JSON.stringify({ ...basePayload, entity: undefined })
    )
    expect(parsed?.entity).toBe('task')
    expect(parsed?.label).toBe('Editar tarefa')
  })

  it('lê payload de projeto com seções e tarefas aninhadas', () => {
    const withChildren: ProjectHistoryPayload = {
      ...baseProjectPayload,
      before: [
        {
          ...baseBundle,
          sections: [
            {
              id: 's1',
              projectId: 'p1',
              name: 'Seção',
              sectionOrder: 1,
              createdAt: '2026-12-01T10:00:00.000Z',
              updatedAt: '2026-12-01T10:00:00.000Z',
              deletedAt: null
            }
          ],
          tasks: [taskBefore]
        }
      ]
    }
    const parsed = parseProjectHistoryPayload(JSON.stringify(withChildren))
    expect(parsed?.entity).toBe('project')
    expect(parsed?.before?.[0].sections[0].name).toBe('Seção')
    expect(parsed?.before?.[0].tasks[0].id).toBe('t1')
  })

  it('entrada de projeto anterior à v20 ganha descrição vazia (E55)', () => {
    const { description: _omitted, ...old } = projectSnapshot
    const parsed = parseProjectHistoryPayload(
      JSON.stringify({ ...baseProjectPayload, before: [{ ...baseBundle, project: old }], after: null })
    )
    expect(parsed?.before?.[0].project.description).toBe('')
  })

  it('rejeita payload inválido', () => {
    expect(parseTaskHistoryPayload('{"undoable":false}')).toBeNull()
    expect(parseTaskHistoryPayload('not json')).toBeNull()
    expect(parseProjectHistoryPayload('{"undoable":true,"entity":"project"}')).toBeNull()
  })

  it('planeja restaurar antes no undo e depois no redo', () => {
    expect(planHistory(basePayload, 'undo')).toMatchObject({
      entity: 'task',
      action: 'restore',
      taskSnapshots: [{ content: 'Antes' }]
    })
    expect(planHistory(basePayload, 'redo')).toMatchObject({
      entity: 'task',
      action: 'restore',
      taskSnapshots: [{ content: 'Depois' }]
    })
  })

  it('planeja apagar ao desfazer criação de tarefa', () => {
    const createPayload: TaskHistoryPayload = {
      ...basePayload,
      action: 'create',
      before: null
    }
    expect(planHistory(createPayload, 'undo')).toMatchObject({
      entity: 'task',
      action: 'delete',
      taskSnapshots: [{ id: 't1' }]
    })
  })

  it('planeja restaurar ao desfazer exclusão de tarefa', () => {
    const deletePayload: TaskHistoryPayload = {
      ...basePayload,
      action: 'delete',
      after: null
    }
    expect(planHistory(deletePayload, 'undo')).toMatchObject({
      entity: 'task',
      action: 'restore',
      taskSnapshots: [{ id: 't1' }]
    })
  })

  it('planeja restaurar projeto e filhos no undo', () => {
    expect(planHistory(baseProjectPayload, 'undo')).toMatchObject({
      entity: 'project',
      action: 'restore',
      projectBundles: [{ project: { name: 'Projeto' } }]
    })
    expect(planHistory(baseProjectPayload, 'redo')).toMatchObject({
      entity: 'project',
      action: 'restore',
      projectBundles: [{ project: { name: 'Projeto renomeado' } }]
    })
  })

  it('planeja apagar projeto ao desfazer criação', () => {
    const createPayload: ProjectHistoryPayload = {
      ...baseProjectPayload,
      action: 'create',
      before: null
    }
    expect(planHistory(createPayload, 'undo')).toMatchObject({
      entity: 'project',
      action: 'delete',
      projectBundles: [{ project: { id: 'p1' } }]
    })
  })

  it('planeja restaurar projeto ao desfazer exclusão', () => {
    const deletePayload: ProjectHistoryPayload = {
      ...baseProjectPayload,
      action: 'delete',
      after: null
    }
    expect(planHistory(deletePayload, 'undo')).toMatchObject({
      entity: 'project',
      action: 'restore',
      projectBundles: [{ project: { id: 'p1' } }]
    })
  })

  it('lê payload de etiqueta com vínculos de tarefas', () => {
    const parsed = parseLabelHistoryPayload(JSON.stringify(baseLabelPayload))
    expect(parsed?.entity).toBe('label')
    expect(parsed?.before?.[0].label.name).toBe('urgente')
    expect(parsed?.before?.[0].taskIds).toEqual(['t1'])
  })

  it('planeja restaurar etiqueta e vínculos no undo', () => {
    expect(planHistory(baseLabelPayload, 'undo')).toMatchObject({
      entity: 'label',
      action: 'restore',
      labelBundles: [{ label: { name: 'urgente' } }]
    })
    expect(planHistory(baseLabelPayload, 'redo')).toMatchObject({
      entity: 'label',
      action: 'restore',
      labelBundles: [{ label: { name: 'urgente-renomeada' } }]
    })
  })

  it('planeja apagar etiqueta ao desfazer criação', () => {
    const createPayload: LabelHistoryPayload = {
      ...baseLabelPayload,
      action: 'create',
      before: null
    }
    expect(planHistory(createPayload, 'undo')).toMatchObject({
      entity: 'label',
      action: 'delete',
      labelBundles: [{ label: { id: 'l1' } }]
    })
  })

  it('planeja restaurar etiqueta ao desfazer exclusão', () => {
    const deletePayload: LabelHistoryPayload = {
      ...baseLabelPayload,
      action: 'delete',
      after: null
    }
    expect(planHistory(deletePayload, 'undo')).toMatchObject({
      entity: 'label',
      action: 'restore',
      labelBundles: [{ label: { id: 'l1' }, taskIds: ['t1'] }],
      restoreLabelLinks: true
    })
  })

  it('restaura vínculos só quando o payload de etiqueta os captura', () => {
    const createPayload: LabelHistoryPayload = {
      ...baseLabelPayload,
      action: 'create',
      before: null
    }
    const reorderPayload: LabelHistoryPayload = { ...baseLabelPayload, action: 'reorder' }
    expect(planHistory(createPayload, 'redo').restoreLabelLinks).toBe(true)
    expect(planHistory(baseLabelPayload, 'undo').restoreLabelLinks).toBe(false)
    expect(planHistory(baseLabelPayload, 'redo').restoreLabelLinks).toBe(false)
    expect(planHistory(reorderPayload, 'undo').restoreLabelLinks).toBe(false)
    expect(planHistory(basePayload, 'undo').restoreLabelLinks).toBe(false)
  })

  it('não apaga vínculos ao desfazer edição gravada por versões antigas', () => {
    // updateLabel/reorderLabels always stored `taskIds: []` ("not captured").
    const legacy = JSON.stringify({
      undoable: true,
      entity: 'label',
      action: 'update',
      label: 'Editar etiqueta',
      before: [{ label: baseLabelBundle.label, taskIds: [] }],
      after: [{ label: { ...baseLabelBundle.label, name: 'nova' }, taskIds: [] }]
    })
    const parsed = parseHistoryPayload(legacy)
    expect(parsed).not.toBeNull()
    const plan = planHistory(parsed!, 'undo')
    expect(plan).toMatchObject({ entity: 'label', action: 'restore' })
    expect(plan.restoreLabelLinks).toBe(false)
  })
})

describe('conclusões no histórico (E7)', () => {
  const row = {
    id: 'c1',
    task_id: 't1',
    project_id: null,
    content: 'Antes',
    priority: 1,
    due_date: null,
    is_recurring: 0,
    completed_at: '2026-12-04T13:00:00.000Z',
    completed_day: '2026-12-04'
  }
  const entry = { id: 'e1', entityId: 't1', createdAt: '2026-12-04T13:00:00.000Z' }

  it('desfazer tira o que a ação gravou e devolve o que ela removeu', () => {
    const payload: TaskHistoryPayload = {
      ...basePayload,
      completions: { added: [row], removed: [] }
    }
    expect(planCompletions(payload, 'undo', entry)).toEqual({ insert: [], remove: ['c1'] })
    expect(planCompletions(payload, 'redo', entry)).toEqual({ insert: [row], remove: [] })
  })

  it('o payload guarda as conclusões ao ser lido de novo', () => {
    const stored = JSON.stringify({ ...basePayload, completions: { added: [row], removed: [] } })
    expect(parseTaskHistoryPayload(stored)?.completions?.added).toEqual([row])
  })

  it('entrada antiga de concluir usa o id do backfill', () => {
    const completedAt = '2026-12-04T13:00:00.000Z'
    const legacy: TaskHistoryPayload = {
      undoable: true,
      action: 'update',
      label: 'Concluir tarefa',
      before: [taskBefore],
      after: [{ ...taskBefore, isCompleted: true, completedAt }]
    }
    expect(planCompletions(legacy, 'undo', entry)).toEqual({
      insert: [],
      remove: [`task:t1:${completedAt}`]
    })
    const reopen: TaskHistoryPayload = {
      ...legacy,
      label: 'Reabrir tarefa',
      before: legacy.after,
      after: legacy.before
    }
    expect(planCompletions(reopen, 'undo', entry).insert.map((item) => item.id)).toEqual([
      `task:t1:${completedAt}`
    ])
  })

  it('entrada antiga de avançar recorrência usa o id da entrada', () => {
    const legacy: TaskHistoryPayload = {
      undoable: true,
      action: 'update',
      label: 'Avançar recorrência',
      before: [taskBefore],
      after: [{ ...taskBefore, dueDate: '2026-12-05' }]
    }
    expect(planCompletions(legacy, 'undo', entry)).toEqual({ insert: [], remove: ['log:e1'] })
    expect(planCompletions(legacy, 'redo', entry).insert[0]).toMatchObject({
      id: 'log:e1',
      is_recurring: 1,
      completed_at: entry.createdAt
    })
  })

  it('outras ações antigas não mexem nas conclusões', () => {
    expect(planCompletions(basePayload, 'undo', entry)).toEqual({ insert: [], remove: [] })
  })
})
