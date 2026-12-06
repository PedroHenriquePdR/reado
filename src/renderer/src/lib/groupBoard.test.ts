import { describe, expect, it } from 'vitest'
import { makeTask } from '@shared/testing/factories'
import { groupDropChange } from './groupBoard'

describe('quadro fora de projeto: soltar aplica o valor da coluna (E45b)', () => {
  const task = makeTask({ id: 't', content: 'T', labelIds: ['a'] })
  it('dia, prioridade, projeto e etiqueta', () => {
    expect(groupDropChange(task, { id: '2026-12-10', dueDate: '2026-12-10' })).toEqual({ kind: 'update', patch: { id: 't', dueDate: '2026-12-10' } })
    expect(groupDropChange(task, { id: 'priority:2' })).toEqual({ kind: 'update', patch: { id: 't', priority: 2 } })
    expect(groupDropChange(task, { id: 'project:p9' })).toEqual({ kind: 'move', input: { ids: ['t'], projectId: 'p9', sectionId: null, parentId: null } })
    expect(groupDropChange(task, { id: 'project:inbox' })).toEqual({ kind: 'move', input: { ids: ['t'], projectId: null, sectionId: null, parentId: null } })
    expect(groupDropChange(task, { id: 'label:b' })).toEqual({ kind: 'update', patch: { id: 't', labelIds: ['a', 'b'] } })
    // Columns without a value to apply: nothing.
    expect(groupDropChange(task, { id: 'overdue' })).toBeNull()
    expect(groupDropChange(task, { id: 'label:none' })).toBeNull()
  })
})
