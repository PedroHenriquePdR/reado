import { formatDateKey } from '@shared/date'
import type { ActiveView, Filter, Label, Project, Section } from '@shared/types'
import type { QuickAddDefaults } from '../store/appStore'
import { filterDefaults } from './filter'

/** Data a filter view needs to turn its query into defaults (E32.5). */
export interface DefaultsContext {
  filters: Filter[]
  labels: Label[]
  projects: Project[]
  sections: Section[]
}

export function quickAddDefaults(view: ActiveView, context?: DefaultsContext): QuickAddDefaults {
  if (view.type === 'project') return { projectId: view.id }
  if (view.type === 'today') return { dueDate: formatDateKey(new Date()) }
  if (view.type === 'label') return { labelIds: [view.id] }
  if (view.type === 'filter' && context) {
    const filter = context.filters.find((item) => item.id === view.id)
    return filter ? filterDefaults(filter.query, context) : {}
  }
  return {}
}
