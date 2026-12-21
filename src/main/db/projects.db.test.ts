import { afterEach, describe, expect, it, vi } from 'vitest'
import { isAppError } from '@shared/errors'
import { redo, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { archiveProject, archiveTasks, restoreArchivedProject } from './archive'
import {
  createProject,
  deleteProject,
  getProject,
  listArchivedProjects,
  listProjects,
  reorderProjects,
  updateProject
} from './projects'
import { createSection } from './sections'
import { createTask, getTask, getTaskSnapshot } from './tasks'

useTestDatabase()

function errorCode(run: () => unknown): string | null {
  try {
    run()
    return null
  } catch (error) {
    return isAppError(error) ? error.code : 'other'
  }
}

/** Casa › Cozinha › Armários, mais Trabalho na raiz. */
function seedTree(): Record<'casa' | 'cozinha' | 'armarios' | 'trabalho', string> {
  const casa = createProject({ name: 'Casa' })
  const cozinha = createProject({ name: 'Cozinha', parentId: casa.id })
  const armarios = createProject({ name: 'Armários', parentId: cozinha.id })
  const trabalho = createProject({ name: 'Trabalho' })
  return { casa: casa.id, cozinha: cozinha.id, armarios: armarios.id, trabalho: trabalho.id }
}

const activeIds = (): string[] => listProjects().map((project) => project.id)

describe('subprojetos: criar e mover (E16b)', () => {
  it('cria subprojetos até a raiz + 3 níveis e recusa o 5º (decisão 19)', () => {
    const tree = seedTree()
    expect(getProject(tree.armarios)?.parentId).toBe(tree.cozinha)
    const gaveta = createProject({ name: 'Gaveta', parentId: tree.armarios })
    expect(getProject(gaveta.id)?.parentId).toBe(tree.armarios)
    expect(errorCode(() => createProject({ name: 'Talher', parentId: gaveta.id }))).toBe('project.tooDeep')
    expect(errorCode(() => createProject({ name: 'X', parentId: 'nao-existe' }))).toBe(
      'project.parentNotFound'
    )
  })

  it('recusa ciclo e subárvore que passaria da raiz + 3 níveis', () => {
    const tree = seedTree()
    expect(errorCode(() => updateProject({ id: tree.casa, parentId: tree.armarios }))).toBe(
      'project.cycle'
    )
    // Casa › Cozinha › Armários › Gaveta has 4 levels: under Trabalho it would be 5.
    createProject({ name: 'Gaveta', parentId: tree.armarios })
    expect(errorCode(() => updateProject({ id: tree.casa, parentId: tree.trabalho }))).toBe(
      'project.tooDeep'
    )
    expect(getProject(tree.casa)?.parentId).toBeNull()
  })

  it('não aceita pai arquivado', () => {
    const tree = seedTree()
    archiveProject(tree.trabalho)
    expect(errorCode(() => updateProject({ id: tree.armarios, parentId: tree.trabalho }))).toBe(
      'project.parentNotFound'
    )
  })

  it('mover para outro pai é um passo de desfazer com o rótulo "Mover projeto"', () => {
    const tree = seedTree()
    updateProject({ id: tree.cozinha, parentId: tree.trabalho })
    expect(getProject(tree.cozinha)?.parentId).toBe(tree.trabalho)

    expect(undo()).toMatchObject({ performed: true, action: 'project.move' })
    expect(getProject(tree.cozinha)?.parentId).toBe(tree.casa)
    redo()
    expect(getProject(tree.cozinha)?.parentId).toBe(tree.trabalho)
  })

  it('mover para a raiz (parentId null)', () => {
    const tree = seedTree()
    updateProject({ id: tree.armarios, parentId: null })
    expect(getProject(tree.armarios)?.parentId).toBeNull()
  })

  it('reordenar pode trocar o pai, validando a árvore final antes de gravar', () => {
    const tree = seedTree()
    reorderProjects({
      items: [
        { id: tree.trabalho, childOrder: 0, parentId: tree.casa },
        { id: tree.cozinha, childOrder: 1 }
      ]
    })
    expect(getProject(tree.trabalho)).toMatchObject({ parentId: tree.casa, childOrder: 0 })

    expect(
      errorCode(() =>
        reorderProjects({ items: [{ id: tree.casa, childOrder: 0, parentId: tree.cozinha }] })
      )
    ).toBe('project.cycle')
    // Nada foi gravado pela tentativa recusada.
    expect(getProject(tree.casa)?.parentId).toBeNull()

    undo()
    expect(getProject(tree.trabalho)?.parentId).toBeNull()
  })
})

describe('subprojetos: excluir, arquivar e restaurar em cascata (E16c)', () => {
  afterEach(() => { vi.useRealTimers() })

  it('excluir leva os subprojetos, seções e tarefas; um desfazer traz tudo', () => {
    const tree = seedTree()
    const section = createSection({ projectId: tree.armarios, name: 'Pratos' })
    const task = createTask({ content: 'Lavar', projectId: tree.armarios, sectionId: section.id })

    deleteProject(tree.casa)
    expect(activeIds()).toEqual([tree.trabalho])
    expect(getTask(task.id)).toBeNull()

    undo()
    expect(activeIds().sort()).toEqual(Object.values(tree).sort())
    expect(getTask(task.id)).toMatchObject({ projectId: tree.armarios, sectionId: section.id })

    redo()
    expect(activeIds()).toEqual([tree.trabalho])
  })

  it('arquivar leva os subprojetos ativos e as tarefas deles com a mesma data', () => {
    const tree = seedTree()
    const task = createTask({ content: 'Comprar potes', projectId: tree.armarios })

    expect(archiveProject(tree.casa)).toEqual({ count: 1 })
    expect(activeIds()).toEqual([tree.trabalho])
    const archived = listArchivedProjects()
    expect(new Set(archived.map((project) => project.archivedAt)).size).toBe(1)
    expect(getTaskSnapshot(task.id)?.archivedAt).toBe(archived[0].archivedAt)

    undo()
    expect(activeIds()).toHaveLength(4)
    expect(getTaskSnapshot(task.id)?.archivedAt).toBeNull()
  })

  it('restaurar traz só o que foi arquivado junto', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2032-02-29T23:59:59.999Z') })
    const tree = seedTree()
    const solta = createTask({ content: 'Arquivada antes', projectId: tree.cozinha })
    archiveTasks([solta.id])
    archiveProject(tree.armarios)
    archiveProject(tree.casa) // leva Casa e Cozinha; Armários já estava arquivado

    restoreArchivedProject(tree.casa)
    expect(activeIds().sort()).toEqual([tree.casa, tree.cozinha, tree.trabalho].sort())
    expect(getTaskSnapshot(solta.id)?.archivedAt).not.toBeNull()
    expect(listArchivedProjects().map((project) => project.id)).toEqual([tree.armarios])
  })

  it('subprojeto restaurado com o pai ainda arquivado volta na raiz', () => {
    const tree = seedTree()
    archiveProject(tree.armarios)
    archiveProject(tree.casa)

    restoreArchivedProject(tree.armarios)
    expect(getProject(tree.armarios)).toMatchObject({ parentId: null })
    expect(activeIds()).toContain(tree.armarios)

    undo()
    expect(getProject(tree.armarios)?.parentId).toBe(tree.cozinha)
    expect(activeIds()).not.toContain(tree.armarios)
  })
})

