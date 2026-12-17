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

  it('subprojetos vêm logo depois do pai, recuados pelo nível (E16e)', () => {
    const tree = [
      ...projects,
      makeProject({ id: 'cozinha', name: 'Cozinha', parentId: 'casa', childOrder: 1 })
    ]
    const targets = moveTargets(tree, sections, '', 'Caixa de entrada')
    expect(targets.map((target) => [target.key, target.depth])).toEqual([
      ['inbox', 0],
      ['project:casa', 0],
      ['section:reformas', 1],
      ['section:compras', 1],
      ['project:cozinha', 1],
      ['project:trabalho', 0],
      ['section:reunioes', 1]
    ])
    expect(targets.find((target) => target.key === 'project:cozinha')?.kind).toBe('project')
  })
})

it('E149: homônimos mantêm o caminho mesmo sem os ancestrais nos resultados', () => {
  const team = [
    ...projects,
    makeProject({ id: 'n', name: 'Viagem', parentId: 'casa' }),
    makeProject({ id: 's', name: 'Viagem', parentId: 'trabalho' })
  ]
  const places = ['n', 's'].flatMap(projectId => [
    makeSection({ id: projectId + '1', projectId, name: 'Rotas', sectionOrder: 1 }),
    makeSection({ id: projectId + '2', projectId, name: 'Rotas', sectionOrder: 2 })
  ])
  const select = (term: string) => moveTargets(team, places, term, 'Entrada')
  expect(select('rotas').map(item => [item.label, item.context])).toEqual([
    ['Viagem', 'Casa'], ['Rotas (1)', 'Casa / Viagem'], ['Rotas (2)', 'Casa / Viagem'],
    ['Viagem', 'Trabalho'], ['Rotas (1)', 'Trabalho / Viagem'], ['Rotas (2)', 'Trabalho / Viagem']
  ])
  expect(select('casa / via').map(item => item.key)).toEqual(['project:n', 'section:n1', 'section:n2'])
  expect(moveTargets(team, places, 'rotas', 'Entrada', true)).toEqual([])
})

it('E149: projetos irmãos de mesmo nome têm descrições e posições distintas', () => {
  const siblings = [
    makeProject({ id: 'b', name: 'Versao', childOrder: 2 }),
    makeProject({ id: 'a', name: 'Versão', childOrder: 1 })
  ]
  expect(moveTargets(siblings, [], '', 'Entrada', true).map(item => [item.key, item.label]))
    .toEqual([['project:a', 'Versão (1)'], ['project:b', 'Versao (2)']])
})
