import { writeFileSync } from 'node:fs'

const BASE_DATE = '2026-01-01T00:00:00.000Z'

/** Backup used to exercise incremental merge, label remapping and idempotency. */
export function writeMergeBackup(filePath: string): void {
  const backup = {
    formatVersion: 1,
    appVersion: '0.2.0',
    exportedAt: BASE_DATE,
    tables: {
      projects: [
        {
          id: 'merge-project',
          name: 'Projeto Mesclado',
          color: 'blue',
          parent_id: null,
          child_order: 100,
          is_favorite: 0,
          view_style: 'list',
          created_at: BASE_DATE,
          updated_at: BASE_DATE,
          deleted_at: null,
          archived_at: null
        }
      ],
      sections: [],
      labels: [
        {
          id: 'merge-label-existing',
          name: 'etiqueta-existente',
          color: 'red',
          is_favorite: 0,
          label_order: 100,
          created_at: BASE_DATE,
          updated_at: BASE_DATE,
          deleted_at: null
        },
        {
          id: 'merge-label-new',
          name: 'etiqueta-nova',
          color: 'green',
          is_favorite: 0,
          label_order: 101,
          created_at: BASE_DATE,
          updated_at: BASE_DATE,
          deleted_at: null
        }
      ],
      filters: [],
      templates: [],
      tasks: [
        {
          id: 'merge-task',
          content: 'Tarefa mesclada',
          description: '',
          project_id: 'merge-project',
          section_id: null,
          parent_id: null,
          priority: 2,
          due_date: null,
          due_datetime: null,
          due_timezone: null,
          due_string: null,
          is_recurring: 0,
          recurrence: null,
          child_order: 100,
          is_completed: 0,
          completed_at: null,
          created_at: BASE_DATE,
          updated_at: BASE_DATE,
          deleted_at: null,
          archived_at: null
        }
      ],
      task_labels: [
        { task_id: 'merge-task', label_id: 'merge-label-existing' },
        { task_id: 'merge-task', label_id: 'merge-label-new' }
      ],
      comments: [],
      attachments: [],
      reminders: [],
      settings: []
    },
    files: {}
  }
  writeFileSync(filePath, JSON.stringify(backup), 'utf8')
}
