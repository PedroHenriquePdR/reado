import { describe, expect, it } from 'vitest'
import { resolveDeepLinkTarget } from './deepLinkTarget'

const data = {
  tasks: [{ id: 't1' }],
  projects: [{ id: 'p1' }],
  sections: [{ id: 's1', projectId: 'p1' }],
  archivedSections: [{ id: 's2', projectId: 'p1' }],
  labels: [{ id: 'l1' }],
  filters: [{ id: 'f1' }]
}

/** Plan E28b: where a reado:// link goes, or null when it no longer exists. */
describe('destino de um deep link (E28b)', () => {
  it('visões e itens que existem', () => {
    expect(resolveDeepLinkTarget({ type: 'today' }, data)).toEqual({ view: { type: 'today' } })
    expect(resolveDeepLinkTarget({ type: 'task', id: 't1' }, data)).toEqual({ taskId: 't1' })
    expect(resolveDeepLinkTarget({ type: 'project', id: 'p1' }, data)).toEqual({ view: { type: 'project', id: 'p1' } })
    expect(resolveDeepLinkTarget({ type: 'label', id: 'l1' }, data)).toEqual({ view: { type: 'label', id: 'l1' } })
    expect(resolveDeepLinkTarget({ type: 'filter', id: 'f1' }, data)).toEqual({ view: { type: 'filter', id: 'f1' } })
  })

  it('a seção abre o projeto dela; arquivada vai para o Arquivo', () => {
    expect(resolveDeepLinkTarget({ type: 'section', id: 's1' }, data)).toEqual({
      view: { type: 'project', id: 'p1' },
      sectionId: 's1'
    })
    expect(resolveDeepLinkTarget({ type: 'section', id: 's2' }, data)).toEqual({ view: { type: 'archive' } })
  })

  it('o que sumiu dá null (o app mostra um aviso)', () => {
    expect(resolveDeepLinkTarget({ type: 'task', id: 'x' }, data)).toBeNull()
    expect(resolveDeepLinkTarget({ type: 'project', id: 'x' }, data)).toBeNull()
    expect(resolveDeepLinkTarget({ type: 'section', id: 'x' }, data)).toBeNull()
    expect(resolveDeepLinkTarget({ type: 'activity', projectId: 'x' }, data)).toBeNull()
  })
})
