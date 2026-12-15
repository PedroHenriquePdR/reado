import { describe, expect, it } from 'vitest'
import { redo, undo } from '../history'
import { archiveTasks } from './archive'
import { useTestDatabase } from '../testing/database'
import { createComment, listComments } from './comments'
import { getSqlite } from './database'
import { createLabel } from './labels'
import { createProject } from './projects'
import { createReminder, listReminders } from './reminders'
import { createSection } from './sections'
import { bulkTasks, createTask, deleteTask, duplicateTask, getTaskSnapshot, listTasks } from './tasks'

useTestDatabase()

function journalSize(): number {
  return (getSqlite().prepare('SELECT COUNT(*) AS n FROM change_log').get() as { n: number }).n
}

describe('duplicar tarefa (E11c)', () => {
  it('copia subtarefas e etiquetas logo abaixo, sem comentários, num passo só', () => {
    const project = createProject({ name: 'Projeto' })
    const label = createLabel({ name: 'casa', color: 'green' })
    const original = createTask({ content: 'Viagem', projectId: project.id, labelIds: [label.id] })
    const child = createTask({ content: 'Malas', parentId: original.id })
    createTask({ content: 'Meias', parentId: child.id })
    const below = createTask({ content: 'Depois', projectId: project.id })
    createComment({ taskId: original.id, content: 'Comentário do original' })
    const steps = journalSize()

    const copy = duplicateTask(original.id)
    expect(journalSize()).toBe(steps + 1)
    expect(copy).toMatchObject({ content: 'Viagem', projectId: project.id, labelIds: [label.id] })
    expect(copy.childOrder).toBeGreaterThan(original.childOrder)
    expect(copy.childOrder).toBeLessThan(below.childOrder)

    const tasks = listTasks()
    const copiedChild = tasks.find((task) => task.parentId === copy.id)
    expect(copiedChild?.content).toBe('Malas')
    expect(tasks.find((task) => task.parentId === copiedChild?.id)?.content).toBe('Meias')
    expect(listComments(copy.id)).toEqual([])

    undo()
    expect(listTasks().filter((task) => task.content === 'Viagem')).toHaveLength(1)
    expect(listTasks().filter((task) => task.content === 'Meias')).toHaveLength(1)
  })
})

describe('adicionar acima ou abaixo (E11e)', () => {
  it('a tarefa nova entra na posição pedida', () => {
    const first = createTask({ content: 'Primeira' })
    const second = createTask({ content: 'Segunda' })
    const between = createTask({
      content: 'No meio',
      childOrder: (first.childOrder + second.childOrder) / 2
    })
    const order = listTasks()
      .filter((task) => ['Primeira', 'No meio', 'Segunda'].includes(task.content))
      .sort((a, b) => a.childOrder - b.childOrder)
      .map((task) => task.id)
    expect(order).toEqual([first.id, between.id, second.id])
  })
})

const duplicate = (...ids: string[]) => bulkTasks({ action: 'duplicate', ids })
const order = () => listTasks().map(({ id, parentId, childOrder, dayOrder }) => [id, parentId, childOrder, dayOrder])

