import { describe, expect, it } from 'vitest'
import {
  buildProjectRows,
  indentedName,
  parentCandidates,
  projectAncestors,
  projectDescendantIds,
  projectHeight,
  projectLevel,
  projectMoveProblem,
  type ProjectNodeLike
} from './project-tree'

function p(id: string, parentId: string | null, childOrder: number): ProjectNodeLike {
  return { id, parentId, childOrder, createdAt: '2026-12-05T00:00:00.000Z' }
}

// Casa
//   Cozinha
//     Armários
//   Sala
// Trabalho
const tree = [
  p('trabalho', null, 2),
  p('sala', 'casa', 2),
  p('armarios', 'cozinha', 1),
  p('casa', null, 1),
  p('cozinha', 'casa', 1)
]

describe('árvore de projetos (E16)', () => {
  it('ordena pai antes dos filhos, irmãos por childOrder, com a profundidade', () => {
    expect(buildProjectRows(tree).map((row) => [row.node.id, row.depth, row.hasChildren])).toEqual([
      ['casa', 0, true],
      ['cozinha', 1, true],
      ['armarios', 2, false],
      ['sala', 1, false],
      ['trabalho', 0, false]
    ])
  })

  it('projeto recolhido esconde os descendentes, mas continua marcado como pai', () => {
    const rows = buildProjectRows(tree, new Set(['casa']))
    expect(rows.map((row) => row.node.id)).toEqual(['casa', 'trabalho'])
    expect(rows[0]).toMatchObject({ hasChildren: true, collapsed: true })
  })

  it('pai ausente (arquivado ou excluído) ou ciclo nos dados: o projeto aparece na raiz', () => {
    const rows = buildProjectRows([
      p('orfao', 'sumiu', 1),
      p('a', 'b', 2),
      p('b', 'a', 3)
    ])
    expect(rows.map((row) => [row.node.id, row.depth, row.parentId])).toEqual([
      ['orfao', 0, null],
      ['a', 0, null],
      ['b', 0, null]
    ])
  })

  it('descendentes, ancestrais, nível e altura', () => {
    expect(projectDescendantIds(tree, 'casa')).toEqual(['cozinha', 'armarios', 'sala'])
    expect(projectAncestors(tree, 'armarios').map((project) => project.id)).toEqual(['casa', 'cozinha'])
    expect(projectLevel(tree, 'armarios')).toBe(3)
    expect(projectHeight(tree, 'casa')).toBe(3)
    expect(projectHeight(tree, 'trabalho')).toBe(1)
  })

  it('recusa ciclo, pai inexistente e passar da raiz + 3 níveis (decisão 19)', () => {
    expect(projectMoveProblem(tree, 'casa', 'armarios')).toBe('cycle')
    expect(projectMoveProblem(tree, 'casa', 'casa')).toBe('cycle')
    expect(projectMoveProblem(tree, 'trabalho', 'nao-existe')).toBe('parentNotFound')
    // Inside Armários is the 4th level (root + 3): allowed, as in the original.
    expect(projectMoveProblem(tree, null, 'armarios')).toBeNull()
    // Casa has 3 levels: it fits under Trabalho, as levels 2 to 4.
    expect(projectMoveProblem(tree, 'casa', 'trabalho')).toBeNull()
    // A 5th level does not.
    const deeper = [...tree, { id: 'gaveta', parentId: 'armarios', childOrder: 1 }]
    expect(projectMoveProblem(deeper, null, 'gaveta')).toBe('tooDeep')
    expect(projectMoveProblem(deeper, 'casa', 'trabalho')).toBe('tooDeep')
    expect(projectMoveProblem(tree, 'trabalho', 'cozinha')).toBeNull()
    expect(projectMoveProblem(tree, 'sala', null)).toBeNull()
  })

  it('candidatos a pai seguem a ordem da árvore e excluem o que não cabe', () => {
    // Root + 3 (decision 19): Armários takes a 4th level.
    expect(parentCandidates(tree, 'sala').map((project) => project.id)).toEqual([
      'casa',
      'cozinha',
      'armarios',
      'trabalho'
    ])
    // Casa has 3 levels: only under a top-level project.
    expect(parentCandidates(tree, 'casa').map((project) => project.id)).toEqual(['trabalho'])
    expect(parentCandidates(tree, null).map((project) => project.id)).toEqual([
      'casa',
      'cozinha',
      'armarios',
      'sala',
      'trabalho'
    ])
  })

  it('nome recuado para <option> usa espaços não separáveis', () => {
    expect(indentedName('Sala', 0)).toBe('Sala')
    expect(indentedName('Sala', 2)).toBe(' '.repeat(6) + 'Sala')
  })
})
