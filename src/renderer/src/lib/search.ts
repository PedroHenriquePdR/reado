import { startsWithFilterPrefix } from './filter'
import { uiT } from './locale'
import { normalizeText as normalize } from '@shared/text'
import type { Filter, Label, Project, Section, Task } from '@shared/types'
import { taskDueDateKey } from './format'

export type SearchResult =
  /** `commentSnippet`: found in a comment (plan E19c), with the text around it. */
  | { type: 'task'; task: Task; subtitle: string; commentSnippet?: string }
  | { type: 'project'; project: Project }
  | { type: 'label'; label: Label }
  | { type: 'section'; section: Section; project?: Project }
  | { type: 'filter'; filter: Filter }

export interface SearchSource {
  tasks: Task[]
  projects: Project[]
  sections: Section[]
  labels: Label[]
  /** Saved filters, found by name (plan E46). */
  filters?: Filter[]
  /** Tasks found by the text of a comment (from the main process), with the snippet. */
  commentMatches?: Map<string, string>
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
        : uiT()('sidebar.inbox')
      const labelNames = task.labelIds
        .map((id) => labelsById.get(id)?.name ?? '')
        .filter(Boolean)
      const commentSnippet = normalized ? source.commentMatches?.get(task.id) : undefined
      const score = normalized
        ? Math.min(
            // The Inbox has no name of its own to match (E32.9).
            taskScore(task, normalized, task.projectId ? projectName : ''),
            ...labelNames.map((name) => (normalize(name).includes(normalized) ? 3 : Infinity)),
            // After the title, project, labels and description (plan E19c).
            commentSnippet !== undefined ? 5 : Infinity
          )
        : 0
      return { task, projectName, score, commentSnippet }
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
    .map<SearchResult>(({ task, projectName, score, commentSnippet }) => ({
      type: 'task',
      task,
      subtitle: projectName,
      ...(score === 5 && commentSnippet !== undefined ? { commentSnippet } : {})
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

  const filterResults = (source.filters ?? [])
    .filter((filter) => normalize(filter.name).includes(normalized))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 5)
    .map<SearchResult>((filter) => ({ type: 'filter', filter }))

  return [...taskResults, ...projectResults, ...labelResults, ...sectionResults, ...filterResults]
}

/**
 * A query in the filter syntax (plan E46c: #, ##, /, @, %, *, &, |, !): the
 * search runs it through the filter engine instead of matching text.
 */
export function looksLikeFilterQuery(query: string): boolean {
  const text = query.trim()
  return startsWithFilterPrefix(text) || /^№(?="|[\p{N}_-]*\p{L})/u.test(text) || /^[#@%/!*(]/.test(text) || /\s[&|]\s|[&|]/.test(text)
}

const RECENT_KEY = 'reado.recentSearches'
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>

/** The last 5 searches, newest first (plan E46e). */
export function recentSearches(storage: Storage | undefined = globalThis.localStorage): string[] {
  try {
    const value = JSON.parse(storage?.getItem(RECENT_KEY) || '[]') as unknown
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string').slice(0, 5) : []
  } catch {
    return []
  }
}

export function rememberSearch(query: string, storage: Storage | undefined = globalThis.localStorage): void {
  const text = query.trim()
  if (!text) return
  const next = [text, ...recentSearches(storage).filter((item) => item !== text)].slice(0, 5)
  try {
    storage?.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    // Not critical: the list starts over next time.
  }
}
