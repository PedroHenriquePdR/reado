import { describe, expect, it } from 'vitest'
import { makeTask as task } from '@shared/testing/factories'
import { buildTaskTree } from './selectors'
import {
  descendantsOf,
  flattenVisible,
  groupRowLimits,
  nodeHeight,
  indentTarget,
  orderBetween,
  orderNextTo,
  outdentTarget,
  projectDrop,
  pruneCollapsed,
  withoutDescendants
} from './taskTree'

// A
// ├ A1
// │ └ A1a
// └ A2
// B
const tasks = [
  task({ id: 'A', content: 'A', childOrder: 1, projectId: 'p' }),
  task({ id: 'A1', content: 'A1', childOrder: 1, parentId: 'A', projectId: 'p' }),
  task({ id: 'A1a', content: 'A1a', childOrder: 1, parentId: 'A1', projectId: 'p' }),
  task({ id: 'A2', content: 'A2', childOrder: 2, parentId: 'A', projectId: 'p' }),
  task({ id: 'B', content: 'B', childOrder: 2, projectId: 'p' }),
  task({ id: 'C', content: 'C', childOrder: 3, projectId: 'outro' })
]
const tree = buildTaskTree(tasks.filter((item) => item.projectId === 'p'))
const ids = (rows: { node: { id: string } }[]): string[] => rows.map((row) => row.node.id)

describe('linhas visíveis (E14)', () => {
  it('achata em ordem, com profundidade, e esconde o que está recolhido', () => {
    const rows = flattenVisible(tree, new Set())
    expect(rows.map((row) => `${row.node.id}:${row.depth}`)).toEqual([
      'A:0',
      'A1:1',
      'A1a:2',
      'A2:1',
      'B:0'
    ])
    const collapsed = flattenVisible(tree, new Set(['A1']))
    expect(ids(collapsed)).toEqual(['A', 'A1', 'A2', 'B'])
    expect(collapsed.find((row) => row.node.id === 'A1')).toMatchObject({ collapsed: true, hasChildren: true })
  })

  it('ao arrastar, o que está embaixo da tarefa vai junto', () => {
    expect(ids(withoutDescendants(flattenVisible(tree, new Set()), 'A1'))).toEqual(['A', 'A1', 'A2', 'B'])
  })

  it('poda os recolhidos de tarefas que não existem mais', () => {
    expect(pruneCollapsed(['A', 'sumiu'], tasks)).toEqual(['A'])
  })
})

describe('arrastar na horizontal (E14a)', () => {
  const rows = flattenVisible(tree, new Set())

  it('B arrastado para a direita sobre A2 vira filha de A, depois de A2', () => {
    expect(projectDrop(rows, 'B', 'B', 40, 28, 4)).toMatchObject({
      depth: 1,
      parentId: 'A',
      previousSiblingId: 'A2',
      nextSiblingId: null
    })
  })

  it('A1a arrastado para a esquerda vira irmã de A1 e depois de A', () => {
    expect(projectDrop(rows, 'A1a', 'A1a', -28, 28, 4)).toMatchObject({ depth: 1, parentId: 'A' })
    expect(projectDrop(rows, 'A1a', 'A1a', -80, 28, 4)).toMatchObject({ depth: 1, parentId: 'A' })
    // Below it is A2 (depth 1): it cannot go further left than that.
  })

  it('sem deslocamento só reordena; o limite de níveis segura a profundidade', () => {
    expect(projectDrop(rows, 'B', 'A', 0, 28, 4)).toMatchObject({
      depth: 0,
      parentId: null,
      previousSiblingId: null,
      nextSiblingId: 'A'
    })
    expect(projectDrop(rows, 'B', 'B', 200, 28, 1)).toMatchObject({ depth: 1, parentId: 'A' })
    expect(projectDrop(rows, 'B', 'B', 200, 28, 0)).toMatchObject({ depth: 0, parentId: null })
  })

  it('ordem entre vizinhos', () => {
    expect(orderBetween(1, 2)).toBe(1.5)
    expect(orderBetween(null, 5)).toBe(4)
    expect(orderBetween(5, null)).toBe(6)
    expect(orderBetween(null, null)).toBe(1)
  })
})

describe('recuar e promover pelo teclado (E14a)', () => {
  const byId = (id: string) => tasks.find((item) => item.id === id)!

  it('recuar: a irmã de cima no mesmo projeto vira a mãe', () => {
    expect(indentTarget(tasks, byId('B'))).toBe('A')
    expect(indentTarget(tasks, byId('A2'))).toBe('A1')
    expect(indentTarget(tasks, byId('A'))).toBeNull()
    expect(indentTarget(tasks, byId('C'))).toBeNull()
  })

  it('promover: sobe um nível, logo depois da antiga mãe', () => {
    expect(outdentTarget(tasks, byId('A1a'))).toEqual({ parentId: 'A', childOrder: 1.5 })
    expect(outdentTarget(tasks, byId('A2'))).toEqual({ parentId: null, childOrder: 1.5 })
    expect(outdentTarget(tasks, byId('B'))).toBeNull()
  })
})

describe('árvore no painel (E14c)', () => {
  it('pega filhos e netos, e mede a altura da subárvore', () => {
    expect(descendantsOf(tasks, 'A').map((item) => item.id).sort()).toEqual(['A1', 'A1a', 'A2'])
    expect(descendantsOf(tasks, 'B')).toEqual([])
    expect(nodeHeight(tree[0])).toBe(3)
    expect(nodeHeight(tree[1])).toBe(1)
  })
})

describe('adicionar acima/abaixo (E11e)', () => {
  const byId = (id: string) => tasks.find((item) => item.id === id)!
  it('fica entre a tarefa e a vizinha do mesmo nível', () => {
    expect(orderNextTo(tasks, byId('A2'), 'above')).toBe(1.5)
    expect(orderNextTo(tasks, byId('A2'), 'below')).toBe(3)
    expect(orderNextTo(tasks, byId('A'), 'above')).toBe(0)
    expect(orderNextTo(tasks, byId('A'), 'below')).toBe(1.5)
  })
})

describe('linhas montadas aos poucos (E36)', () => {
  it('limites por grupo enchem os primeiros grupos primeiro', () => {
    expect(groupRowLimits([3, 5, 2], 6)).toEqual([3, 3, 0])
    expect(groupRowLimits([3, 5, 2], 100)).toEqual([3, 5, 2])
    expect(groupRowLimits([], 10)).toEqual([])
  })
})
