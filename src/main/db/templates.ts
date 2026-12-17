import type { TodoistImportData, TodoistImportTask } from '@shared/todoist-import'
import { asc, eq } from 'drizzle-orm'
import type { CreateProjectFromTemplateInput, CreateTemplateInput } from '@shared/api'
import { isViewLayout, projectLayout, type ViewLayout } from '@shared/view-options'
import { getSettings } from './settings'
import type { Priority, Project, Task, Template } from '@shared/types'
import { getDatabase, getSqlite } from './database'
import { mutation, newId, nowIso } from './helpers'
import { listLabels } from './labels'
import { createProject, getProject } from './projects'
import { getProjectSnapshot } from './project-snapshots'
import { createSection, listSections } from './sections'
import { createTask, listTasks } from './tasks'
import { templates } from './schema'
import { AppError } from '@shared/errors'
import { logRows, readRows } from './rows'

interface TemplateTaskData {
  content: string
  description: string
  priority: Priority
  labelNames: string[]
  children: TemplateTaskData[]
}

interface TemplateSectionData {
  name: string
  tasks: TemplateTaskData[]
}

interface TemplateData {
  layout?: ViewLayout
  sections: TemplateSectionData[]
  unsectioned: TemplateTaskData[]
}

function parseData(value: string): TemplateData {
  try {
    const parsed = JSON.parse(value) as Partial<TemplateData>
    return {
      layout: isViewLayout(parsed.layout) ? parsed.layout : undefined,
      sections: Array.isArray(parsed.sections) ? parsed.sections : [],
      unsectioned: Array.isArray(parsed.unsectioned) ? parsed.unsectioned : []
    }
  } catch {
    return { sections: [], unsectioned: [] }
  }
}

function countTasks(tasks: TemplateTaskData[]): number {
  return tasks.reduce((total, task) => total + 1 + countTasks(task.children), 0)
}

function toTemplate(row: typeof templates.$inferSelect, data: TemplateData): Template {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    color: row.color,
    sectionCount: data.sections.length,
    taskCount:
      countTasks(data.unsectioned) +
      data.sections.reduce((total, section) => total + countTasks(section.tasks), 0),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}

export function listTemplates(): Template[] {
  return getDatabase()
    .select()
    .from(templates)
    .orderBy(asc(templates.createdAt))
    .all()
    .map((row) => toTemplate(row, parseData(row.data)))
}

export function createTemplateFromProject(input: CreateTemplateInput): Template {
  const project = existingProject(input.projectId)

  const name = input.name.trim()
  if (!name) throw new Error('O nome do template é obrigatório')

  const projectSections = listSections()
    .filter((section) => section.projectId === project.id)
    .sort((a, b) => a.sectionOrder - b.sectionOrder)
  const projectTasks = listTasks().filter(
    (task) => task.projectId === project.id && !task.isCompleted
  )
  const labels = new Map(listLabels().map((label) => [label.id, label.name]))
  const taskIds = new Set(projectTasks.map((task) => task.id))
  const children = new Map<string, Task[]>()
  const roots: Task[] = []

  for (const task of projectTasks) {
    if (task.parentId && taskIds.has(task.parentId)) {
      const list = children.get(task.parentId) ?? []
      list.push(task)
      children.set(task.parentId, list)
    } else {
      roots.push(task)
    }
  }

  const toTaskData = (task: Task): TemplateTaskData => ({
    content: task.content,
    description: task.description,
    priority: task.priority,
    labelNames: task.labelIds.map((id) => labels.get(id)).filter((value): value is string => Boolean(value)),
    children: (children.get(task.id) ?? [])
      .sort((a, b) => a.childOrder - b.childOrder)
      .map(toTaskData)
  })

  const data: TemplateData = {
    layout: projectLayout(project, getSettings().viewOptions),
    sections: projectSections.map((section) => ({
      name: section.name,
      tasks: roots
        .filter((task) => task.sectionId === section.id)
        .sort((a, b) => a.childOrder - b.childOrder)
        .map(toTaskData)
    })),
    unsectioned: roots
      .filter((task) => !task.sectionId)
      .sort((a, b) => a.childOrder - b.childOrder)
      .map(toTaskData)
  }

  const connection = getSqlite()
  const id = newId()
  const timestamp = nowIso()
  getDatabase()
    .insert(templates)
    .values({
      id,
      name,
      description: input.description?.trim() ?? '',
      color: project.color,
      data: JSON.stringify(data),
      createdAt: timestamp,
      updatedAt: timestamp
    })
    .run()
  logRows('template', id, 'create', 'template.create', [], readRows('template', [id], connection), connection)

  const row = getDatabase().select().from(templates).where(eq(templates.id, id)).get()
  if (!row) throw new Error('Falha ao criar o template')
  return toTemplate(row, data)
}

