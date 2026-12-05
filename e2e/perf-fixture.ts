import { writeFileSync } from 'node:fs'

interface PerformanceOptions {
  count: number
  projects?: number
}

const BASE_DATE = '2026-01-01T00:00:00.000Z'

/**
 * Creates a valid ReaDo backup with a large number of inbox tasks. The backup
 * is imported by the packaged app before launch, so performance tests measure
 * the real SQLite/renderer startup path instead of an in-memory fixture.
 */
export function writePerformanceBackup(
  filePath: string,
  { count, projects = 20 }: PerformanceOptions
): void {
  const projectRows = Array.from({ length: projects }, (_, index) => ({
    id: `perf-project-${String(index + 1).padStart(2, '0')}`,
    name: `Projeto de performance ${String(index + 1).padStart(2, '0')}`,
    color: 'charcoal',
    parent_id: null,
    child_order: index + 1,
    is_favorite: 0,
    view_style: 'list',
    created_at: BASE_DATE,
    updated_at: BASE_DATE,
    deleted_at: null,
    archived_at: null
  }))

  const taskRows = Array.from({ length: count }, (_, index) => {
    const number = String(index).padStart(5, '0')
    return {
      id: `perf-task-${number}`,
      content: `Tarefa de performance ${number} ${
        index % 10 === 0 ? 'relatório' : 'rotina'
      }`,
      description: index % 100 === 0 ? `Descrição de carga ${number}` : '',
      project_id: null,
      section_id: null,
      parent_id: null,
      priority: (index % 4) + 1,
      due_date: null,
      due_datetime: null,
      due_timezone: null,
      due_string: null,
      is_recurring: 0,
      recurrence: null,
      child_order: index + 1,
      is_completed: 0,
      completed_at: null,
      created_at: BASE_DATE,
      updated_at: BASE_DATE,
      deleted_at: null,
      archived_at: null
    }
  })

  const backup = {
    formatVersion: 1,
    appVersion: '0.3.0',
    exportedAt: BASE_DATE,
    tables: {
      projects: projectRows,
      sections: [],
      labels: [],
      filters: [],
      templates: [],
      tasks: taskRows,
      task_labels: [],
      comments: [],
      attachments: [],
      reminders: [],
      settings: []
    },
    files: {}
  }

  writeFileSync(filePath, JSON.stringify(backup), 'utf8')
}