describe('duplicar a seleção em lote (E129)', () => {
  it('copia cada árvore uma única vez, mantém a hora local e não leva comentários, anexos nem lembretes', () => {
    const projectId = createProject({ name: 'Projetos locais' }).id
    const sectionId = createSection({ projectId, name: 'Semana' }).id
    const labelIds = [createLabel({ name: 'curso', color: 'blue' }).id]
    const dueDatetime = new Date(2030, 5, 12, 9, 35).toISOString()
    const data = {
      projectId, sectionId, priority: 2 as const, labelIds,
      content: 'Viagem', description: 'Reserva', dueDate: '2030-06-12', dueDatetime,
      deadline: '2030-06-16', durationAmount: 95, durationUnit: 'minute' as const,
      recurrence: 'FREQ=WEEKLY', recurrenceMode: 'completion' as const
    }
    const source = createTask({ ...data, dayOrder: 73 })
    const child = createTask({ content: 'Malas', parentId: source.id, labelIds })
    const leaf = createTask({ content: 'Meias', parentId: child.id })
    const next = createTask({ content: 'Depois', projectId, sectionId })
    const inbox = createTask({ content: 'Entrada' })
    const note = createComment({ taskId: child.id, content: 'No original' })
    getSqlite().prepare(
      'INSERT INTO attachments (id, comment_id, file_name, file_path, mime_type, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run('a', note.id, 'nota.txt', 'nota.txt', 'text/plain', 5, source.createdAt)
    createReminder({ taskId: source.id, relativeMinutes: 15 })
    createReminder({ taskId: child.id, remindAt: dueDatetime })

    const before = order()
    const steps = journalSize()
    const change = duplicate(leaf.id, inbox.id, source.id, child.id, inbox.id)
    expect(change.count).toBe(2)
    expect(change.removedIds).toEqual([])
    expect(change.tasks).toHaveLength(4)
    expect(new Set([...before.map(row => row[0]), ...change.tasks.map(task => task.id)]).size).toBe(before.length + 4)
    expect(journalSize()).toBe(steps + 1)
    const copy = change.tasks.find(task => task.content === 'Viagem')!
    expect(copy).toMatchObject({ ...data, isRecurring: true, parentId: null, dayOrder: null })
    expect(copy.childOrder).toBeGreaterThan(source.childOrder)
    expect(copy.childOrder).toBeLessThan(next.childOrder)
    const sub = change.tasks.find(task => task.content === 'Malas')!
    expect(sub).toMatchObject({ projectId, sectionId, labelIds, parentId: copy.id })
    expect(change.tasks.find(task => task.content === 'Meias')).toMatchObject({ parentId: sub.id })
    expect(change.tasks.find(task => task.content === 'Entrada')).toMatchObject({ projectId: null, parentId: null })
    const after = order()
    const check = () => {
      expect(order()).toEqual(after)
      expect(getTaskSnapshot(copy.id)?.dueLocalTime).toEqual(getTaskSnapshot(source.id)?.dueLocalTime)
      expect(getTaskSnapshot(copy.id)?.dueDatetime).toBe(dueDatetime)
      expect(listComments(sub.id)).toEqual([])
      expect(listReminders(copy.id)).toEqual([])
      expect(listReminders(sub.id)).toEqual([])
      expect(listReminders(source.id)).toHaveLength(1)
      expect(listComments(child.id)).toHaveLength(1)
      expect(getSqlite().prepare('SELECT comment_id FROM attachments').all()).toEqual([{ comment_id: note.id }])
    }
    check()
    expect(undo()).toMatchObject({ action: 'task.duplicate', actionArgs: { count: 2 }, performed: true })
    expect(order()).toEqual(before)
    expect(redo()).toMatchObject({ action: 'task.duplicate', performed: true })
    check()
  })

  it('uma subtarefa sozinha mantém o pai e ignora os ramos inativos', () => {
    const parentId = createTask({ content: 'Projeto' }).id
    const task = createTask({ content: 'Etapa', parentId })
    const next = createTask({ content: 'Outra', parentId })
    const done = createTask({ content: 'Pronta', parentId: task.id })
    createTask({ content: 'Sob a concluída', parentId: done.id })
    getSqlite().prepare('UPDATE tasks SET is_completed = 1, completed_at = created_at WHERE id = ?').run(done.id)
    const archived = createTask({ content: 'Arquivada', parentId: task.id })
    archiveTasks([archived.id])
    expect(() => duplicate(task.id, archived.id)).toThrow(/não encontrada/)
    const deleted = createTask({ content: 'Removida', parentId: task.id })
    deleteTask(deleted.id)
    expect(() => duplicate(task.id, deleted.id)).toThrow(/não encontrada/)
    const change = duplicate(task.id, task.id)
    expect(change.count).toBe(1)
    expect(change.tasks).toHaveLength(1)
    const [copy] = change.tasks
    expect(copy).toMatchObject({ content: 'Etapa', parentId })
    expect(copy.childOrder).toBeGreaterThan(task.childOrder)
    expect(copy.childOrder).toBeLessThan(next.childOrder)
    expect(copy.id).not.toBe(task.id)
  })

  it.each([1, 1 + Number.EPSILON])('ordena mesmo sem espaço antes de %d e devolve todo o delta', (second) => {
    const a = createTask({ content: 'Primeira', childOrder: 1, dayOrder: 5 })
    const b = createTask({ content: 'Segunda', childOrder: second, dayOrder: 4 })
    const c = createTask({ content: 'Terceira', childOrder: 2, dayOrder: 3 })
    getSqlite().prepare('UPDATE tasks SET created_at = ?').run(a.createdAt)
    const original = listTasks()
    const before = order()
    const result = duplicate(b.id, a.id)
    const ordered = listTasks()
    expect(ordered.map(t => t.content)).toEqual(['Primeira', 'Primeira', 'Segunda', 'Segunda', 'Terceira'])
    expect([ordered[0].id, ordered[2].id, ordered[4].id]).toEqual([a.id, b.id, c.id])
    const byId = new Map([...original, ...result.tasks].map(t => [t.id, t]))
    expect([...byId.values()].sort((a, b) => a.childOrder - b.childOrder)).toEqual(ordered)
    expect(ordered.map(t => t.dayOrder)).toEqual([5, null, 4, null, 3])
    const after = order()
    expect(undo().action).toBe('task.duplicate')
    expect(order()).toEqual(before)
    expect(redo().action).toBe('task.duplicate')
    expect(order()).toEqual(after)
  })

  it.each(['ausente', 'arquivada', 'excluída'])('rejeita o lote sem afetar o refazer com uma tarefa %s', (condition) => {
    const valid = createTask({ content: 'Válida' })
    const stale = createTask({ content: 'Antiga' })
    if (condition === 'arquivada') archiveTasks([stale.id])
    if (condition === 'excluída') deleteTask(stale.id)
    const later = createTask({ content: 'Outra' })
    undo()
    const before = order()
    const steps = journalSize()
    expect(() => duplicate(valid.id, condition === 'ausente' ? 'inexistente' : stale.id)).toThrow(/não encontrada/)
    expect(order()).toEqual(before)
    expect(journalSize()).toBe(steps)
    expect(redo().performed).toBe(true)
    expect(listTasks().some(t => t.id === later.id)).toBe(true)
  })

  it('subtarefas com a mesma posição mantêm a ordem na cópia, ao abrir e ao refazer', () => {
    const { id } = createTask({ content: 'Pai' })
    const later = createTask({ content: 'Última', parentId: id, childOrder: 1 })
    createTask({ content: 'Primeira', parentId: id, childOrder: 1 })
    createTask({ content: 'Fim', parentId: id, childOrder: 2 })
    getSqlite().prepare('UPDATE tasks SET created_at = ? WHERE id = ?').run('2099-01-01T00:00:00.000Z', later.id)
    const original = order()
    const delta = duplicate(id)
    const root = delta.tasks.find(t => !t.parentId)!
    const check = (rows: typeof delta.tasks) => {
      const children = rows.filter(t => t.parentId === root.id).sort((a, b) => a.childOrder - b.childOrder)
      expect(new Set(children.map(t => t.childOrder)).size).toBe(3)
      expect(children.map(t => t.content)).toEqual(['Primeira', 'Última', 'Fim'])
    }
    check(delta.tasks)
    check(listTasks())
    expect(undo().performed).toBe(true)
    expect(order()).toEqual(original)
    expect(redo().performed).toBe(true)
    check(listTasks())
  })

  it('arquivar sem a camada IPC também reverte as tarefas quando o histórico recusa o lote', () => {
    const { id } = createTask({ content: 'Raiz' })
    createTask({ content: 'Filha', parentId: id })
    const before = order()
    const steps = journalSize()
    getSqlite().exec(`CREATE TRIGGER history_full BEFORE INSERT ON change_log
      BEGIN SELECT RAISE(ABORT, 'histórico indisponível'); END`)
    expect(() => archiveTasks([id])).toThrow('histórico indisponível')
    expect(order()).toEqual(before)
    expect(journalSize()).toBe(steps)
  })

  it('uma falha na segunda inserção desfaz inclusive a primeira etiqueta e conserva o histórico', () => {
    const labelIds = [createLabel({ name: 'dia', color: 'blue' }).id]
    const a = createTask({ content: 'Um', labelIds })
    const b = createTask({ content: 'Dois', labelIds })
    createTask({ content: 'Restaurar ao final' })
    undo()
    const db = getSqlite()
    db.exec(`CREATE TRIGGER fail_copy BEFORE INSERT ON tasks WHEN (SELECT COUNT(*) FROM task_labels) > 2
             BEGIN SELECT RAISE(ABORT, 'falha na segunda inserção'); END`)
    const state = () => ['tasks', 'task_labels', 'activity_log', 'change_log'].map(name => db.prepare('SELECT * FROM ' + name).all())
    const before = state()
    expect(() => duplicate(a.id, b.id)).toThrow('falha na segunda inserção')
    expect(state()).toEqual(before)
    expect(redo().performed).toBe(true)
  })
})
