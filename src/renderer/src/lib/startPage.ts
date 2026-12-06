import type { ActiveView } from '@shared/types'

/**
 * The view of the "Página inicial" preference (plan E50c): a fixed view or a
 * project, label or filter that still exists; anything else is Today.
 */
export function startPageView(
  value: string,
  projects: Array<{ id: string }>,
  labels: Array<{ id: string }>,
  filters: Array<{ id: string }>
): ActiveView {
  if (value === 'inbox' || value === 'today' || value === 'upcoming') return { type: value }
  const [kind, id] = value.split(':')
  if (kind === 'project' && projects.some((item) => item.id === id)) return { type: 'project', id }
  if (kind === 'label' && labels.some((item) => item.id === id)) return { type: 'label', id }
  if (kind === 'filter' && filters.some((item) => item.id === id)) return { type: 'filter', id }
  return { type: 'today' }
}
