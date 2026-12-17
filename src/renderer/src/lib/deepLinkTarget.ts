import type { DeepLinkTarget } from '@shared/deeplink'
import type { ActiveView } from '@shared/types'

interface Known {
  tasks: Array<{ id: string }>
  projects: Array<{ id: string }>
  sections: Array<{ id: string; projectId: string }>
  /** Archived sections live in Arquivados (plan E25a). */
  archivedSections: Array<{ id: string; projectId: string }>
  labels: Array<{ id: string }>
  filters: Array<{ id: string }>
}

/**
 * Where a reado:// link goes (plan E28b): a view, a task to open, or a
 * section inside its project; null when the item no longer exists.
 */
export function resolveDeepLinkTarget(
  target: DeepLinkTarget,
  known: Known
): { view?: ActiveView; taskId?: string; sectionId?: string } | null {
  const has = (items: Array<{ id: string }>, id: string): boolean => items.some((item) => item.id === id)
  switch (target.type) {
    case 'task':
      return has(known.tasks, target.id) ? { taskId: target.id } : null
    case 'project':
      return has(known.projects, target.id) ? { view: target } : null
    case 'label':
      return has(known.labels, target.id) ? { view: target } : null
    case 'filter':
      return has(known.filters, target.id) ? { view: target } : null
    case 'section': {
      const section = known.sections.find((item) => item.id === target.id)
      if (section) return { view: { type: 'project', id: section.projectId }, sectionId: section.id }
      return has(known.archivedSections, target.id) ? { view: { type: 'archive' } } : null
    }
    case 'activity':
      return target.projectId && target.projectId !== 'inbox' && !has(known.projects, target.projectId) ? null : { view: target }
    default:
      return { view: target }
  }
}
