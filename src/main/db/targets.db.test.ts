import { expect, it } from 'vitest'
import { LIMITS } from '@shared/limits'
import { getHistoryStatus, redo, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { archiveProject, archiveSection } from './archive'
import { getSqlite } from './database'
import { deleteLabel, ensureLabel, listLabels } from './labels'
import { createProject, listProjects } from './projects'
import { createSection, listSections, moveSection } from './sections'
import { bulkTasks, createTask, createTasks, getTask, moveTasks, updateTask } from './tasks'

useTestDatabase()

function snapshot() {
  const tables = ['projects', 'sections', 'tasks', 'task_labels', 'labels', 'reminders', 'change_log', 'activity_log']
  return tables.map(table => getSqlite().prepare('SELECT * FROM ' + table + ' ORDER BY rowid').all())
}

it.each(['projeto arquivado', 'seção arquivada', 'seção transferida', 'seção na Entrada'] as const)(
  'E149: %s recusa o lote por inteiro sem mover a família nem invalidar Refazer',
  reason => {
    const project = createProject({ name: 'Destino' }).id
    const other = createProject({ name: 'Outro' }).id
    const section = createSection({ projectId: project, name: 'Etapa' }).id
    const parent = createTask({ content: 'Pai' })
    const child = createTask({ content: 'Filha', parentId: parent.id })
    const sibling = createTask({ content: 'Outra tarefa' })
    const witness = createTask({ content: 'Fora do lote', projectId: other })
    if (reason === 'projeto arquivado') archiveProject(project)
    if (reason === 'seção arquivada') archiveSection(section)
    if (reason === 'seção transferida') moveSection(section, other)
    updateTask({ id: witness.id, priority: 1 })
    undo()
    expect(getHistoryStatus().canRedo).toBe(true)
    const before = snapshot()
    expect(() => bulkTasks({
      action: 'move', ids: [sibling.id, parent.id, child.id],
      projectId: reason === 'seção na Entrada' ? null : project,
      sectionId: reason === 'projeto arquivado' ? null : section
    })).toThrow()
    expect(snapshot()).toEqual(before)
    expect(getTask(child.id)).toMatchObject({ parentId: parent.id, projectId: null })
    redo()
    expect(getTask(witness.id)?.priority).toBe(1)
  }
)

it('E149: mover só pela seção ativa infere o projeto e guarda uma única operação por família', () => {
  const project = createProject({ name: 'Destino' }).id
  const section = createSection({ projectId: project, name: 'Etapa' }).id
  const parent = createTask({ content: 'Pai' })
  const child = createTask({ content: 'Filha', parentId: parent.id })
  expect(moveTasks({ ids: [child.id, parent.id], sectionId: section }).count).toBe(1)
  for (const task of [parent, child]) expect(getTask(task.id)).toMatchObject({ projectId: project, sectionId: section })
  undo()
  for (const task of [parent, child]) expect(getTask(task.id)).toMatchObject({ projectId: null, sectionId: null })
  redo()
  expect(getTask(child.id)).toMatchObject({ projectId: project, sectionId: section, parentId: parent.id })
})

const full = () => Array.from({ length: LIMITS.labelsPerTask }, (_, i) => ensureLabel('Rótulo ' + i).id)

it.each(['criação', 'edição', 'lote'] as const)(
  'E149: %s não aceita a 101ª etiqueta e não deixa vínculos ou nomes parciais',
  mode => {
    const ids = full()
    const single = createTask({ content: 'Primeira' })
    const many = createTask({ content: 'Cheia', labelIds: ids })
    const extra = ensureLabel('Outra')
    const before = snapshot()
    const patch = { labelIds: ids, labelNames: ['Inédita'] }
    expect(() => {
      if (mode === 'criação') return createTask({ content: 'Nova', ...patch })
      if (mode === 'edição') return updateTask({ id: single.id, ...patch })
      return bulkTasks({ ids: [single.id, many.id], action: 'labels', addLabelIds: [extra.id], removeLabelIds: [] })
    }).toThrow()
    expect(listLabels().some(label => label.name === 'Inédita')).toBe(false)
    expect(getTask(single.id)?.labelIds).toEqual([])
    expect(snapshot()).toEqual(before)
  }
)

it('E149: deduplica antes do limite da união e permite trocar uma etiqueta no lote cheio', () => {
  const ids = full()
  const task = createTask({ content: 'Cheia', labelIds: ids, labelNames: ['Rótulo 0'] })
  expect(task.labelIds).toHaveLength(100)
  const extra = ensureLabel('Outra')
  expect(bulkTasks({
    ids: [task.id], action: 'labels', removeLabelIds: [ids[0]], addLabelIds: [ids[1], extra.id]
  }).count).toBe(1)
  const actual = () => getTask(task.id)!.labelIds.slice().sort()
  expect(actual()).toEqual([...ids.slice(1), extra.id].sort())
  undo()
  expect(actual()).toEqual(ids.slice().sort())
  redo()
  expect(actual()).toEqual([...ids.slice(1), extra.id].sort())
})

it.each(['projeto', 'seção', 'etiqueta'] as const)(
  'E149: um destino ou vínculo de %s indisponível mantém o banco intacto ao criar ou editar',
  kind => {
    const projectId = createProject({ name: 'Temporário' }).id
    const sectionId = createSection({ projectId, name: 'Grupo' }).id
    const label = ensureLabel('Antiga')
    const task = createTask({ content: 'Preservada' })
    if (kind === 'projeto') archiveProject(projectId)
    if (kind === 'seção') archiveSection(sectionId)
    if (kind === 'etiqueta') deleteLabel(label.id)
    const input = kind === 'projeto' ? { projectId } : kind === 'seção'
      ? { projectId, sectionId } : { labelIds: [label.id] }
    const before = snapshot()
    expect(() => createTask({ ...input, content: 'Recusada', labelNames: ['Inédita'] })).toThrow()
    expect(snapshot()).toEqual(before)
    expect(() => updateTask({ ...input, id: task.id, labelNames: ['Inédita'] })).toThrow()
    expect(snapshot()).toEqual(before)
  }
)

it('E149: nem uma etiqueta inédita sobrevive a um pai inválido', () => {
  const before = snapshot()
  expect(() => createTask({ content: 'Sem pai', parentId: 'ausente', labelNames: ['Inédita'] })).toThrow()
  expect(snapshot()).toEqual(before)
})

it('E149: trocar de projeto sem indicar seção deixa a seção anterior e inclui as subtarefas', () => {
  const projectId = createProject({ name: 'Origem' }).id
  const sectionId = createSection({ projectId, name: 'Grupo' }).id
  const parent = createTask({ content: 'Título', projectId, sectionId })
  const child = createTask({ content: 'Filha', parentId: parent.id })
  const destination = createProject({ name: 'Outro' }).id
  const before = snapshot()
  expect(() => updateTask({ id: parent.id, projectId: destination, sectionId })).toThrow()
  expect(snapshot()).toEqual(before)
  updateTask({ id: parent.id, projectId: destination })
  for (const item of [parent, child]) {
    expect(getTask(item.id)).toMatchObject({ projectId: destination, sectionId: null })
  }
  undo()
  expect(getTask(child.id)).toMatchObject({ projectId, sectionId, parentId: parent.id })
})

it('E149: uma seção transferida durante a criação recusa a tarefa e todas as linhas coladas', () => {
  const projectId = createProject({ name: 'Origem' }).id
  const sectionId = createSection({ projectId, name: 'Grupo' }).id
  moveSection(sectionId, createProject({ name: 'Destino' }).id)
  const before = snapshot()
  const input = { projectId, sectionId, content: 'Destino obsoleto' }
  expect(() => createTask(input, 'interactive')).toThrow()
  expect(() => createTasks([{ content: 'Antes', labelNames: ['Inédita'] }, input])).toThrow()
  expect(snapshot()).toEqual(before)
})

it('E149: o novo projeto e a seção das linhas coladas entram em um só Desfazer', () => {
  const target = { newProjectName: 'Roteiro', newSectionName: 'Revisão' }
  const pair = createTasks([
    { content: 'Primeira', ...target },
    { content: 'Segunda', newProjectName: 'roteiro', newSectionName: 'revisao' }
  ])
  expect(listProjects()).toHaveLength(1)
  expect(listSections()).toHaveLength(1)
  for (const task of pair) {
    expect(task).toMatchObject({ projectId: listProjects()[0].id, sectionId: listSections()[0].id })
  }
  expect(undo().performed).toBe(true)
  expect(listProjects()).toEqual([])
  expect(listSections()).toEqual([])
  for (const task of pair) expect(getTask(task.id)).toBeNull()
  expect(redo().performed).toBe(true)
  for (const task of pair) expect(getTask(task.id)).toMatchObject({ projectId: task.projectId, sectionId: task.sectionId })
  expect(listSections()[0].projectId).toBe(listProjects()[0].id)
})

it('E149: uma nova seção em projeto existente acompanha a tarefa ao desfazer e refazer', () => {
  const projectId = createProject({ name: 'Caderno' }).id
  const task = createTask({ content: 'Plano', projectId, newSectionName: 'Notas' }, 'interactive')
  expect(listSections().map(section => section.id)).toEqual([task.sectionId])
  expect(undo().performed).toBe(true)
  expect(listSections()).toEqual([])
  expect(listProjects()).toHaveLength(1)
  expect(redo().performed).toBe(true)
  expect(listSections()[0].id).toBe(getTask(task.id)?.sectionId)
})

it('E149: uma linha inválida não deixa projetos, seções, tarefas nem ações parciais', () => {
  const before = snapshot()
  expect(() => createTasks([
    { content: 'Primeira', newProjectName: 'Novo', newSectionName: 'Pendente' },
    { content: 'Segunda', newProjectName: 'Outro', labelIds: ['ausente'] }
  ])).toThrow(/Etiqueta/)
  expect(snapshot()).toEqual(before)
})

it.each(['mover', 'lote', 'prioridade', 'etiqueta', 'seção'] as const)(
  'E149: recusa a origem arquivada sem retirar a tarefa nem a filha do projeto (%s)',
  kind => {
    const from = createProject({ name: 'Primeiro' }).id
    const to = createProject({ name: 'Segundo' }).id
    const section = createSection({ projectId: from, name: 'Caminho' })
    const task = createTask({ content: 'Pai', projectId: from, sectionId: section.id })
    createTask({ content: 'Filha', parentId: task.id })
    const label = ensureLabel('Casa')
    const active = createTask({ content: 'Intacta' })
    const ids = [active.id, task.id]
    archiveProject(from)
    const before = snapshot()
    expect(() => {
      if (kind === 'mover') moveTasks({ ids, projectId: to })
      if (kind === 'lote') bulkTasks({ action: 'move', ids, projectId: to, sectionId: null })
      if (kind === 'prioridade') bulkTasks({ action: 'priority', ids, priority: 1 })
      if (kind === 'etiqueta') bulkTasks({ action: 'labels', ids, addLabelIds: [label.id], removeLabelIds: [] })
      if (kind === 'seção') moveSection(section.id, to)
    }).toThrow()
    expect(snapshot()).toEqual(before)
  }
)

it('E149: um movimento concorrente invalida todo o lote antes de alterar a primeira tarefa', () => {
  const into = createProject({ name: 'Destino' }).id
  const ids = ['Uma', 'Outra'].map(content => createTask({ content }).id)
  const expected = ids.map(id => ({ id, parentId: null, projectId: null, sectionId: null }))
  const parent = createTask({ content: 'Pai' })
  moveTasks({ ids: [ids[1]], parentId: parent.id })
  const before = snapshot()
  expect(() => bulkTasks({ action: 'move', ids, projectId: into, sectionId: null, expected })).toThrow(/mudou/)
  expect(snapshot()).toEqual(before)
})

it('E149: transferir uma seção pela segunda janela invalida a primeira confirmação', () => {
  const origin = createProject({ name: 'Partida' }).id
  const middle = createProject({ name: 'Atual' }).id
  const target = createProject({ name: 'Outro' }).id
  const section = createSection({ name: 'Trabalho', projectId: origin })
  const task = createTask({ content: 'Pai', projectId: origin, sectionId: section.id })
  createTask({ content: 'Filha', parentId: task.id })
  moveSection(section.id, middle, origin)
  const before = snapshot()
  expect(() => moveSection(section.id, target, origin)).toThrow(/mudou/)
  expect(snapshot()).toEqual(before)
})

it('E149: retirar do rascunho uma etiqueta já excluída permite salvar o título', () => {
  const label = ensureLabel('Casa').id
  const task = createTask({ content: 'Antes', labelIds: [label] })
  deleteLabel(label)
  const saved = updateTask({ id: task.id, content: 'Depois', labelIds: [], expected: { labelIds: [label] } })
  expect(saved).toMatchObject({ content: 'Depois', labelIds: [] })
  expect(listLabels()).toEqual([])
})

it.each(['retirada', 'adicionada'] as const)('E149: uma etiqueta ativa %s em outra janela ainda causa conflito', kind => {
  const previous = ensureLabel('Casa').id
  const extra = ensureLabel('Outra').id
  const task = createTask({ content: 'Antes', labelIds: [previous] })
  updateTask({ id: task.id, labelIds: kind === 'retirada' ? [] : [previous, extra] })
  const before = snapshot()
  expect(() => updateTask({ id: task.id, content: 'Depois', labelIds: [], expected: { labelIds: [previous] } }))
    .toThrow(/mudou/)
  expect(snapshot()).toEqual(before)
})

it.each(['projeto', 'seção'] as const)('E149: se o nome passar a existir, pede outra escolha de %s', kind => {
  const project = createProject({ name: 'Ação' }).id
  createSection({ name: 'Início', projectId: project })
  const input = kind === 'projeto' ? { newProjectName: 'acao' } : { projectId: project, newSectionName: 'inicio' }
  const before = snapshot()
  expect(() => createTask({ content: 'Pauta', ...input }, 'interactive')).toThrow(/destino/i)
  expect(snapshot()).toEqual(before)
})