describe('descrição do projeto (E55)', () => {
  it('grava, edita com desfazer e refazer, sobrevive a excluir e desfazer, e vai para a cópia', async () => {
    const project = createProject({ name: 'Com descrição' })
    expect(project.description).toBe('')
    expect(updateProject({ id: project.id, description: '  Metas do trimestre  ' }).description).toBe('Metas do trimestre')
    expect(undo()).toMatchObject({ performed: true, action: 'project.update' })
    expect(getProject(project.id)?.description).toBe('')
    redo()
    expect(getProject(project.id)?.description).toBe('Metas do trimestre')
    deleteProject(project.id)
    undo()
    expect(getProject(project.id)?.description).toBe('Metas do trimestre')
    const { duplicateProject } = await import('./project-duplicate')
    const copy = duplicateProject(project.id)
    expect(getProject(copy.id)?.description).toBe('Metas do trimestre')
  })
})

describe('projeto acima ou abaixo (E58)', () => {
  it('cria na posição pedida entre os irmãos, num passo de desfazer', () => {
    const a = createProject({ name: 'A' })
    const c = createProject({ name: 'C' })
    const b = createProject({ name: 'B', childOrder: (a.childOrder + c.childOrder) / 2 })
    expect(listProjects().map((project) => project.name)).toEqual(['A', 'B', 'C'])
    expect(undo()).toMatchObject({ performed: true, action: 'project.create' })
    expect(getProject(b.id)).toBeNull()
  })
})
