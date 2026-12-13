import { describe, expect, it } from 'vitest'
import { isAppError } from '@shared/errors'
import { getHistoryStatus, redo, undo } from '../history'
import { taskUpdateSchema } from '../ipc/validation'
import { useTestDatabase } from '../testing/database'
import { createProject } from './projects'
import { listLabels } from './labels'
import { buildBackup, parseBackup, restoreBackup } from './backup-core'
import { getSqlite } from './database'
import { archiveProject, archiveTasks } from './archive'
import { createSection } from './sections'
import { updateSettings } from './settings'
import { createReminder, listReminders, markRemindersFired } from './reminders'
import { createTask, getTask, updateTask } from './tasks'

useTestDatabase()

const day = '2040-04-06'
const time = new Date(2040, 3, 6, 9, 30).toISOString()
const early = new Date(2040, 3, 6, 8, 0).toISOString()
const next = new Date(2040, 3, 7, 10, 0).toISOString()

describe('edição na linha em um passo (E120)', () => {
  it('valida a condição e os lembretes no IPC, sem aceitar outro destino', () => {
    const edit = {
      id: 'task',
      expected: { content: 'Original', dueDate: day, dueDatetime: time, priority: 2, labelIds: ['a'] },
      reminderEdits: { add: [{ remindAt: next }, { relativeMinutes: 15 }], remove: ['old'] }
    }
    expect(taskUpdateSchema.safeParse(edit).success).toBe(true)
    for (const add of [
      [{ taskId: 'other', relativeMinutes: 20 }], [{ relativeMinutes: -1 }],
      [{ relativeMinutes: 10_081 }], [{ remindAt: 'data' }], [{ remindAt: next, relativeMinutes: 5 }]
    ]) {
      expect(taskUpdateSchema.safeParse({ ...edit, reminderEdits: { add, remove: [] } }).success).toBe(false)
    }
    expect(taskUpdateSchema.safeParse({ ...edit, expected: { id: 'other' } }).success).toBe(false)
  })

  it('uma edição em outra janela não se perde com a gravação de outro campo', () => {
    const base = createTask({ content: 'Original', description: 'Nota' })
    updateTask({ id: base.id, description: 'Texto externo' })
    const saved = updateTask({ id: base.id, content: 'Nome', expected: { content: base.content } })
    expect(saved.description).toBe('Texto externo')
    undo()
    expect(getTask(base.id)).toMatchObject({ content: 'Original', description: 'Texto externo' })
  })

  it('conflito no mesmo campo preserva a outra janela, os lembretes e o histórico', () => {
    const base = createTask({ content: 'Original' })
    const changed = updateTask({ id: base.id, content: 'Texto externo' })
    const before = getHistoryStatus()
    let conflict: unknown
    try {
      updateTask({
        id: base.id, content: 'Nome', expected: { content: base.content },
        reminderEdits: { add: [{ remindAt: early }], remove: [] }
      })
    } catch (error) {
      conflict = error
    }
    expect(isAppError(conflict, 'task.editConflict')).toBe(true)
    expect(getTask(base.id)).toEqual(changed)
    expect(listReminders(base.id)).toHaveLength(0)
    expect(getHistoryStatus()).toEqual(before)
  })

  it('data, prioridade, projeto, filha e lembretes mudam e voltam juntos', () => {
    const project = createProject({ name: 'Destino' })
    const base = createTask({ content: 'Original', dueDate: day, dueDatetime: time })
    const sub = createTask({ content: 'Filha', parentId: base.id })
    const old = createReminder({ taskId: base.id, remindAt: early })
    const keep = createReminder({ taskId: base.id, relativeMinutes: 30 })
    const before = listReminders(base.id)
    const previous = getHistoryStatus()
    const saved = updateTask({
      id: base.id, content: 'Novo', dueDate: '2040-04-07', dueDatetime: next, priority: 1,
      projectId: project.id, sectionId: null, expected: { dueDate: day, dueDatetime: time },
      reminderEdits: { add: [{ relativeMinutes: 15 }, { remindAt: early }], remove: [old.id] }
    })
    const final = listReminders(base.id)
    expect(final).toHaveLength(3)
    expect(final.some(r => r.id === old.id)).toBe(false)
    expect(final.find(r => r.id === keep.id)?.remindAt).toEqual(new Date(2040, 3, 7, 9, 30).toISOString())
    expect(final.find(r => r.relativeMinutes === 15)?.remindAt).toEqual(new Date(2040, 3, 7, 9, 45).toISOString())
    expect(final.find(r => r.relativeMinutes === null)?.remindAt).toEqual(early)
    expect(getTask(sub.id)?.projectId).toBe(project.id)
    undo()
    // Restoring a snapshot updates its timestamp (E32.14).
    expect(getTask(base.id)).toEqual({ ...base, updatedAt: expect.any(String) })
    expect(getTask(sub.id)).toEqual({ ...sub, updatedAt: expect.any(String) })
    expect(getTask(base.id)!.updatedAt >= saved.updatedAt).toBe(true)
    expect(listReminders(base.id)).toEqual(before)
    expect(getHistoryStatus().undoSeq).toEqual(previous.undoSeq)
    redo()
    expect(getTask(base.id)).toEqual({ ...saved, updatedAt: expect.any(String) })
    expect(getTask(sub.id)?.projectId).toBe(project.id)
    expect(listReminders(base.id)).toEqual(final)
  })

  it('sem hora, um lembrete relativo inválido desfaz também a criação da etiqueta e a remoção do antigo', () => {
    const base = createTask({ content: 'Original' })
    const old = createReminder({ taskId: base.id, remindAt: early })
    const before = getHistoryStatus()
    expect(() => updateTask({
      id: base.id, content: 'Troca', labelNames: ['nova'],
      reminderEdits: { add: [{ relativeMinutes: 15 }], remove: [old.id] }
    })).toThrow()
    expect(getTask(base.id)).toEqual(base)
    expect(listLabels()).toEqual([])
    expect(listReminders(base.id)).toEqual([old])
    expect(getHistoryStatus()).toEqual(before)
  })

  it('não permite remover o lembrete de uma tarefa diferente', () => {
    const base = createTask({ content: 'Original' })
    const other = createTask({ content: 'Outra' })
    const reminder = createReminder({ taskId: other.id, remindAt: early })
    expect(() => updateTask({
      id: base.id, content: 'Troca', reminderEdits: { add: [], remove: [reminder.id] }
    })).toThrow()
    expect(getTask(base.id)).toEqual(base)
    expect(listReminders(other.id)).toEqual([reminder])
  })
})

