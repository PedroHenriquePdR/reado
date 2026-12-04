import type { Label, Project, Section, Task } from '@shared/types'
import { taskDueDateKey } from './format'

export type SearchResult =
  | { type: 'task'; task: Task; subtitle: string }
  | { type: 'project'; project: Project }
  | { type: 'label'; label: Label }
  | { type: 'section'; section: Section; project?: Project }

export interface SearchSource {
  tasks: Task[]
  projects: Project[]
  sections: Section[]
  labels: Label[]
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function taskScore(task: Task, query: string, projectName: string): number {
  const content = normalize(task.content)
  const description = normalize(task.description)
  const project = normalize(projectName)

  if (content === query) return 0
  if (content.startsWith(query)) return 1
  if (content.includes(query)) return 2
  if (project.includes(query)) return 3
  if (description.includes(query)) return 4
  return Number.POSITIVE_INFINITY
}

export function searchAll(query: string, source: SearchSource, limit = 12): SearchResult[] {
  const normalized = normalize(query)
  const projectsById = new Map(source.projects.map((project) => [project.id, project]))
  const labelsById = new Map(source.labels.map((label) => [label.id, label]))

  const taskResults = source.tasks
    .map((task) => {
      const projectName = task.projectId
        ? (projectsById.get(task.projectId)?.name ?? '')
        : 'Caixa de entrada'
      const labelNames = task.labelIds
        .map((id) => labelsById.get(id)?.name ?? '')
        .filter(Boolean)
      const score = normalized
        ? Math.min(
            taskScore(task, normalized, projectName),
            ...labelNames.map((name) => (normalize(name).includes(normalized) ? 3 : Infinity))
          )
        : 0
      return { task, projectName, score }
    })
    .filter((entry) => !normalized || Number.isFinite(entry.score))
    .sort((a, b) => {
      if (!normalized) {
        if (a.task.isCompleted !== b.task.isCompleted) return a.task.isCompleted ? 1 : -1
        return b.task.updatedAt.localeCompare(a.task.updatedAt)
      }
      if (a.score !== b.score) return a.score - b.score
      if (a.task.isCompleted !== b.task.isCompleted) return a.task.isCompleted ? 1 : -1
      const aDue = taskDueDateKey(a.task) ?? '9999-12-31'
      const bDue = taskDueDateKey(b.task) ?? '9999-12-31'
      return aDue.localeCompare(bDue) || a.task.content.localeCompare(b.task.content)
    })
    .slice(0, limit)
    .map<SearchResult>(({ task, projectName }) => ({
      type: 'task',
      task,
      subtitle: projectName
    }))

  if (!normalized) {
    return taskResults
  }

  const projectResults = source.projects
    .filter((project) => normalize(project.name).includes(normalized))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 5)
    .map<SearchResult>((project) => ({ type: 'project', project }))

  const labelResults = source.labels
    .filter((label) => normalize(label.name).includes(normalized))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 5)
    .map<SearchResult>((label) => ({ type: 'label', label }))

  const sectionResults = source.sections
    .filter((section) => normalize(section.name).includes(normalized))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 5)
    .map<SearchResult>((section) => ({
      type: 'section',
      section,
      project: projectsById.get(section.projectId)
    }))

  return [...taskResults, ...projectResults, ...labelResults, ...sectionResults]
}
