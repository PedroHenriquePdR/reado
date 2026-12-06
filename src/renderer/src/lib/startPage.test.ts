import { describe, expect, it } from 'vitest'
import { startPageView } from './startPage'

describe('página inicial (E50c)', () => {
  const projects = [{ id: 'p1' }]
  it('a visão escolhida; um projeto que sumiu volta para Hoje', () => {
    expect(startPageView('upcoming', projects, [], [])).toEqual({ type: 'upcoming' })
    expect(startPageView('project:p1', projects, [], [])).toEqual({ type: 'project', id: 'p1' })
    expect(startPageView('project:sumiu', projects, [], [])).toEqual({ type: 'today' })
    expect(startPageView('label:l1', projects, [{ id: 'l1' }], [])).toEqual({ type: 'label', id: 'l1' })
  })
})
