import { readFileSync } from 'node:fs'
import { basename, extname } from 'node:path'
import { normalizeText } from '@shared/text'
import {
  parseTodoistCsv,
  parseTodoistJson,
  type TodoistImportData,
  type TodoistImportSummary,
  type TodoistImportTask
} from '@shared/todoist-import'
import { MAX_TASK_LEVELS } from '@shared/tree'
import { mutation } from './db/helpers'
import { createProject } from './db/projects'
import { createSection } from './db/sections'
import { createTask } from './db/tasks'

/**
 * Depth of each task (0 = top level) through the parents being imported.
 * Iterative, so a long or cyclic chain in a bad file cannot overflow the
 * stack; a cycle restarts at the top level, and so does a missing parent.
 */
export function taskDepths(tasks: TodoistImportTask[]): Map<string, number> {
  const byKey = new Map(tasks.map((task) => [task.key, task]))
  const depths = new Map<string, number>()
  for (const start of tasks) {
    const path: TodoistImportTask[] = []
    const onPath = new Set<string>()
    let current: TodoistImportTask | undefined = start
    while (current && !depths.has(current.key) && !onPath.has(current.key)) {
      path.push(current)
      onPath.add(current.key)
      current = current.parentKey ? byKey.get(current.parentKey) : undefined
    }
    let depth = current && depths.has(current.key) ? (depths.get(current.key) as number) : -1
    for (let index = path.length - 1; index >= 0; index -= 1) {
      depth += 1
      depths.set(path[index].key, depth)
    }
  }
  return depths
}

/**
 * Creates the import in one transaction and one undo step (plan E35a): it
 * all goes in, or nothing does. Parents come before children; a subtask
 * deeper than ReaDo's 5 levels goes under its ancestor at level 4, with a
 * warning, instead of failing the whole import.
 */
export function applyTodoistImport(data: TodoistImportData): TodoistImportSummary {
  return mutation(
    'todoist.import',
    () => {
      const warnings = [...data.warnings]
      const projectIdByKey = new Map<string, string>()
      for (const project of data.projects) {
        projectIdByKey.set(project.key, createProject({ name: project.name, color: project.color }).id)
      }

      const sectionIdByKey = new Map<string, string>()
      for (const section of data.sections) {
        const projectId = projectIdByKey.get(section.projectKey)
        if (projectId) sectionIdByKey.set(section.key, createSection({ projectId, name: section.name }).id)
      }

      const byKey = new Map(data.tasks.map((task) => [task.key, task]))
      const depths = taskDepths(data.tasks)
      const depthOf = (task: TodoistImportTask): number => depths.get(task.key) ?? 0
      const ordered = [...data.tasks].sort((a, b) => depthOf(a) - depthOf(b) || a.order - b.order)
      const fallbackProjectId = data.projects[0] ? projectIdByKey.get(data.projects[0].key) : undefined
      const taskIdByKey = new Map<string, string>()
      const labelNames = new Set<string>()

      for (const task of ordered) {
        const projectId = projectIdByKey.get(task.projectKey) ?? fallbackProjectId
        if (!projectId) continue

        let parent = task.parentKey ? byKey.get(task.parentKey) : undefined
        if (depthOf(task) >= MAX_TASK_LEVELS) {
          while (parent && depthOf(parent) > MAX_TASK_LEVELS - 2) {
            parent = parent.parentKey ? byKey.get(parent.parentKey) : undefined
          }
          warnings.push({ code: 'tooDeep', task: task.content })
        }

        for (const label of task.labels) labelNames.add(normalizeText(label))
        const created = createTask({
          content: task.content,
          description: task.description,
          projectId,
          sectionId: task.sectionKey ? (sectionIdByKey.get(task.sectionKey) ?? null) : null,
          parentId: parent ? (taskIdByKey.get(parent.key) ?? null) : null,
          priority: task.priority,
          dueDate: task.dueDate,
          deadline: task.deadline,
          durationAmount: task.durationAmount,
          durationUnit: task.durationUnit,
          dueDatetime: task.dueDatetime,
          dueString: task.dueString,
          recurrence: task.recurrence,
          labelNames: task.labels
        })
        taskIdByKey.set(task.key, created.id)
      }

      return {
        projects: projectIdByKey.size,
        sections: sectionIdByKey.size,
        tasks: taskIdByKey.size,
        labels: labelNames.size,
        skipped: data.skipped,
        warnings
      }
    },
    { count: data.tasks.length }
  )
}

/** Reads a Todoist CSV or JSON export (by extension, else by content). */
export function readTodoistFile(filePath: string, projectName?: string, now = new Date()): TodoistImportData {
  const text = readFileSync(filePath, 'utf8')
  const extension = extname(filePath).toLowerCase()
  const start = text.replace(/^﻿/, '').trimStart()
  const json = extension === '.json' || (extension !== '.csv' && (start.startsWith('{') || start.startsWith('[')))
  return json
    ? parseTodoistJson(text, now)
    : parseTodoistCsv(text, projectName ?? basename(filePath, extname(filePath)), now)
}

export function importTodoistFile(filePath: string, projectName?: string): TodoistImportSummary {
  return applyTodoistImport(readTodoistFile(filePath, projectName))
}
