import { describe, expect, it } from 'vitest'
import { useTestDatabase } from '../testing/database'
import { getSqlite } from './database'
import { deleteCompletionRows, insertCompletionRows, listCompletions } from './completions'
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

describe('E152: paginação das ocorrências', () => {
  function seed() {
    const id = createTask({ content: 'Série' }).id
    insertCompletionRows(Array.from({ length: 502 }, (_, index) => ({
      id: 'ocorrência-' + String(index).padStart(3, '0'), task_id: id, project_id: null,
      content: 'Série', priority: 4, due_date: null, is_recurring: 1,
      completed_at: index === 501 ? '2032-03-01T10:30:00.000Z' : '2032-02-29T10:30:00.000Z',
      completed_day: index === 501 ? '2032-03-01' : '2032-02-29'
    })))
  }

  it('permite avançar por uma ocorrência legada sem reenviar a data ou o ID inválidos', () => {
    seed()
    const db = getSqlite()
    const long = 'a'.repeat(600)
    db.prepare('UPDATE task_completions SET completed_at = ? WHERE id = ?').run('2032-02-29T??', 'ocorrência-500')
    db.prepare('UPDATE task_completions SET id = ? WHERE id = ?').run(long, 'ocorrência-000')
    const top = listCompletions({ limit: 2 })
    expect(top[1].completedAt).toBe('2032-02-29T??')
    expect(top[1].cursor).toEqual({ legacyRow: expect.any(Number), fingerprint: expect.any(String) })
    const next = listCompletions({ before: top[1].cursor, limit: 501 })
    expect(next).toHaveLength(500)
    expect(next[0].id).toBe('ocorrência-499')
    expect(next[0].cursor).toEqual({ id: next[0].id, completedAt: next[0].completedAt })
    expect(next.at(-1)?.id).toBe(long)
    expect(next.at(-1)?.cursor).toEqual({ legacyRow: expect.any(Number), fingerprint: expect.any(String) })
    expect(listCompletions({ before: next.at(-1)?.cursor })).toEqual([])
  })

  it.each(['removida', 'substituída'])('detecta a ocorrência legada %s entre páginas', action => {
    seed()
    const db = getSqlite()
    db.prepare('UPDATE task_completions SET completed_at = ? WHERE id = ?').run('2032-02-29T??', 'ocorrência-500')
    const anchor = listCompletions({ limit: 2 })[1]
    if (action === 'removida') deleteCompletionRows([anchor.id])
    else db.prepare('UPDATE task_completions SET id = ? WHERE id = ?').run('substituta', anchor.id)
    expect(() => listCompletions({ before: anchor.cursor }))
      .toThrow(expect.objectContaining({ code: 'report.staleCursor' }))
    const fresh = listCompletions({ limit: 2 })
    const rest = listCompletions({ before: fresh[1].cursor, limit: 501 })
    expect(rest).toHaveLength(action === 'removida' ? 499 : 500)
    expect(rest.at(-1)?.id).toBe('ocorrência-000')
  })

  it('um dia inválido só aparece quando o período está livre', () => {
    seed()
    getSqlite().prepare('UPDATE task_completions SET completed_day = ? WHERE id = ?')
      .run('2032-02-31', 'ocorrência-501')
    expect(listCompletions({ limit: 1 })[0].completedDay).toBe('2032-02-31')
    expect(listCompletions({ since: '2032-02-01', until: '2032-03-31', limit: 502 })).toHaveLength(501)
    expect(listCompletions({ since: '2032-02-29', limit: 502 })).toHaveLength(501)
    expect(listCompletions({ until: '2032-03-01', limit: 502 })).toHaveLength(501)
  })

  it('a data final é inclusiva pelo dia civil registrado', () => {
    seed()
    const records = listCompletions({ since: '2032-02-29', until: '2032-02-29', limit: 600 })
    expect(records).toHaveLength(501)
    expect(records[0].id).toBe('ocorrência-500')
    expect(listCompletions({ until: '2032-02-28' })).toEqual([])
  })

  it('a página seguinte não repete ocorrências empatadas mesmo após outra conclusão', () => {
    seed()
    const top = listCompletions({ limit: 500 })
    const { completedAt, id } = top[499]
    expect(id).toBe('ocorrência-002')
    getSqlite().prepare('DELETE FROM task_completions WHERE id = ?').run(id)
    const next = listCompletions({ projectId: null, before: { completedAt, id } })
    expect(next.map(item => item.id)).toEqual(['ocorrência-001', 'ocorrência-000'])
    expect(listCompletions({ before: { completedAt, id: next[1].id } })).toEqual([])
  })
})
