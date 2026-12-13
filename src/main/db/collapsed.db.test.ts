import { describe, expect, it } from 'vitest'
import { BackupBuilder } from '@shared/testing/backup-builder'
import { undo, redo } from '../history'
import { useTestDatabase } from '../testing/database'
import { backupFingerprint, buildBackup, mergeBackup, parseBackup, restoreBackup, type FileStore } from './backup-core'
import { setTasksCollapsed } from './collapsed'
import { getSqlite } from './database'
import { getSnapshot } from './snapshot'
import { createTask, updateTask } from './tasks'
import { updateSettings } from './settings'

useTestDatabase()

const files: FileStore = {
  attachmentsDirectory: '/attachments',
  writeFile: () => { throw new Error('Gravação inesperada') },
  removeFile: () => { throw new Error('Remoção inesperada') }
}
const exported = () => buildBackup(getSqlite(), { appVersion: '0.29.0', readAttachment: () => null })
const loaded = (legacy?: string[]) => getSnapshot({ system: 'pt-BR', override: null }, legacy).collapsedTaskIds

describe('recolhimento das subtarefas (E116)', () => {
  it('migra a preferência só uma vez e a inclui no backup automático, fora do histórico da tarefa', () => {
    const task = createTask({ content: 'Principal' })
    createTask({ content: 'Parte', parentId: task.id })
    updateTask({ id: task.id, content: 'Editada' })
    undo()
    updateSettings({ theme: 'dark' })
    const first = exported()
    expect(loaded([task.id, 'inexistente', task.id])).toEqual([task.id])
    expect(loaded([])).toEqual([task.id])
    const second = exported()
    expect(backupFingerprint(first)).not.toBe(backupFingerprint(second))
    expect(second.tables.tasks.find((row) => row.id === task.id)?.subtasks_collapsed).toBe(1)
    redo()
    expect(getSnapshot({ system: 'pt-BR', override: null }).tasks.find((row) => row.id === task.id)?.content).toBe('Editada')
    expect(loaded()).toEqual([task.id])
    undo()
    expect(loaded()).toEqual([task.id])
    restoreBackup(getSqlite(), second, files)
    expect(loaded([])).toEqual([task.id])
  })

  it('só o recolhimento muda o resumo do backup e expandir retorna ao resumo inicial', () => {
    const { id } = createTask({ content: 'Cabeçalho' })
    createTask({ content: 'Detalhe', parentId: id })
    expect(loaded([])).toEqual([])
    const first = backupFingerprint(exported())
    setTasksCollapsed({ ids: [id], collapsed: true })
    expect(backupFingerprint(exported())).not.toBe(first)
    setTasksCollapsed({ ids: [id], collapsed: false })
    expect(backupFingerprint(exported())).toBe(first)
  })

  it('a ausência em cópia antiga limpa a preferência sem trazer de volta o armazenamento anterior', () => {
    const task = createTask({ content: 'Existente' })
    expect(loaded([task.id])).toEqual([task.id])
    const old = new BackupBuilder().task(task.id, 'Restaurada').toJSON({ format: 1 })
    restoreBackup(getSqlite(), parseBackup(old), files)
    expect(loaded([task.id])).toEqual([])
    expect(exported().tables.tasks[0].subtasks_collapsed).toEqual(0)
  })

  it('a mesclagem repetida leva só a preferência nova, sem atribuir origem à tarefa já existente', () => {
    const existing = createTask({ content: 'Aberta aqui' }).id
    const file = parseBackup(new BackupBuilder().task(existing, 'Outra').task('nova', 'Nova').toJSON())
    for (const row of file.tables.tasks) row.subtasks_collapsed = 1
    file.tables.external_refs = [existing, 'nova'].map((id) => ({
      source: 'todoist', entity: 'task', external_id: 'ext-' + id, local_id: id, created_at: '2026-01-01'
    }))
    mergeBackup(getSqlite(), file, files)
    expect(loaded()).toEqual(['nova'])
    expect(getSqlite().prepare('SELECT local_id FROM external_refs').pluck().all()).toEqual(['nova'])
    for (const row of file.tables.tasks) row.subtasks_collapsed = 0
    mergeBackup(getSqlite(), file, files)
    expect(loaded()).toEqual(['nova'])
  })
})
