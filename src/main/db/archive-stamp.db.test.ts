import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseTodoistJson } from '@shared/todoist-import'
import { applyTodoistImport } from '../todoist-import-core'
import { getHistoryStatus, redo, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import {
  archiveProject, archiveSection, archiveTasks, listArchive,
  restoreArchivedProject, restoreArchivedSection, restoreArchivedTasks
} from './archive'
import { buildBackup, mergeBackup, parseBackup, restoreBackup, type FileStore } from './backup-core'
import { closeDatabase, getSqlite, initDatabase } from './database'
import { createProject, listProjects } from './projects'
import { createSection } from './sections'
import { createTask, deleteTask, getTaskSnapshot } from './tasks'

// Force collisions even when the clock and the first candidate both repeat.
// Start near the end to exercise wraparound without crossing a day boundary.
vi.mock('node:crypto', async (original) => ({
  ...await original<typeof import('node:crypto')>(),
  randomInt: () => 999998
}))

useTestDatabase()
const instant = '2032-02-29T23:59:59.999Z'
const first = '2032-02-29T23:59:59.999999998Z'

function sample() {
  const project = createProject({ name: 'Casa' })
  const section = createSection({ projectId: project.id, name: 'Móveis' })
  const group = { projectId: project.id, sectionId: section.id }
  const main = createTask({ ...group, content: 'Manutenção' })
  const child = createTask({ ...group, parentId: main.id, content: 'Separada' })
  const other = createTask({ ...group, content: 'Com a seção' })
  return { project: project.id, section: section.id, main: main.id, child: child.id, other: other.id }
}

const stamp = (id: string) => {
  const at = getTaskSnapshot(id)?.archivedAt
  if (!at) throw new Error('Esperava uma tarefa arquivada')
  return at
}
const backup = () => parseBackup(JSON.stringify(buildBackup(getSqlite(), {
  appVersion: 'test', readAttachment: () => { throw Error('Anexo inesperado') }
})))
const files: FileStore = {
  attachmentsDirectory: resolve('attachments'),
  writeFile: () => { throw Error('Gravação inesperada') },
  removeFile: () => { throw Error('Remoção inesperada') }
}

describe('E167b: arquivamentos distintos no mesmo milissegundo', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(instant) })
  })
  afterEach(() => { vi.useRealTimers() })

  it('separa subtarefa, tarefa, seção e projeto e mantém os membros de cada grupo', () => {
    const { project, section, child, main, other } = sample()
    const together = createTask({ projectId: project, content: 'Com o projeto' })
    archiveTasks([child])
    archiveTasks([main])
    archiveSection(section)
    archiveProject(project)
    const marks = [child, main, other, together.id].map(stamp)
    expect(new Set(marks).size).toBe(4)
    expect(marks.map(value => new Date(value).toISOString())).toEqual(Array(4).fill(instant))
    expect(listArchive().projects[0].archivedAt).toBe(stamp(together.id))
    expect(restoreArchivedProject(project)).toEqual({ count: 1 })
    expect(listArchive().sections[0]).toMatchObject({ id: section, taskCount: 1, archivedAt: stamp(other) })
    expect(restoreArchivedSection(section)).toEqual({ count: 1 })
    expect(restoreArchivedTasks([main]).count).toBe(1)
    expect(listArchive().tasks.map(t => t.id)).toEqual([child])
    expect(stamp(child)).toBe(marks[0])
    expect(restoreArchivedTasks([child], marks[0]).count).toBe(1)
  })

  it('preserva a data real e a marca do grupo ao desfazer e refazer', () => {
    const { project, main, child } = sample()
    const t = '2032-02-29T00:00:00.001Z'
    vi.setSystemTime(new Date(t))
    archiveProject(project)
    const at = stamp(main)
    expect(new Date(at).toISOString()).toBe(t)
    expect(stamp(child)).toBe(at)
    expect(getSqlite().prepare('SELECT updated_at FROM projects WHERE id = ?').pluck().get(project)).toBe(t)
    undo()
    expect(getTaskSnapshot(main)?.archivedAt).toBeNull()
    redo()
    expect(stamp(main)).toBe(at)
    expect(restoreArchivedProject(project, at).count).toBe(3)
  })

  it('recusa excluir ou restaurar com a marca antiga após recuo e retorno do relógio', () => {
    const { main, other } = sample()
    archiveTasks([main])
    const at = stamp(main)
    restoreArchivedTasks([main], at)
    vi.setSystemTime(new Date('2031-01-01T00:00:00Z'))
    archiveTasks([other])
    vi.setSystemTime(new Date(instant))
    archiveTasks([main])
    const status = getHistoryStatus()
    expect(() => deleteTask(main, at)).toThrow(/mudou durante a edição/)
    expect(() => restoreArchivedTasks([main], at)).toThrow(/mudou durante a edição/)
    expect(getHistoryStatus()).toEqual(status)
    expect(stamp(main)).not.toBe(at)
    expect(restoreArchivedTasks([main], stamp(main)).count).toBe(2)
  })

  it('recusa uma confirmação anterior da seção ou do projeto após desfazer e arquivar outra vez', () => {
    const { project, section } = sample()
    archiveSection(section)
    const oldSection = listArchive().sections[0].archivedAt
    undo()
    archiveSection(section)
    expect(() => restoreArchivedSection(section, oldSection)).toThrow(/mudou durante a edição/)
    archiveProject(project)
    const oldProject = listArchive().projects[0].archivedAt
    undo()
    archiveProject(project)
    expect(() => restoreArchivedProject(project, oldProject)).toThrow(/mudou durante a edição/)
    expect(listProjects()).toHaveLength(0)
  })

  it('importa seções em uma consulta de marcas, com grupos e tarefas independentes', () => {
    const keys = ['a', 'b', 'c', 'd']
    const data = parseTodoistJson(JSON.stringify({
      projects: [{ id: 'p', name: 'Contas' }],
      sections: keys.map(id => ({ id, name: id, project_id: 'p', is_archived: true })),
      items: keys.map(key => ({ id: 't' + key, content: key, project_id: 'p', section_id: key }))
    }))
    const queries = vi.spyOn(getSqlite(), 'prepare')
    let lookups: number
    try {
      expect(applyTodoistImport(data)).toMatchObject({ sections: 4, tasks: 4 })
      lookups = queries.mock.calls.filter(([sql]) => sql.includes('archived_at BETWEEN')).length
    } finally {
      queries.mockRestore()
    }
    const sections = listArchive().sections
    expect(sections).toHaveLength(4)
    expect(new Set(sections.map(s => s.archivedAt)).size).toBe(4)
    expect(sections.every(s => s.taskCount === 1 && new Date(s.archivedAt).toISOString() === instant)).toBe(true)
    undo()
    expect(listArchive().sections).toHaveLength(0)
    redo()
    expect(listArchive().sections).toEqual(sections)
    const [one, ...rest] = sections
    expect(restoreArchivedSection(one.id, one.archivedAt)).toEqual({ count: 1 })
    expect(applyTodoistImport(data)).toMatchObject({ sections: 0, tasks: 0 })
    expect(listArchive().sections).toEqual(rest)
    expect(lookups).toBe(1)
  })

  for (const kind of ['tasks', 'sections', 'projects'] as const) {
    it('evita uma marca ocupada em ' + kind + ' antes da primeira leitura do arquivo', () => {
      const { project, section, child, other } = sample()
      const id = kind === 'tasks' ? child : kind === 'sections' ? section : project
      getSqlite().prepare('UPDATE ' + kind + ' SET archived_at = ? WHERE id = ?').run(first, id)
      const separate = createTask({ content: 'Sem projeto' })
      archiveTasks([separate.id])
      expect(stamp(separate.id)).toBe('2032-02-29T23:59:59.999999999Z')
      expect(getSqlite().prepare('SELECT archived_at FROM ' + kind + ' WHERE id = ?').pluck().get(id)).toBe(first)
      expect(getTaskSnapshot(other)?.archivedAt).toBeNull()
    })
  }

  it('uma cópia ativa não libera uma marca importada já exibida em outra janela', () => {
    const { other } = sample()
    const active = backup()
    getSqlite().prepare('UPDATE tasks SET archived_at = ? WHERE id = ?').run(first, other)
    const prior = listArchive().tasks[0].archivedAt
    expect(prior).toBe(first)
    restoreBackup(getSqlite(), active, files)
    expect(getTaskSnapshot(other)?.archivedAt).toBeNull()
    archiveTasks([other])
    expect(stamp(other)).not.toBe(prior)
    expect(() => deleteTask(other, prior)).toThrow(/mudou durante a edição/)
  })

  it('restaura dados antigos com milissegundos sem juntá-los a ações novas', () => {
    const { project, other } = sample()
    getSqlite().prepare('UPDATE tasks SET archived_at = ? WHERE id = ?').run(instant, other)
    archiveProject(project)
    expect(restoreArchivedProject(project).count).toBe(2)
    expect(stamp(other)).toBe(instant)
    expect(restoreArchivedTasks([other], instant).count).toBe(1)
  })

  for (const mode of ['restaurar', 'mesclar']) {
    it('mantém os grupos depois de ' + mode + ' a cópia em outro banco', () => {
      const { project, main, child, other } = sample()
      archiveTasks([child])
      archiveProject(project)
      const separate = stamp(child)
      const group = stamp(main)
      const saved = backup()
      closeDatabase()
      initDatabase(':memory:')
      if (mode === 'restaurar') restoreBackup(getSqlite(), saved, files)
      else mergeBackup(getSqlite(), saved, files)
      expect(stamp(child)).toBe(separate)
      expect(stamp(main)).toBe(group)
      expect(stamp(other)).toBe(group)
      expect(restoreArchivedProject(project, group).count).toBe(2)
      expect(listProjects().map(item => item.id)).toEqual([project])
      expect(stamp(child)).toBe(separate)
    })
  }
})
