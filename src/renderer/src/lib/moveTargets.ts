import { normalizeText } from '@shared/text'
import type { Project, Section } from '@shared/types'

/**
 * Destinations of "Mover para…" (plan E11b): the Inbox, each project and
 * its sections, filtered by the typed text (project or section name).
 */
export interface MoveTarget {
  key: string
  projectId: string | null
  sectionId: string | null
  label: string
  /** Project name of a section (shown beside it). */
  context: string | null
  depth: 0 | 1
}

export function moveTargets(
  projects: Project[],
  sections: Section[],
  query: string,
  inboxLabel: string
): MoveTarget[] {
  const term = normalizeText(query)
  const matches = (...names: string[]): boolean =>
    !term || names.some((name) => normalizeText(name).includes(term))
  const result: MoveTarget[] = []
  if (matches(inboxLabel)) {
    result.push({ key: 'inbox', projectId: null, sectionId: null, label: inboxLabel, context: null, depth: 0 })
  }
  for (const project of projects) {
    const own = sections
      .filter((section) => section.projectId === project.id)
      .sort((a, b) => a.sectionOrder - b.sectionOrder)
    const projectMatches = matches(project.name)
    const sectionMatches = own.filter((section) => matches(section.name, project.name))
    if (!projectMatches && sectionMatches.length === 0) continue
    result.push({
      key: `project:${project.id}`,
      projectId: project.id,
      sectionId: null,
      label: project.name,
      context: null,
      depth: 0
    })
    for (const section of projectMatches ? own : sectionMatches) {
      result.push({
        key: `section:${section.id}`,
        projectId: project.id,
        sectionId: section.id,
        label: section.name,
        context: project.name,
        depth: 1
      })
    }
  }
  return result
}