describe('contraprovas da edição de tarefa em paralelo (E120)', () => {
  it('rejeita a tarefa arquivada ou um destino que não aceita mais a seção', () => {
    const task = createTask({ content: 'Editar' })
    const project = createProject({ name: 'Destino' })
    const section = createSection({ name: 'Pendente', projectId: project.id })
    const edit = { id: task.id, content: 'Edição', expected: { content: task.content } }
    expect(() => updateTask({ ...edit, projectId: null, sectionId: section.id })).toThrow()
    archiveProject(project.id)
    expect(() => updateTask({ ...edit, projectId: project.id, sectionId: null })).toThrow()
    archiveTasks([task.id])
    expect(() => updateTask(edit)).toThrow()
    expect(getTask(task.id)?.content).toBe(task.content)
  })

  it('inclui a retirada simultânea da hora e do automático no mesmo desfazer', () => {
    updateSettings({ autoReminderMinutes: 30 })
    const base = createTask({ content: 'Com hora', dueDate: day, dueDatetime: time })
    const before = listReminders(base.id)
    expect(before).toHaveLength(1)
    updateTask({
      id: base.id, dueDatetime: null, expected: { dueDatetime: time },
      reminderEdits: { add: [{ remindAt: early }], remove: [before[0].id] }
    })
    const saved = listReminders(base.id)
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({ source: 'manual', remindAt: early })
    undo()
    expect(listReminders(base.id)).toEqual(before)
    redo()
    expect(listReminders(base.id)).toEqual(saved)
  })

  it('lembrete inexistente não derruba o refazer nem vaza uma etiqueta', () => {
    const base = createTask({ content: 'Com histórico' })
    const reminder = createReminder({ taskId: base.id, remindAt: early })
    undo()
    const previous = getHistoryStatus()
    expect(previous.canRedo).toBe(true)
    expect(() => updateTask({
      id: base.id, labelNames: ['nova'], reminderEdits: { add: [], remove: [reminder.id] }
    })).toThrow()
    expect(getHistoryStatus()).toEqual(previous)
    expect(listLabels()).toEqual([])
    redo()
    expect(listReminders(base.id)).toEqual([reminder])
  })

  it('preserva o disparo posterior de outro lembrete no desfazer', () => {
    const base = createTask({ content: 'Com avisos' })
    const reminder = createReminder({ taskId: base.id, remindAt: early })
    updateTask({
      id: base.id, reminderEdits: { add: [{ remindAt: next }], remove: [] }
    })
    markRemindersFired([reminder.id], time)
    undo()
    expect(listReminders(base.id)).toEqual([{ ...reminder, firedAt: time }])
  })

  it('restaura os lembretes certos em cópias de antes e depois de desfazer', () => {
    const snapshot = () => parseBackup(JSON.stringify(
      buildBackup(getSqlite(), { appVersion: '0.31.0', readAttachment: () => null })
    ))
    const base = createTask({ content: 'Com avisos', dueDate: day, dueDatetime: time })
    const old = createReminder({ taskId: base.id, remindAt: early })
    updateTask({
      id: base.id, reminderEdits: { add: [{ relativeMinutes: 10 }], remove: [old.id] }
    })
    const saved = listReminders(base.id)
    expect(saved[0]?.relativeMinutes).toBe(10)
    const after = snapshot()
    undo()
    const before = snapshot()
    const noFiles = { attachmentsDirectory: '/attachments', writeFile: () => {}, removeFile: () => {} }
    restoreBackup(getSqlite(), after, noFiles)
    expect(listReminders(base.id)).toEqual(saved)
    expect(getHistoryStatus().canUndo).toBe(false)
    restoreBackup(getSqlite(), before, noFiles)
    expect(listReminders(base.id)).toEqual([old])
    expect(getHistoryStatus().canRedo).toBe(false)
  })
})
