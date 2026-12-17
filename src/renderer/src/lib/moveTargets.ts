import { buildProjectRows } from '@shared/project-tree'
import { normalizeText } from '@shared/text'
import type { Project, Section } from '@shared/types'

/**
 * Destinations of "Mover para…" (plan E11b): the Inbox, each project and
 * its sections, filtered by the typed text (project or section name).
 * Projects come in tree order, indented by level (E16e).
 */
export interface MoveTarget {
  key: string
  kind: 'inbox' | 'project' | 'section'
  projectId: string | null
  sectionId: string | null
  label: string
  /** Project name of a section (shown beside it). */
  context: string | null
  /** Indentation: a project's level in the tree, a section one more. */
  depth: number
}

/** Distinguish identical siblings, including imported names differing only
 * in accents or case. Keep the original name for editing and parsing. */
export function destinationNames(items: readonly { id: string; name: string }[]): Map<string, string> {
  const totals = new Map<string, number>()
  const seen = new Map<string, number>()
  for (const item of items) {
    const key = normalizeText(item.name)
    totals.set(key, (totals.get(key) ?? 0) + 1)
  }
  return new Map(items.map(item => {
    const key = normalizeText(item.name)
    const index = (seen.get(key) ?? 0) + 1
    seen.set(key, index)
    return [item.id, totals.get(key) === 1 ? item.name : item.name + ' (' + index + ')']
  }))
}

/** The path follows the same cycle-safe order as the sidebar. */
export function projectPaths(projects: Project[]) {
  const rows = buildProjectRows(projects)
  const siblings = new Map<string | null, Project[]>()
  for (const { parentId, node } of rows) {
    const group = siblings.get(parentId) ?? []
    group.push(node)
    siblings.set(parentId, group)
  }
  const names = new Map([...siblings.values()].flatMap(group => [...destinationNames(group)]))
  const paths = new Map<string, string>()
  return rows.map(({ node, depth, parentId }) => {
    const parent = parentId ? paths.get(parentId) ?? null : null
    const name = names.get(node.id)!
    const path = parent ? parent + ' / ' + name : name
    paths.set(node.id, path)
    return { node, depth, parent, path, name }
  })
}

export function moveTargets(
  projects: Project[],
  sections: Section[],
  query: string,
  inboxLabel: string,
  projectsOnly = false
): MoveTarget[] {
  const term = normalizeText(query.trim())
  const matches = (name: string): boolean => !term || normalizeText(name).includes(term)
  const result: MoveTarget[] = []
  if (!projectsOnly && matches(inboxLabel)) result.push({
    key: 'inbox', kind: 'inbox', projectId: null, sectionId: null,
    label: inboxLabel, context: null, depth: 0
  })

  const grouped = new Map<string, Section[]>()
  if (!projectsOnly) {
    for (const item of sections) {
      const group = grouped.get(item.projectId) ?? []
      group.push(item)
      grouped.set(item.projectId, group)
    }
  }
  for (const { node: project, depth, parent, path, name } of projectPaths(projects)) {
    const own = (grouped.get(project.id) ?? []).sort((a, b) => a.sectionOrder - b.sectionOrder)
    const projectMatches = matches(path)
    const shown = projectMatches ? own : own.filter(section => matches(section.name))
    if (!projectMatches && !shown.length) continue
    result.push({
      key: 'project:' + project.id, kind: 'project', projectId: project.id, sectionId: null,
      label: name, context: parent, depth
    })
    const names = destinationNames(own)
    for (const section of shown) result.push({
      key: 'section:' + section.id, kind: 'section', projectId: project.id, sectionId: section.id,
      label: names.get(section.id)!, context: path, depth: depth + 1
    })
  }
  return result
}

/** Retain the short name in ordinary previews. Include ancestors and
 * sibling numbers when a bare name would point to two destinations. */
export function projectCaption(projects: Project[], current: Pick<Project, 'id' | 'name'>): string {
  const key = normalizeText(current.name)
  if (!projects.some(item => item.id !== current.id && normalizeText(item.name) === key)) return current.name
  return projectPaths(projects).find(item => item.node.id === current.id)?.path ?? current.name
}

export function sectionCaption(sections: Section[], current: Section): string {
  const siblings = sections.filter(item => item.projectId === current.projectId)
  return destinationNames(siblings).get(current.id) ?? current.name
}
