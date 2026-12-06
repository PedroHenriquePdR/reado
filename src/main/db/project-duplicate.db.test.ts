import { describe, expect, it } from 'vitest'
import { undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { archiveSection } from './archive'
import { createComment, listComments } from './comments'
import { duplicateProject } from './project-duplicate'
import { createProject, listProjects, updateProject } from './projects'
import { createReminder, listReminders } from './reminders'
import { createSection, listSections } from './sections'
import { getSettings, updateSettings } from './settings'
import { createTask, listTasks, toggleTask } from './tasks'

useTestDatabase()

/** Plan E25c: "Cópia de <nome>", right below, with the active content only. */
describe('duplicar projeto (E25c)', () => {
  function setup(): { projectId: string } {
    const project = createProject({ name: 'Obra', color: 'blue', viewStyle: 'board' })
    createProject({ name: 'Depois' })
    updateProject({ id: project.id, isFavorite: true })
    createProject({ name: 'Sub', parentId: project.id })
    const fase = createSection({ projectId: project.id, name: 'Fase' })
    const velha = createSection({ projectId: project.id, name: 'Velha' })
    createTask({ content: 'Na velha', projectId: project.id, sectionId: velha.id })
    archiveSection(velha.id)
    const parent = createTask({
      content: 'Sapatas',
      projectId: project.id,
      sectionId: fase.id,
      priority: 1,
      dueDate: '2026-12-20',
      deadline: '2026-12-24',
      labelNames: ['obra']
    })
    createTask({ content: 'Armadura', projectId: project.id, sectionId: fase.id, parentId: parent.id })
    const done = createTask({ content: 'Feita', projectId: project.id })
    toggleTask({ id: done.id, completed: true })
    createComment({ taskId: parent.id, content: 'Comentário' })
    createReminder({ taskId: parent.id, remindAt: '2026-12-20T10:00:00.000Z' })
    updateSettings({ viewOptions: { [`project:${project.id}`]: { ...getSettings().viewOptions[`project:${project.id}`], sortBy: 'priority' } as never } })
    return { projectId: project.id }
  }

  it('cria a cópia logo abaixo, com seções e tarefas ativas, sem o que não vai junto', () => {
    const { projectId } = setup()
    const copy = duplicateProject(projectId)

    expect(copy.name).toBe('Cópia de Obra')
    expect(copy.color).toBe('blue')
    expect(copy.viewStyle).toBe('board')
    expect(copy.isFavorite).toBe(false)
    expect(copy.parentId).toBeNull()
    const roots = listProjects().filter((project) => project.parentId === null).map((project) => project.name)
    expect(roots.indexOf('Cópia de Obra')).toBe(roots.indexOf('Obra') + 1)
    expect(listProjects().filter((project) => project.parentId === copy.id)).toHaveLength(0)

    expect(listSections().filter((section) => section.projectId === copy.id).map((section) => section.name)).toEqual(['Fase'])
    const tasks = listTasks().filter((task) => task.projectId === copy.id)
    expect(tasks.map((task) => task.content).sort()).toEqual(['Armadura', 'Sapatas'])
    const sapatas = tasks.find((task) => task.content === 'Sapatas')!
    expect(sapatas).toMatchObject({ priority: 1, dueDate: '2026-12-20', deadline: '2026-12-24' })
    expect(sapatas.labelIds).toHaveLength(1)
    expect(tasks.find((task) => task.content === 'Armadura')?.parentId).toBe(sapatas.id)
    expect(listComments(sapatas.id)).toHaveLength(0)
    expect(listReminders(sapatas.id)).toHaveLength(0)
    expect(getSettings().viewOptions[`project:${copy.id}`]?.sortBy).toBe('priority')
  })

  it('um Desfazer remove a cópia inteira', () => {
    const { projectId } = setup()
    const copy = duplicateProject(projectId)
    undo()
    expect(listProjects().some((project) => project.id === copy.id)).toBe(false)
    expect(listTasks().some((task) => task.projectId === copy.id)).toBe(false)
    expect(listSections().some((section) => section.projectId === copy.id)).toBe(false)
  })
})
