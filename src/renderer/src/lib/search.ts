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

function taskScore(task: Task, query: string, projects: Set<string>, labels: Set<string>): number {
  const content = normalize(task.content)
  if (content === query) return 0
  if (content.startsWith(query)) return 1
  if (content.includes(query)) return 2
  // Only real project names match, never the translated Inbox label (E32.9).
  if (task.projectId && projects.has(task.projectId)) return 3
  for (const id of task.labelIds) if (labels.has(id)) return 3
  if (task.description && normalize(task.description).includes(query)) return 4
  return Infinity
}

export function searchAll(query: string, source: SearchSource, limit = 12): SearchResult[] {
  const normalized = normalize(query)
  // These indexes live for one search so edits appear on the next keystroke.
  const projectsById = new Map(source.projects.map((project) => [project.id, project]))
  const matchingProjects = normalized ? source.projects.filter((p) => normalize(p.name).includes(normalized)) : []
  const matchingLabels = normalized ? source.labels.filter((l) => normalize(l.name).includes(normalized)) : []
  const projects = new Set(matchingProjects.map((project) => project.id))
  const labels = new Set(matchingLabels.map((label) => label.id))

  const found: { task: Task; score: number; commentSnippet?: string }[] = []
  for (const task of source.tasks) {
    const score = normalized ? taskScore(task, normalized, projects, labels) : 0
    if (score !== Infinity) {
      found.push({ task, score })
    } else {
      const commentSnippet = source.commentMatches?.get(task.id)
      if (commentSnippet !== undefined) found.push({ task, score: 5, commentSnippet })
    }
  }

  const taskResults = found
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
    .map<SearchResult>(({ task, commentSnippet }) => ({
      type: 'task',
      task,
      subtitle: task.projectId ? (projectsById.get(task.projectId)?.name ?? '') : uiT()('sidebar.inbox'),
      ...(commentSnippet !== undefined ? { commentSnippet } : {})
    }))

  if (!normalized) {
    return taskResults
  }

  const projectResults = matchingProjects
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 5)
    .map<SearchResult>((project) => ({ type: 'project', project }))

  const labelResults = matchingLabels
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