/**
 * A template from an imported file (plan E49c: "modelo a partir de CSV"):
 * its sections, tasks and subtasks, without dates, as "Salvar como template".
 */
export function createTemplateFromImport(name: string, data: TodoistImportData): Template {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('O nome do template é obrigatório')
  const children = new Map<string | null, TodoistImportTask[]>()
  for (const task of data.tasks) children.set(task.parentKey, [...(children.get(task.parentKey) ?? []), task])
  const toTaskData = (task: TodoistImportTask): TemplateTaskData => ({
    content: task.content,
    description: task.description,
    priority: task.priority,
    labelNames: task.labels,
    children: (children.get(task.key) ?? []).sort((a, b) => a.order - b.order).map(toTaskData)
  })
  const roots = (children.get(null) ?? []).sort((a, b) => a.order - b.order)
  const templateData: TemplateData = {
    layout: data.projects[0]?.viewStyle,
    sections: data.sections.map((section) => ({
      name: section.name,
      tasks: roots.filter((task) => task.sectionKey === section.key).map(toTaskData)
    })),
    unsectioned: roots.filter((task) => !task.sectionKey).map(toTaskData)
  }
  const connection = getSqlite()
  const id = newId()
  const timestamp = nowIso()
  getDatabase()
    .insert(templates)
    .values({ id, name: trimmed, description: '', color: data.projects[0]?.color ?? 'charcoal', data: JSON.stringify(templateData), createdAt: timestamp, updatedAt: timestamp })
    .run()
  logRows('template', id, 'create', 'template.create', [], readRows('template', [id], connection), connection)
  const row = getDatabase().select().from(templates).where(eq(templates.id, id)).get()
  if (!row) throw new Error('Falha ao criar o template')
  return toTemplate(row, templateData)
}

/** Creates the project, sections and tasks as one transaction and undo step. */
export function createProjectFromTemplate(input: CreateProjectFromTemplateInput): Project {
  return mutation('template.apply', () => applyTemplate(input))
}

function applyTemplate(input: CreateProjectFromTemplateInput): Project {
  const row = getDatabase()
    .select()
    .from(templates)
    .where(eq(templates.id, input.templateId))
    .get()
  if (!row) throw new AppError('template.notFound', 'Template não encontrado')

  const data = parseData(row.data)
  const project = input.projectId ? existingProject(input.projectId) : newProject(input.name, row.color, data.layout)

  const createTaskData = (
    task: TemplateTaskData,
    sectionId: string | null,
    parentId: string | null
  ): void => {
    const created = createTask({
      content: task.content,
      description: task.description,
      projectId: project.id,
      sectionId,
      parentId,
      priority: task.priority,
      labelNames: task.labelNames
    })
    for (const child of task.children) {
      createTaskData(child, sectionId, created.id)
    }
  }

  for (const section of data.sections) {
    const createdSection = createSection({ projectId: project.id, name: section.name })
    for (const task of section.tasks) {
      createTaskData(task, createdSection.id, null)
    }
  }
  for (const task of data.unsectioned) {
    createTaskData(task, null, null)
  }

  return project
}

function newProject(rawName: string, color: string, viewStyle?: ViewLayout): Project {
  const name = rawName.trim()
  if (!name) throw new Error('O nome do projeto é obrigatório')
  return createProject({ name, color, viewStyle })
}

/** An open project to save as a template or receive one (plan E55). */
function existingProject(id: string): Project {
  const project = getProject(id)
  if (!project || getProjectSnapshot(id)?.archivedAt) {
    throw new AppError('project.notFound', 'Projeto não encontrado')
  }
  return project
}

export function deleteTemplate(id: string): void {
  const connection = getSqlite()
  const before = readRows('template', [id], connection)
  if (!before.length) throw new AppError('template.notFound', 'Template não encontrado')
  connection.prepare('DELETE FROM templates WHERE id = ?').run(id)
  // Undo writes the whole row back (plan E24).
  logRows('template', id, 'delete', 'template.delete', before, [], connection)
}
