import { describe, expect, it } from 'vitest'
import { undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { createProject } from './projects'
import { createSection, duplicateSection, listSections } from './sections'
import { createTask, listTasks, toggleTask } from './tasks'

useTestDatabase()

/** Plan E25d: "Cópia de <nome>" right below, with the active tasks. */
describe('duplicar seção (E25d)', () => {
  it('cria a cópia logo abaixo, com as tarefas ativas e as subtarefas', () => {
    const projectId = createProject({ name: 'Obra' }).id
    const fase = createSection({ projectId, name: 'Fase' })
    createSection({ projectId, name: 'Depois' })
    const parent = createTask({ content: 'Pai', projectId, sectionId: fase.id, priority: 2 })
    createTask({ content: 'Filha', projectId, sectionId: fase.id, parentId: parent.id })
    const done = createTask({ content: 'Feita', projectId, sectionId: fase.id })
    toggleTask({ id: done.id, completed: true })

    const copy = duplicateSection(fase.id)
    expect(copy.name).toBe('Cópia de Fase')
    expect(listSections().filter((section) => section.projectId === projectId).map((section) => section.name)).toEqual([
      'Fase',
      'Cópia de Fase',
      'Depois'
    ])
    const tasks = listTasks().filter((task) => task.sectionId === copy.id)
    expect(tasks.map((task) => task.content).sort()).toEqual(['Filha', 'Pai'])
    const copiedParent = tasks.find((task) => task.content === 'Pai')!
    expect(copiedParent.priority).toBe(2)
    expect(tasks.find((task) => task.content === 'Filha')?.parentId).toBe(copiedParent.id)
  })

  it('um Desfazer remove a cópia e as tarefas dela', () => {
    const projectId = createProject({ name: 'Obra' }).id
    const fase = createSection({ projectId, name: 'Fase' })
    createTask({ content: 'Pai', projectId, sectionId: fase.id })
    const copy = duplicateSection(fase.id)
    undo()
    expect(listSections().some((section) => section.id === copy.id)).toBe(false)
    expect(listTasks().some((task) => task.sectionId === copy.id)).toBe(false)
  })
})
