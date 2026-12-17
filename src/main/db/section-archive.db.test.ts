import Database from 'better-sqlite3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getHistoryStatus, redo, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { archiveProject, restoreArchivedProject, archiveSection, archiveTasks, listArchive, restoreArchivedSection, restoreArchivedTasks } from './archive'
import { applyMigrations, getSqlite } from './database'
import { createProject } from './projects'
import { createSection, listSections } from './sections'
import { createTask, deleteTask, getTask, getTaskSnapshot, listTasks } from './tasks'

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

describe('E152: confirmação antiga no arquivo', () => {
  afterEach(() => { vi.useRealTimers() })

  it('não exclui o que outra janela já restaurou', () => {
    const { parentId, childId } = setup()
    archiveTasks([parentId])
    const { archivedAt } = listArchive().tasks[0]
    restoreArchivedTasks([parentId])
    expect(() => deleteTask(parentId, archivedAt)).toThrow(/mudou durante a edição/)
    expect(listTasks().map(item => item.id)).toEqual(expect.arrayContaining([parentId, childId]))
    undo()
    expect(listArchive().tasks).toHaveLength(2)
  })

  it('não trata outro arquivamento como o confirmado nem apaga a partir de uma lista ativa antiga', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2032-02-29T11:00:00Z'))
    const { parentId } = setup()
    archiveTasks([parentId])
    const { archivedAt } = listArchive().tasks[0]
    restoreArchivedTasks([parentId])
    vi.advanceTimersByTime(6_000)
    archiveTasks([parentId])
    expect(() => deleteTask(parentId, archivedAt)).toThrow(/mudou durante a edição/)
    expect(() => deleteTask(parentId, null)).toThrow(/mudou durante a edição/)
    expect(() => restoreArchivedTasks([parentId], archivedAt)).toThrow(/mudou durante a edição/)
    deleteTask(parentId, listArchive().tasks[0].archivedAt)
    expect(listArchive().tasks).toHaveLength(0)
    undo()
    expect(listArchive().tasks).toHaveLength(2)
  })

  it('restaurar uma subtarefa por conta própria a protege da exclusão do pai arquivado', () => {
    const { parentId, childId } = setup()
    const leaf = createTask({ content: 'Desenho', parentId: childId })
    archiveTasks([parentId])
    const { archivedAt } = listArchive().tasks[0]
    expect(restoreArchivedTasks([childId], archivedAt)).toEqual({ count: 2, movedToInbox: 0 })
    deleteTask(parentId, archivedAt)
    expect(listTasks().map(task => task.id)).toEqual(expect.arrayContaining([childId, leaf.id]))
    expect(getTask(childId)?.parentId).toBeNull()
    expect(getTask(leaf.id)?.parentId).toBe(childId)
    undo()
    expect(listArchive().tasks.map(task => task.id)).toEqual([parentId])
    undo()
    expect(listArchive().tasks).toHaveLength(3)
    expect(getTask(childId)?.parentId).toBe(parentId)
    redo()
    expect(getTask(childId)?.parentId).toBeNull()
    redo()
    expect(getTask(leaf.id)?.parentId).toBe(childId)
    expect(getTask(parentId)).toBeNull()
  })

  it('protege uma subtarefa já ativa de um arquivo antigo com o pai ainda arquivado', () => {
    const { parentId, childId } = setup()
    archiveTasks([parentId])
    const { archivedAt } = listArchive().tasks[0]
    getSqlite().prepare('UPDATE tasks SET archived_at = NULL WHERE id = ?').run(childId)
    expect(() => deleteTask(parentId, archivedAt)).toThrow(/mudou durante a edição/)
    expect(listArchive().tasks.map(task => task.id)).toEqual([parentId])
    expect(listTasks().map(task => task.id)).toContain(childId)
    restoreArchivedTasks([parentId], archivedAt)
    expect(getTask(childId)?.parentId).toBe(parentId)
  })

  it('ao restaurar filha com pai ativo, preserva o vínculo e o mesmo destino', () => {
    const { parentId, childId, sectionId } = setup()
    archiveTasks([childId])
    restoreArchivedTasks([childId], listArchive().tasks[0].archivedAt)
    expect(getTask(childId)).toMatchObject({ parentId, sectionId })
  })

  it('não restaura nem registra Desfazer para uma tarefa excluída após arquivar', () => {
    const { parentId } = setup()
    archiveTasks([parentId])
    const { archivedAt } = listArchive().tasks[0]
    deleteTask(parentId, archivedAt)
    const history = getHistoryStatus()
    expect(() => restoreArchivedTasks([parentId], archivedAt)).toThrow(/mudou durante a edição/)
    expect(restoreArchivedTasks([parentId])).toEqual({ count: 0, movedToInbox: 0 })
    expect(getHistoryStatus()).toEqual(history)
    expect(getTaskSnapshot(parentId)?.archivedAt).toBe(archivedAt)
    undo()
    expect(listArchive().tasks).toHaveLength(2)
  })

  it('restaura o pai sem tocar na subtarefa já excluída', () => {
    const { parentId, childId } = setup()
    archiveTasks([parentId])
    const { archivedAt } = listArchive().tasks[0]
    deleteTask(childId, archivedAt)
    const before = getTaskSnapshot(childId)
    expect(restoreArchivedTasks([parentId], archivedAt)).toEqual({ count: 1, movedToInbox: 0 })
    expect(getTaskSnapshot(childId)).toEqual(before)
    expect(getTaskSnapshot(parentId)?.archivedAt).toBeNull()
    undo()
    expect(listArchive().tasks.map(item => item.id)).toEqual([parentId])
    undo()
    expect(listArchive().tasks).toHaveLength(2)
  })

  it('uma ação antiga não arquiva a seção de um projeto que já saiu da lista', () => {
    const { parentId, sectionId } = setup()
    const projectId = getTask(parentId)!.projectId!
    archiveProject(projectId)
    const history = getHistoryStatus()
    expect(() => archiveSection(sectionId)).toThrow()
    expect(getHistoryStatus()).toEqual(history)
    restoreArchivedProject(projectId)
    expect(listSections().find(item => item.id === sectionId)).toBeDefined()
  })

  it('não restaura uma seção depois que outra janela arquiva seu projeto', () => {
    const { parentId, sectionId } = setup()
    archiveSection(sectionId)
    const { archivedAt, projectId } = listArchive().sections[0]
    archiveProject(projectId)
    expect(listArchive().sections).toHaveLength(0)
    const history = getHistoryStatus()
    expect(() => restoreArchivedSection(sectionId, archivedAt)).toThrow()
    expect(getHistoryStatus()).toEqual(history)
    expect(getTaskSnapshot(parentId)?.archivedAt).toBe(archivedAt)
    restoreArchivedProject(projectId)
    expect(listArchive().sections[0]).toMatchObject({ id: sectionId, archivedAt })
    expect(restoreArchivedSection(sectionId, archivedAt)).toEqual({ count: 3 })
  })

  it('confere o arquivamento antes de restaurar uma seção ou um projeto', () => {
    const { sectionId } = setup()
    archiveSection(sectionId)
    const section = listArchive().sections[0]
    const stale = '2010-01-01T00:00:00.000Z'
    expect(() => restoreArchivedSection(sectionId, stale)).toThrow()
    restoreArchivedSection(sectionId, section.archivedAt)
    archiveProject(section.projectId)
    expect(() => restoreArchivedProject(section.projectId, stale)).toThrow()
    expect(listArchive().projects).toHaveLength(1)
    restoreArchivedProject(section.projectId, listArchive().projects[0].archivedAt)
    expect(listArchive().projects).toHaveLength(0)
  })
})
