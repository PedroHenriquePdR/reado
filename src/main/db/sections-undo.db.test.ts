import { describe, expect, it } from 'vitest'
import { redo, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { getSqlite } from './database'
import { createProject } from './projects'
import { createSection, deleteSection, getSection, reorderSections, updateSection } from './sections'
import { createTask, getTask } from './tasks'

useTestDatabase()

const lastAction = (): string =>
  (getSqlite().prepare('SELECT action FROM change_log WHERE undoable = 1 ORDER BY seq DESC LIMIT 1').get() as { action: string }).action

/** Plan E24a: sections enter the undo history. */
describe('desfazer de seções (E24a)', () => {
  it('criar e renomear se desfazem e refazem', () => {
    const project = createProject({ name: 'Casa' })
    const section = createSection({ projectId: project.id, name: 'Cozinha' })
    expect(lastAction()).toBe('section.create')
    undo()
    expect(getSection(section.id)).toBeNull()
    redo()
    expect(getSection(section.id)?.name).toBe('Cozinha')

    updateSection({ id: section.id, name: 'Sala' })
    expect(lastAction()).toBe('section.update')
    undo()
    expect(getSection(section.id)?.name).toBe('Cozinha')
    redo()
    expect(getSection(section.id)?.name).toBe('Sala')
  })

  it('reordenar volta a ordem num passo', () => {
    const project = createProject({ name: 'Obra' })
    const a = createSection({ projectId: project.id, name: 'A' })
    const b = createSection({ projectId: project.id, name: 'B' })
    reorderSections({ items: [{ id: a.id, sectionOrder: 2 }, { id: b.id, sectionOrder: 1 }] })
    expect(lastAction()).toBe('section.reorder')
    undo()
    expect(getSection(a.id)?.sectionOrder).toBeLessThan(getSection(b.id)?.sectionOrder ?? 0)
  })

  it('excluir leva as tarefas junto, como no original, e desfazer devolve tudo', () => {
    const project = createProject({ name: 'Viagem' })
    const section = createSection({ projectId: project.id, name: 'Malas' })
    const task = createTask({ content: 'Roupas', projectId: project.id, sectionId: section.id })
    const child = createTask({ content: 'Meias', parentId: task.id })
    const outside = createTask({ content: 'Passagem', projectId: project.id })

    deleteSection(section.id)
    expect(lastAction()).toBe('section.delete')
    expect(getSection(section.id)).toBeNull()
    expect(getTask(task.id)).toBeNull()
    expect(getTask(child.id)).toBeNull()
    expect(getTask(outside.id)).not.toBeNull()

    undo()
    expect(getSection(section.id)?.name).toBe('Malas')
    expect(getTask(task.id)?.sectionId).toBe(section.id)
    expect(getTask(child.id)?.parentId).toBe(task.id)
    redo()
    expect(getSection(section.id)).toBeNull()
    expect(getTask(task.id)).toBeNull()
  })
})
