import { describe, expect, it } from 'vitest'
import { useTestDatabase } from '../testing/database'
import { getSqlite } from './database'
import { listCompletions } from './completions'
import { createProject } from './projects'
import { createTask, toggleTask } from './tasks'

useTestDatabase()

/** Plan E44f: the "Concluídas" view reads one row per completion. */
describe('lista de conclusões (E44f)', () => {
  it('da mais recente para a mais antiga, com filtro por projeto e por data', () => {
    const project = createProject({ name: 'Obra' })
    const inInbox = createTask({ content: 'Na entrada' })
    const inProject = createTask({ content: 'No projeto', projectId: project.id })
    const daily = createTask({ content: 'Diária', dueDate: '2026-12-01', recurrence: 'FREQ=DAILY' })
    toggleTask({ id: inInbox.id, completed: true })
    toggleTask({ id: inProject.id, completed: true })
    toggleTask({ id: daily.id, completed: true })
    toggleTask({ id: daily.id, completed: true })
    // An old completion, a month ago.
    getSqlite().prepare("UPDATE task_completions SET completed_at = '2026-01-01T12:00:00.000Z', completed_day = '2026-01-01' WHERE task_id = ?").run(inInbox.id)

    const all = listCompletions({})
    // A recurring task shows once per completion.
    expect(all.filter((item) => item.taskId === daily.id)).toHaveLength(2)
    expect(all.at(-1)?.taskId).toBe(inInbox.id)
    expect(listCompletions({ projectId: project.id }).map((item) => item.content)).toEqual(['No projeto'])
    expect(listCompletions({ projectId: null }).map((item) => item.taskId)).not.toContain(inProject.id)
    expect(listCompletions({ since: '2026-06-01' }).map((item) => item.taskId)).not.toContain(inInbox.id)
  })
})
