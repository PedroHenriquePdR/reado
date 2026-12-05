import { describe, expect, it } from 'vitest'
import { isAppError } from '@shared/errors'
import { getHistoryStatus, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { archiveTasks } from './archive'
import { getSqlite } from './database'
import { createProject } from './projects'
import { createSection } from './sections'
import { bulkTasks, createTask, deleteTask, getTask, moveTasks, updateTask } from './tasks'

useTestDatabase()

function journalSize(): number {
  return (getSqlite().prepare('SELECT COUNT(*) AS n FROM change_log').get() as { n: number }).n
}

function errorCode(run: () => unknown): string | null {
  try {
    run()
    return null
  } catch (error) {
    return isAppError(error) ? error.code : 'other'
  }
}

describe('subtarefas: onde ficam (E14)', () => {
  it('uma subtarefa nova fica no projeto e na seção da tarefa-mãe', () => {
    const work = createProject({ name: 'Trabalho' })
    const section = createSection({ projectId: work.id, name: 'Semana' })
    const parent = createTask({ content: 'Relatório', projectId: work.id, sectionId: section.id })
    const child = createTask({ content: 'Gráficos', parentId: parent.id, projectId: null })
    expect(child).toMatchObject({ parentId: parent.id, projectId: work.id, sectionId: section.id })
  })

  it('mudar o projeto da tarefa leva as subtarefas; o desfazer traz tudo de volta', () => {
    const home = createProject({ name: 'Casa' })
    const parent = createTask({ content: 'Mudança' })
    const child = createTask({ content: 'Caixas', parentId: parent.id })
    const grandchild = createTask({ content: 'Fita', parentId: child.id })

    updateTask({ id: parent.id, projectId: home.id })
    expect([child, grandchild].map((task) => getTask(task.id)?.projectId)).toEqual([home.id, home.id])

    undo()
    expect([parent, child, grandchild].map((task) => getTask(task.id)?.projectId)).toEqual([
      null,
      null,
      null
    ])
  })

  it('subtarefa movida para outro projeto vira tarefa principal', () => {
    const other = createProject({ name: 'Outro' })
    const parent = createTask({ content: 'Pai' })
    const child = createTask({ content: 'Filha', parentId: parent.id })
    expect(updateTask({ id: child.id, projectId: other.id })).toMatchObject({
      parentId: null,
      projectId: other.id
    })
  })
})

describe('subtarefas: recuar e promover (moveTasks)', () => {
  it('recuar põe sob a tarefa de cima, no fim dos filhos, num passo só', () => {
    const project = createProject({ name: 'Projeto' })
    const above = createTask({ content: 'De cima', projectId: project.id })
    createTask({ content: 'Filha antiga', parentId: above.id })
    const task = createTask({ content: 'Recuar', projectId: project.id })
    const sub = createTask({ content: 'Neta', parentId: task.id })
    const steps = journalSize()

    expect(moveTasks({ ids: [task.id], parentId: above.id })).toMatchObject({ count: 1 })
    expect(journalSize()).toBe(steps + 1)
    expect(getTask(task.id)).toMatchObject({ parentId: above.id, projectId: project.id })
    expect(getTask(sub.id)?.parentId).toBe(task.id)

    undo()
    expect(getTask(task.id)?.parentId).toBeNull()
    expect(getHistoryStatus().canRedo).toBe(true)
  })

  it('promover deixa no mesmo projeto e na posição pedida', () => {
    const project = createProject({ name: 'Projeto' })
    const parent = createTask({ content: 'Pai', projectId: project.id })
    const child = createTask({ content: 'Filha', parentId: parent.id })
    moveTasks({ ids: [child.id], parentId: null, childOrder: parent.childOrder + 0.5 })
    expect(getTask(child.id)).toMatchObject({
      parentId: null,
      projectId: project.id,
      childOrder: parent.childOrder + 0.5
    })
  })

  it('recusa ciclo, tarefa-mãe arquivada ou excluída e mais de 5 níveis', () => {
    const a = createTask({ content: 'A' })
    const b = createTask({ content: 'B', parentId: a.id })
    expect(errorCode(() => moveTasks({ ids: [a.id], parentId: b.id }))).toBe('task.cycle')
    expect(errorCode(() => updateTask({ id: a.id, parentId: a.id }))).toBe('task.cycle')

    const archived = createTask({ content: 'Arquivada' })
    archiveTasks([archived.id])
    expect(errorCode(() => createTask({ content: 'X', parentId: archived.id }))).toBe(
      'task.parentInactive'
    )
    const deleted = createTask({ content: 'Excluída' })
    deleteTask(deleted.id)
    expect(errorCode(() => moveTasks({ ids: [b.id], parentId: deleted.id }))).toBe(
      'task.parentNotFound'
    )

    // Levels 1..5 fit; a sixth does not, nor a 2-level subtree under level 4.
    let parent = a.id
    for (const content of ['N2', 'N3', 'N4', 'N5']) {
      parent = createTask({ content, parentId: parent }).id
    }
    expect(errorCode(() => createTask({ content: 'N6', parentId: parent }))).toBe('task.tooDeep')
    const level4 = getTask(parent)?.parentId as string
    const pair = createTask({ content: 'Par' })
    createTask({ content: 'Par filha', parentId: pair.id })
    expect(errorCode(() => moveTasks({ ids: [pair.id], parentId: level4 }))).toBe('task.tooDeep')
  })
})

describe('mover em lote leva as subtarefas (E14, E11b)', () => {
  it('a subtarefa vai com a tarefa-mãe e continua sob ela', () => {
    const target = createProject({ name: 'Destino' })
    const parent = createTask({ content: 'Pai' })
    const child = createTask({ content: 'Filha', parentId: parent.id })
    const loose = createTask({ content: 'Solta' })

    expect(bulkTasks({ action: 'move', ids: [parent.id, child.id, loose.id], projectId: target.id, sectionId: null })).toMatchObject({
      count: 2
    })
    expect(getTask(child.id)).toMatchObject({ parentId: parent.id, projectId: target.id })
    expect(getTask(loose.id)?.projectId).toBe(target.id)

    undo()
    expect([parent, child, loose].map((task) => getTask(task.id)?.projectId)).toEqual([
      null,
      null,
      null
    ])
  })
})

describe('consistência (E32)', () => {
  it('seção de outro projeto não vai junto com "#Outro" (E32.2)', () => {
    const home = createProject({ name: 'Casa' })
    const work = createProject({ name: 'Trabalho' })
    const section = createSection({ projectId: home.id, name: 'Compras' })
    expect(createTask({ content: 'Planilha', projectId: work.id, sectionId: section.id })).toMatchObject({
      projectId: work.id,
      sectionId: null
    })
  })

  it('desfazer grava a hora atual em updated_at (E32.14)', () => {
    const task = createTask({ content: 'Original' })
    updateTask({ id: task.id, content: 'Editada' })
    const before = getTask(task.id)?.updatedAt as string
    undo()
    expect((getTask(task.id)?.updatedAt ?? '') >= before).toBe(true)
    expect(getTask(task.id)?.content).toBe('Original')
  })
})
