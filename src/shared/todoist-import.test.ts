import { describe, expect, it } from 'vitest'
import { mapTodoistPriority, parseTodoistCsv, parseTodoistJson } from './todoist-import'

describe('importação Todoist CSV', () => {
  const csv = `TYPE,CONTENT,DESCRIPTION,PRIORITY,INDENT,DATE
section,"Trabalho","",1,1,
task,"Tarefa, principal","desc",4,1,2026-12-10
task,"Subtarefa","",2,2,
note,"Nota importante","",1,3,
task,"Outra tarefa","",1,1,
`

  it('mapeia seções, tarefas, subtarefas e notas', () => {
    const data = parseTodoistCsv(csv, 'Projeto CSV')
    expect(data.projects[0].name).toBe('Projeto CSV')
    expect(data.sections).toHaveLength(1)
    expect(data.sections[0].name).toBe('Trabalho')
    expect(data.tasks).toHaveLength(3)
    expect(data.tasks[0].content).toBe('Tarefa, principal')
    expect(data.tasks[0].priority).toBe(1)
    expect(data.tasks[0].dueDate).toBe('2026-12-10')
    expect(data.tasks[1].parentKey).toBe(data.tasks[0].key)
    expect(data.tasks[1].sectionKey).toBe(data.sections[0].key)
    expect(data.tasks[2].parentKey).toBeNull()
  })

  it('anexa notas à tarefa imediatamente anterior', () => {
    const data = parseTodoistCsv(csv, 'Projeto CSV')
    expect(data.tasks[1].description).toBe('Nota importante')
  })

  it('mapeia prioridades Todoist para o padrão do ReaDo', () => {
    expect(mapTodoistPriority(4)).toBe(1)
    expect(mapTodoistPriority(3)).toBe(2)
    expect(mapTodoistPriority(2)).toBe(3)
    expect(mapTodoistPriority(1)).toBe(4)
    expect(mapTodoistPriority('P2')).toBe(2)
  })
})

describe('importação Todoist JSON', () => {
  const json = JSON.stringify({
    projects: [{ id: 'p1', name: 'Projeto JSON', color: 'red', child_order: 1 }],
    sections: [{ id: 's1', project_id: 'p1', name: 'Seção JSON', section_order: 1 }],
    labels: [{ id: 'l1', name: 'urgente', color: 'red' }],
    items: [
      {
        id: 't1',
        content: 'Tarefa pai',
        description: 'desc',
        project_id: 'p1',
        section_id: 's1',
        priority: 4,
        child_order: 1,
        labels: ['l1'],
        due: { date: '2026-12-15' }
      },
      {
        id: 't2',
        content: 'Tarefa filha',
        project_id: 'p1',
        section_id: 's1',
        parent_id: 't1',
        priority: 1,
        child_order: 2
      },
      {
        id: 't3',
        content: 'Tarefa concluída',
        project_id: 'p1',
        checked: true
      }
    ],
    notes: [{ item_id: 't1', content: 'Nota do JSON' }]
  })

  it('mapeia projetos, seções, labels, due e subtarefas', () => {
    const data = parseTodoistJson(json)
    expect(data.projects[0].name).toBe('Projeto JSON')
    expect(data.sections[0].name).toBe('Seção JSON')
    expect(data.tasks).toHaveLength(2)
    expect(data.tasks[0].labels).toEqual(['urgente'])
    expect(data.tasks[0].priority).toBe(1)
    expect(data.tasks[0].dueDate).toBe('2026-12-15')
    expect(data.tasks[0].description).toContain('Nota do JSON')
    expect(data.tasks[1].parentKey).toBe(data.tasks[0].key)
    expect(data.warnings.some((warning) => warning.includes('concluída'))).toBe(true)
  })

  it('cria projeto padrão quando só há tarefas', () => {
    const data = parseTodoistJson(
      JSON.stringify({ tasks: [{ id: 1, content: 'Tarefa solta' }] })
    )
    expect(data.projects).toHaveLength(1)
    expect(data.tasks[0].projectKey).toBe(data.projects[0].key)
  })
})
