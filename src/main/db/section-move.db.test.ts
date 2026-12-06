import { describe, expect, it } from 'vitest'
import { undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { archiveProject } from './archive'
import { createProject } from './projects'
import { createSection, listSections, moveSection } from './sections'
import { createTask, getTask } from './tasks'

useTestDatabase()

/** Plan E25b: the section goes to another project with its tasks, one undo step. */
describe('mover seção para outro projeto (E25b)', () => {
  function setup(): { from: string; to: string; sectionId: string; parentId: string; childId: string } {
    const from = createProject({ name: 'Origem' }).id
    const to = createProject({ name: 'Destino' }).id
    createSection({ projectId: to, name: 'Já existia' })
    const sectionId = createSection({ projectId: from, name: 'Fase 1' }).id
    const parentId = createTask({ content: 'Pai', projectId: from, sectionId }).id
    const childId = createTask({ content: 'Filha', projectId: from, sectionId, parentId }).id
    return { from, to, sectionId, parentId, childId }
  }

  it('leva a seção para o fim do destino, com as tarefas e as subtarefas', () => {
    const { to, sectionId, parentId, childId } = setup()
    moveSection(sectionId, to)
    const sections = listSections().filter((section) => section.projectId === to)
    expect(sections.map((section) => section.name)).toEqual(['Já existia', 'Fase 1'])
    for (const id of [parentId, childId]) {
      expect(getTask(id)?.projectId).toBe(to)
      expect(getTask(id)?.sectionId).toBe(sectionId)
    }
    expect(getTask(childId)?.parentId).toBe(parentId)
  })

  it('um Desfazer devolve a seção e as tarefas ao projeto de origem', () => {
    const { from, sectionId, parentId, childId, to } = setup()
    moveSection(sectionId, to)
    undo()
    expect(listSections().find((section) => section.id === sectionId)?.projectId).toBe(from)
    expect(getTask(parentId)?.projectId).toBe(from)
    expect(getTask(childId)?.projectId).toBe(from)
  })

  it('recusa o mesmo projeto e um projeto arquivado', () => {
    const { from, to, sectionId } = setup()
    expect(() => moveSection(sectionId, from)).toThrow()
    archiveProject(to)
    expect(() => moveSection(sectionId, to)).toThrow()
  })
})
