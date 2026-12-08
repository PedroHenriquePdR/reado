/**
 * Test-only builders shared by every unit test. Lives under src/shared so
 * both the node and web TypeScript projects (and the `@shared` alias) see it;
 * no app code imports it, so it never reaches a bundle.
 *
 * Defaults mirror what the app creates: priority 4 (no priority), no dates,
 * Inbox (projectId null).
 */
import type { Filter, Label, Project, Section, Task } from '../types'

export const FIXED_ISO = '2026-12-01T10:00:00.000Z'

export function makeTask(partial: Partial<Task> & Pick<Task, 'id' | 'content'>): Task {
  return {
    description: '',
    projectId: null,
    sectionId: null,
    parentId: null,
    priority: 4,
    dueDate: null,
    deadline: null,
    durationAmount: null,
    durationUnit: null,
    dueDatetime: null,
    dueTimezone: null,
    dueString: null,
    isRecurring: false,
    recurrence: null,
    recurrenceMode: 'due',
    dayOrder: null,
    childOrder: 1,
    isCompleted: false,
    completedAt: null,
    createdAt: FIXED_ISO,
    updatedAt: FIXED_ISO,
    labelIds: [],
    ...partial
  }
}

export function makeProject(partial: Partial<Project> & Pick<Project, 'id' | 'name'>): Project {
  return {
    color: 'charcoal',
    parentId: null,
    childOrder: 1,
    isFavorite: false,
    viewStyle: 'list',
    description: '',
    createdAt: FIXED_ISO,
    updatedAt: FIXED_ISO,
    ...partial
  }
}

export function makeSection(
  partial: Partial<Section> & Pick<Section, 'id' | 'projectId' | 'name'>
): Section {
  return {
    sectionOrder: 1,
    createdAt: FIXED_ISO,
    updatedAt: FIXED_ISO,
    ...partial
  }
}

export function makeLabel(partial: Partial<Label> & Pick<Label, 'id' | 'name'>): Label {
  return {
    color: 'charcoal',
    isFavorite: false,
    labelOrder: 1,
    createdAt: FIXED_ISO,
    updatedAt: FIXED_ISO,
    ...partial
  }
}

export function makeFilter(
  partial: Partial<Filter> & Pick<Filter, 'id' | 'name' | 'query'>
): Filter {
  return {
    description: '',
    color: 'charcoal',
    filterOrder: 1,
    isFavorite: false,
    createdAt: FIXED_ISO,
    updatedAt: FIXED_ISO,
    ...partial
  }
}
