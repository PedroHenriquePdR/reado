import { describe, expect, it } from 'vitest'
import { sidebarDropAction } from './sidebarDrop'

describe('soltar tarefa na barra lateral (E41f)', () => {
  it('Entrada e projetos movem; Hoje põe a data de hoje', () => {
    expect(sidebarDropAction('inbox', ['t1'], '2026-12-06')).toEqual({
      kind: 'move',
      input: { ids: ['t1'], projectId: null, sectionId: null, parentId: null }
    })
    expect(sidebarDropAction('project:p9', ['t1', 't2'], '2026-12-06')).toEqual({
      kind: 'move',
      input: { ids: ['t1', 't2'], projectId: 'p9', sectionId: null, parentId: null }
    })
    expect(sidebarDropAction('today', ['t1'], '2026-12-06')).toEqual({ kind: 'schedule', ids: ['t1'], dueDate: '2026-12-06' })
    expect(sidebarDropAction('label:x', ['t1'], '2026-12-06')).toBeNull()
  })
})
