import type { MoveTasksInput } from '@shared/api'

/**
 * Dropping tasks on the sidebar, as in the original (plan E41f): on the
 * Inbox or a project the tasks move there (top level, no section); on
 * Today they get today's date.
 */
export type SidebarDropAction =
  | { kind: 'move'; input: MoveTasksInput }
  | { kind: 'schedule'; ids: string[]; dueDate: string }

export function sidebarDropAction(target: string, ids: string[], todayKey: string): SidebarDropAction | null {
  if (target === 'today') return { kind: 'schedule', ids, dueDate: todayKey }
  if (target === 'inbox') return { kind: 'move', input: { ids, projectId: null, sectionId: null, parentId: null } }
  if (target.startsWith('project:')) {
    return { kind: 'move', input: { ids, projectId: target.slice('project:'.length), sectionId: null, parentId: null } }
  }
  return null
}

/** The sidebar elements that take a dropped task, in display order. */
export function sidebarDropTargets(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('[data-region="sidebar"] [data-drop-target]')].filter(
    (element) => element.offsetParent !== null
  )
}

/** The sidebar drop target under the pointer, if any. */
export function sidebarDropTargetAt(x: number, y: number): HTMLElement | null {
  for (const element of document.elementsFromPoint(x, y)) {
    const target = (element as HTMLElement).closest<HTMLElement>('[data-region="sidebar"] [data-drop-target]')
    if (target) return target
  }
  return null
}

/** Shows which sidebar item would take the task (one at a time). */
export function markSidebarDropTarget(target: HTMLElement | null): void {
  for (const element of document.querySelectorAll<HTMLElement>('[data-drop-over]')) element.removeAttribute('data-drop-over')
  target?.setAttribute('data-drop-over', 'true')
}
