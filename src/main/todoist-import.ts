import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { dialog } from 'electron'
import {
  parseTodoistCsv,
  parseTodoistJson,
  type TodoistImportTask,
  type TodoistImportSummary,
  type TodoistImportData
} from '@shared/todoist-import'
import { createProject } from './db/projects'
import { createSection } from './db/sections'
import { createTask, toggleTask } from './db/tasks'

function taskDepth(
  task: TodoistImportTask,
  byKey: Map<string, TodoistImportTask>,
  seen = new Set<string>()
): number {
  if (!task.parentKey || seen.has(task.key)) return 0
  const parent = byKey.get(task.parentKey)
  if (!parent) return 0
  seen.add(task.key)
  return 1 + taskDepth(parent, byKey, seen)
}

function applyImport(data: TodoistImportData): TodoistImportSummary {
  const projectIdByKey = new Map<string, string>()
  for (const project of data.projects) {
    const created = createProject({ name: project.name, color: project.color })
    projectIdByKey.set(project.key, created.id)
  }

  const sectionIdByKey = new Map<string, string>()
  for (const section of data.sections) {
    const projectId = projectIdByKey.get(section.projectKey)
    if (!projectId) continue
    const created = createSection({ projectId, name: section.name })
    sectionIdByKey.set(section.key, created.id)
  }

  const byKey = new Map(data.tasks.map((task) => [task.key, task]))
  const tasks = [...data.tasks].sort((a, b) => {
    const depth = taskDepth(a, byKey) - taskDepth(b, byKey)
    return depth || a.order - b.order
  })

  const taskIdByKey = new Map<string, string>()
  const labelNames = new Set<string>()
  let importedTasks = 0

  for (const task of tasks) {
    const projectId =
      projectIdByKey.get(task.projectKey) ??
      (data.projects[0] ? projectIdByKey.get(data.projects[0].key) : undefined)
    if (!projectId) continue

    const sectionId = task.sectionKey
      ? (sectionIdByKey.get(task.sectionKey) ?? null)
      : null
    const parentId = task.parentKey
      ? (taskIdByKey.get(task.parentKey) ?? null)
      : null

    for (const label of task.labels) labelNames.add(label)
    const created = createTask({
      content: task.content,
      description: task.description,
      projectId,
      sectionId,
      parentId,
      priority: task.priority,
      dueDate: task.dueDate,
      dueDatetime: task.dueDatetime,
      labelNames: task.labels
    })
    taskIdByKey.set(task.key, created.id)
    importedTasks += 1

    if (task.completed) {
      toggleTask({ id: created.id, completed: true })
    }
  }

  return {
    projects: data.projects.length,
    sections: data.sections.length,
    tasks: importedTasks,
    labels: labelNames.size,
    warnings: data.warnings
  }
}

export function importTodoistFile(
  filePath: string,
  projectName?: string
): TodoistImportSummary {
  const text = readFileSync(filePath, 'utf8')
  const extension = basename(filePath).toLowerCase()
  const data =
    extension.endsWith('.csv') || (!text.trimStart().startsWith('{') && !text.trimStart().startsWith('['))
      ? parseTodoistCsv(text, projectName ?? basename(filePath, '.csv'))
      : parseTodoistJson(text)
  return applyImport(data)
}

export async function pickAndImportTodoist(): Promise<TodoistImportSummary | null> {
  const result = await dialog.showOpenDialog({
    title: 'Importar do Todoist',
    properties: ['openFile'],
    filters: [
      { name: 'Exportação do Todoist', extensions: ['csv', 'json'] },
      { name: 'CSV', extensions: ['csv'] },
      { name: 'JSON', extensions: ['json'] }
    ]
  })
  if (result.canceled || result.filePaths.length === 0) return null
  return importTodoistFile(result.filePaths[0])
}
