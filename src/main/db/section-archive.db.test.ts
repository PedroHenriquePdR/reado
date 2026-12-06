import Database from 'better-sqlite3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { archiveSection, archiveTasks, listArchive, restoreArchivedSection, restoreArchivedTasks } from './archive'
import { applyMigrations } from './database'
import { createProject } from './projects'
import { createSection, listSections } from './sections'
import { createTask, getTask, listTasks } from './tasks'

useTestDatabase()

function setup(): { sectionId: string; parentId: string; childId: string; loneId: string } {
  const project = createProject({ name: 'Obra' })
  const section = createSection({ projectId: project.id, name: 'Fundação' })
  const parent = createTask({ content: 'Sapatas', projectId: project.id, sectionId: section.id })
  const child = createTask({ content: 'Armadura', projectId: project.id, sectionId: section.id, parentId: parent.id })
  const lone = createTask({ content: 'Escavar', projectId: project.id, sectionId: section.id })
  return { sectionId: section.id, parentId: parent.id, childId: child.id, loneId: lone.id }
}

/** Plan E25a, decision 22: the section's active tasks go and come back with it. */
describe('arquivar seção (E25a)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('arquiva a seção com as tarefas ativas, no mesmo horário', () => {
    const { sectionId, parentId, childId, loneId } = setup()
    expect(archiveSection(sectionId)).toEqual({ count: 3 })

    expect(listSections().some((section) => section.id === sectionId)).toBe(false)
    expect(listTasks().some((task) => [parentId, childId, loneId].includes(task.id))).toBe(false)
    const archive = listArchive()
    const archived = archive.sections.find((section) => section.id === sectionId)
    expect(archived?.name).toBe('Fundação')
    expect(archived?.taskCount).toBe(3)
    expect(getTask(parentId)?.archivedAt ?? archive.tasks.find((task) => task.id === parentId)?.archivedAt).toBe(
      archived?.archivedAt
    )
  })

  it('desarquivar traz só as tarefas que foram junto', () => {
    const { sectionId, parentId, childId, loneId } = setup()
    // Archived on its own, a minute before: stays archived.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-06T10:00:00Z'))
    archiveTasks([loneId])
    vi.setSystemTime(new Date('2026-12-06T10:01:00Z'))
    archiveSection(sectionId)
    expect(restoreArchivedSection(sectionId)).toEqual({ count: 2 })

    expect(listSections().some((section) => section.id === sectionId)).toBe(true)
    const active = listTasks().map((task) => task.id)
    expect(active).toEqual(expect.arrayContaining([parentId, childId]))
    expect(active).not.toContain(loneId)
    expect(listArchive().sections).toHaveLength(0)
  })

  it('um Desfazer devolve a seção e as tarefas', () => {
    const { sectionId, parentId } = setup()
    archiveSection(sectionId)
    undo()
    expect(listSections().some((section) => section.id === sectionId)).toBe(true)
    expect(listTasks().some((task) => task.id === parentId)).toBe(true)
  })

  it('restaurar só uma tarefa da seção arquivada a traz para fora da seção', () => {
    const { sectionId, loneId } = setup()
    archiveSection(sectionId)
    restoreArchivedTasks([loneId])
    const task = listTasks().find((item) => item.id === loneId)
    expect(task?.sectionId).toBeNull()
    expect(listArchive().sections.find((section) => section.id === sectionId)?.taskCount).toBe(2)
  })

  it('a migração v17 acrescenta archived_at vazio às seções antigas', () => {
    const legacy = new Database(':memory:')
    applyMigrations(legacy, ':memory:', 16)
    legacy.pragma('foreign_keys = OFF')
    legacy
      .prepare("INSERT INTO sections (id, project_id, name, created_at, updated_at) VALUES ('s', 'p', 'S', 'x', 'x')")
      .run()
    applyMigrations(legacy, ':memory:')
    expect(legacy.prepare("SELECT archived_at FROM sections WHERE id = 's'").get()).toEqual({ archived_at: null })
    legacy.close()
  })
})
