import { readFileSync, writeFileSync } from 'node:fs'
import { basename, extname } from 'node:path'
import type { Template } from '@shared/types'
import { dialog } from 'electron'
import { csvFileName, projectToCsv } from '@shared/project-csv'
import { parseTodoistCsv, type TodoistImportData, type TodoistImportSummary } from '@shared/todoist-import'
import { AppError } from '@shared/errors'
import { projectLayout } from '@shared/view-options'
import { getSettings } from './db/settings'
import { listComments } from './db/comments'
import { getProject } from './db/projects'
import { listSections } from './db/sections'
import { listTasks } from './db/tasks'
import { createTemplateFromImport } from './db/templates'
import { mainT } from './i18n'
import { applyTodoistImport } from './todoist-import-core'

/** "Exportar para CSV" (plan E49a): the project in the original's format, where chosen. */
export async function exportProjectCsv(projectId: string, relativeDates: boolean): Promise<{ path: string | null }> {
  const project = getProject(projectId)
  if (!project) throw new AppError('project.notFound', 'Projeto não encontrado')
  const tasks = listTasks().filter((task) => task.projectId === projectId)
  const comments = new Map<string, string[]>()
  for (const task of tasks) {
    const texts = listComments(task.id).map((comment) => comment.content).filter(Boolean)
    if (texts.length > 0) comments.set(task.id, texts)
  }
  const csv = projectToCsv({
    project: { name: project.name, viewStyle: projectLayout(project, getSettings().viewOptions) },
    sections: listSections().filter((section) => section.projectId === projectId),
    tasks,
    comments,
    relativeDates,
    now: new Date(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
  })
  const result = await dialog.showSaveDialog({
    title: mainT()('projectCsv.exportTitle'),
    defaultPath: csvFileName(project.name),
    filters: [{ name: 'CSV', extensions: ['csv'] }]
  })
  if (result.canceled || !result.filePath) return { path: null }
  writeFileSync(result.filePath, csv, 'utf8')
  return { path: result.filePath }
}

/**
 * The file chosen in the dialog, kept here: the renderer only confirms, so
 * it can never name a file of its own to import.
 */
let pending: TodoistImportData | null = null

/** "Importar de CSV" (plan E49b), step 1: choose the file and count what it brings. */
export async function pickProjectCsv(): Promise<{ sections: number; tasks: number; warnings: number } | null> {
  const result = await dialog.showOpenDialog({
    title: mainT()('projectCsv.importTitle'),
    properties: ['openFile'],
    filters: [{ name: 'CSV', extensions: ['csv'] }]
  })
  if (result.canceled || result.filePaths.length === 0) return null
  // A wrong format throws, and nothing is imported (as the original).
  pending = parseTodoistCsv(readFileSync(result.filePaths[0], 'utf8'), undefined, new Date())
  return { sections: pending.sections.length, tasks: pending.tasks.length, warnings: pending.warnings.length }
}

/** Step 2: into the project, as one undo step. */
export function applyProjectCsv(projectId: string): TodoistImportSummary {
  if (!pending) throw new AppError('projectCsv.nothingPicked', 'Nenhum arquivo escolhido')
  if (!getProject(projectId)) throw new AppError('project.notFound', 'Projeto não encontrado')
  const data = pending
  pending = null
  return applyTodoistImport(data, { targetProjectId: projectId })
}

/** "Importar CSV como modelo" (plan E49c): the template takes the file's name. */
export async function importTemplateCsv(): Promise<Template | null> {
  const result = await dialog.showOpenDialog({
    title: mainT()('projectCsv.templateTitle'),
    properties: ['openFile'],
    filters: [{ name: 'CSV', extensions: ['csv'] }]
  })
  if (result.canceled || result.filePaths.length === 0) return null
  const file = result.filePaths[0]
  const name = basename(file, extname(file))
  return createTemplateFromImport(name, parseTodoistCsv(readFileSync(file, 'utf8'), name, new Date()))
}
