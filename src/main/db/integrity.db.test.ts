import { afterEach, describe, expect, it, vi } from 'vitest'
import { undo, redo } from '../history'
import { useTestDatabase } from '../testing/database'
import {
  archiveProject,
  archiveTasks,
  restoreArchivedProject,
  restoreArchivedTasks
} from './archive'
import { getSqlite } from './database'
import { createLabel, getLabel, reorderLabels, updateLabel } from './labels'
import { createProject } from './projects'
import { createSection } from './sections'
import {
  collectTaskSnapshots,
  createTask,
  deleteTask,
  getTask,
  listTasks,
  updateTask
} from './tasks'

useTestDatabase()

afterEach(() => {
  vi.useRealTimers()
})

/** Moves the clock so consecutive operations get distinct timestamps. */
function at(iso: string): void {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(iso))
}

describe('desfazer etiqueta preserva vínculos (E29.1)', () => {
  it('editar, favoritar e reordenar e depois desfazer/refazer mantém a etiqueta na tarefa', () => {
    const casa = createLabel({ name: 'casa' })
    const outra = createLabel({ name: 'outra' })
    const task = createTask({ content: 'Lavar louça', labelIds: [casa.id] })

    updateLabel({ id: casa.id, name: 'lar' })
    expect(undo().performed).toBe(true)
    expect(getLabel(casa.id)?.name).toBe('casa')
    expect(getTask(task.id)?.labelIds).toEqual([casa.id])
    expect(redo().performed).toBe(true)
    expect(getLabel(casa.id)?.name).toBe('lar')
    expect(getTask(task.id)?.labelIds).toEqual([casa.id])

    updateLabel({ id: casa.id, isFavorite: true })
    undo()
    expect(getTask(task.id)?.labelIds).toEqual([casa.id])

    reorderLabels({
      items: [
        { id: outra.id, labelOrder: 1 },
        { id: casa.id, labelOrder: 2 }
      ]
    })
    undo()
    expect(getTask(task.id)?.labelIds).toEqual([casa.id])
  })
})

describe('ciclos de subtarefas (E29.2)', () => {
  it('recusa tornar uma tarefa subtarefa de uma descendente', () => {
    const parent = createTask({ content: 'Pai' })
    const child = createTask({ content: 'Filha', parentId: parent.id })
    const grandchild = createTask({ content: 'Neta', parentId: child.id })
    expect(() => updateTask({ id: parent.id, parentId: grandchild.id })).toThrow(/subtarefas/)
    expect(() => updateTask({ id: parent.id, parentId: parent.id })).toThrow()
    expect(getTask(parent.id)?.parentId).toBeNull()
  })

  it('consultas recursivas terminam diante de um ciclo já gravado', () => {
    const a = createTask({ content: 'A' })
    const b = createTask({ content: 'B', parentId: a.id })
    getSqlite().prepare('UPDATE tasks SET parent_id = ? WHERE id = ?').run(b.id, a.id)

    expect(collectTaskSnapshots(a.id).map((snapshot) => snapshot.id).sort()).toEqual(
      [a.id, b.id].sort()
    )
    deleteTask(a.id)
    expect(getTask(a.id)).toBeNull()
    expect(getTask(b.id)).toBeNull()
  })
})

describe('prioridade padrão (E29.3)', () => {
  it('tarefa sem prioridade explícita nasce P4', () => {
    expect(createTask({ content: 'Sem prioridade' }).priority).toBe(4)
    expect(createTask({ content: 'Urgente', priority: 1 }).priority).toBe(1)
  })
})

describe('restauração de arquivados (E29.5–6)', () => {
  it('restaurar projeto traz só as tarefas arquivadas junto com ele', () => {
    const project = createProject({ name: 'Projeto' })
    const before = createTask({ content: 'Arquivada antes', projectId: project.id })
    const together = createTask({ content: 'Arquivada junto', projectId: project.id })

    at('2026-12-04T10:00:00.000Z')
    archiveTasks([before.id])
    at('2026-12-04T11:00:00.000Z')
    archiveProject(project.id)
    at('2026-12-04T12:00:00.000Z')
    restoreArchivedProject(project.id)

    const active = listTasks().map((task) => task.id)
    expect(active).toContain(together.id)
    expect(active).not.toContain(before.id)
  })

  it('restaurar tarefa traz só as subtarefas arquivadas junto com ela', () => {
    const parent = createTask({ content: 'Pai' })
    const alone = createTask({ content: 'Arquivada sozinha', parentId: parent.id })
    const together = createTask({ content: 'Arquivada junto', parentId: parent.id })

    at('2026-12-04T10:00:00.000Z')
    archiveTasks([alone.id])
    at('2026-12-04T11:00:00.000Z')
    archiveTasks([parent.id])
    at('2026-12-04T12:00:00.000Z')
    restoreArchivedTasks([parent.id])

    const active = listTasks().map((task) => task.id)
    expect(active).toEqual(expect.arrayContaining([parent.id, together.id]))
    expect(active).not.toContain(alone.id)
  })

  it('tarefa restaurada de projeto arquivado vai para a Caixa de entrada', () => {
    const project = createProject({ name: 'Arquivado' })
    const task = createTask({ content: 'Volta sozinha', projectId: project.id })
    archiveProject(project.id)

    const result = restoreArchivedTasks([task.id])
    expect(result).toEqual({ count: 1, movedToInbox: 1 })
    expect(getTask(task.id)?.projectId).toBeNull()
  })
})

describe('contêiner morto no undo (E29.7)', () => {
  it('desfazer edição de tarefa cuja seção foi excluída tira a tarefa da seção', () => {
    const project = createProject({ name: 'Seções' })
    const doomed = createSection({ projectId: project.id, name: 'Some' })
    createSection({ projectId: project.id, name: 'Fica' })
    const task = createTask({ content: 'Original', projectId: project.id, sectionId: doomed.id })

    updateTask({ id: task.id, content: 'Editada' })
    // The section dies outside the history (deleting it is undoable since
    // E24a and takes its tasks along).
    getSqlite().prepare("UPDATE sections SET deleted_at = 'x' WHERE id = ?").run(doomed.id)
    expect(undo().performed).toBe(true)

    const restored = getTask(task.id)
    expect(restored?.content).toBe('Original')
    expect(restored?.sectionId).toBeNull()
    expect(restored?.projectId).toBe(project.id)
  })
})
