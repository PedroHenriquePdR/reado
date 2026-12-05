import { describe, expect, it } from 'vitest'
import { makeProject, makeSection } from '@shared/testing/factories'
import { moveTargets } from './moveTargets'

const projects = [
  makeProject({ id: 'casa', name: 'Casa', color: 'green' }),
  makeProject({ id: 'trabalho', name: 'Trabalho', color: 'blue' })
]
const sections = [
  makeSection({ id: 'compras', projectId: 'casa', name: 'Compras', sectionOrder: 2 }),
  makeSection({ id: 'reformas', projectId: 'casa', name: 'Reformas', sectionOrder: 1 }),
  makeSection({ id: 'reunioes', projectId: 'trabalho', name: 'Reuniões', sectionOrder: 1 })
]

describe('destinos de "Mover para…" (E11b)', () => {
  it('Caixa de entrada, projetos e suas seções em ordem', () => {
    expect(moveTargets(projects, sections, '', 'Caixa de entrada').map((target) => target.key)).toEqual([
      'inbox',
      'project:casa',
      'section:reformas',
      'section:compras',
      'project:trabalho',
      'section:reunioes'
    ])
  })

  it('a busca acha seção pelo nome (sem acento) e mostra o projeto dela', () => {
    expect(moveTargets(projects, sections, 'reunioes', 'Caixa de entrada').map((target) => target.key)).toEqual([
      'project:trabalho',
      'section:reunioes'
    ])
    expect(moveTargets(projects, sections, 'caixa', 'Caixa de entrada')[0].key).toBe('inbox')
  })
})
