import { describe, expect, it } from 'vitest'
import { makeTask } from './testing/factories'
import { parseQuickAdd } from './parser'
import { projectToCsv, CSV_HEADER } from './project-csv'
import { parseTodoistCsv } from './todoist-import'

// Monday 2026-12-07, 10:00 local.
const now = new Date(2026, 11, 7, 10, 0)
const project = { name: 'Obra', viewStyle: 'board' as const }
const sections = [{ id: 's1', name: 'Fundação', sectionOrder: 1 }]
const tasks = [
  makeTask({ id: 't1', content: 'Sapatas', description: 'Concreto', priority: 1, sectionId: null, dueDate: '2026-12-08', deadline: '2026-12-20', childOrder: 1 }),
  makeTask({ id: 't2', content: 'Armadura', parentId: 't1', priority: 4, childOrder: 1, durationAmount: 45, durationUnit: 'minute', dueDate: '2026-12-08', dueDatetime: new Date(2026, 11, 8, 15, 0).toISOString() }),
  makeTask({ id: 't3', content: 'Regar', sectionId: 's1', dueDate: '2026-12-07', dueString: 'todo dia', isRecurring: true, recurrence: 'FREQ=DAILY', childOrder: 1 })
]
const comments = new Map([['t1', ['Ver o traço']]])

/** Plan E49: the original's CSV, written by ReaDo and read back. */
describe('CSV do projeto (E49)', () => {
  it('as colunas do original, a linha meta do quadro, seções, recuo e notas', () => {
    const csv = projectToCsv({ project, sections, tasks, comments, relativeDates: false, now })
    const lines = csv.trim().split('\r\n')
    expect(lines[0]).toBe(CSV_HEADER.join(','))
    expect(lines[1]).toBe('meta,view_style=board,,,,,,,,,,,,')
    expect(lines[2]).toBe('task,Sapatas,Concreto,1,1,,,2026-12-08,pt,,,,2026-12-20,pt')
    expect(lines[3]).toBe('note,Ver o traço,,,,,,,,,,,,')
    expect(lines[4]).toBe('task,Armadura,,4,2,,,2026-12-08 15:00,pt,,45,minute,,')
    expect(lines[5]).toBe('section,Fundação,,,,,,,,,,,,')
    expect(lines[6]).toBe('task,Regar,,4,1,,,todo dia,pt,,,,,')
  })

  it('datas relativas, como no original: amanhã vira "+1 dia"', () => {
    const csv = projectToCsv({ project, sections, tasks, comments, relativeDates: true, now })
    expect(csv).toContain('task,Sapatas,Concreto,1,1,,,+1 dia,pt,,,,+13 dias,pt')
    expect(parseQuickAdd('X +1 dia', { now }).dueDate).toBe('2026-12-08')
    expect(parseQuickAdd('X +13 dias', { now }).dueDate).toBe('2026-12-20')
  })

  it('o CSV gerado volta igual pela importação', () => {
    const data = parseTodoistCsv(projectToCsv({ project, sections, tasks, comments, relativeDates: true, now }), 'Obra', now)
    expect(data.sections.map((section) => section.name)).toEqual(['Fundação'])
    const byContent = new Map(data.tasks.map((task) => [task.content, task]))
    expect(byContent.get('Sapatas')).toMatchObject({ priority: 1, dueDate: '2026-12-08', deadline: '2026-12-20', description: 'Concreto', comments: ['Ver o traço'] })
    expect(byContent.get('Armadura')).toMatchObject({ priority: 4, durationAmount: 45, parentKey: byContent.get('Sapatas')!.key })
    expect(byContent.get('Regar')).toMatchObject({ recurrence: 'FREQ=DAILY', sectionKey: data.sections[0].key })
    expect(data.projects[0].viewStyle).toBe('board')
  })

  it('PRIORITY do CSV: 1 é p1, como diz a ajuda do original', () => {
    const data = parseTodoistCsv('TYPE,CONTENT,PRIORITY\ntask,Alta,1\ntask,Baixa,4\n', 'X', now)
    expect(data.tasks.map((task) => task.priority)).toEqual([1, 4])
  })
})
