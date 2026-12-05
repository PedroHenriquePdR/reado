import { formatDateKey } from '@shared/date'
import type { AppSnapshot } from '@shared/types'
import { listRecurringCompletedOn } from './completions'
import { getSettings } from './settings'
import { listFilters } from './filters'
import { listLabels } from './labels'
import { listProjects } from './projects'
import { listSections } from './sections'
import { listTaskLabelLinks, listTasks } from './tasks'
import { listTemplates } from './templates'

export function getSnapshot(locale: AppSnapshot['locale']): AppSnapshot {
  const projects = listProjects()
  const projectIds = new Set(projects.map((project) => project.id))
  return {
    projects,
    sections: listSections().filter((section) => projectIds.has(section.projectId)),
    tasks: listTasks(),
    labels: listLabels(),
    filters: listFilters(),
    templates: listTemplates(),
    taskLabels: listTaskLabelLinks(),
    settings: getSettings(),
    locale,
    recurringCompletedToday: listRecurringCompletedOn(formatDateKey(new Date()))
  }
}
