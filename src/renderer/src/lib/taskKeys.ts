import { useEffect } from 'react'
import { isUncompletable } from '@shared/postpone'
import type { Task } from '@shared/types'
import { useAppStore } from '../store/appStore'
import { layers } from './layers'
import { matchCommand } from './commands'

export type TaskAction = 'schedule' | 'move' | 'delete' | 'priority' | 'deadline'

/** Only main targets. data-task-id remains exclusive to list rows (E113). */
export const TASK_FOCUS = '[data-task-id] [data-row-focus], [data-task-focus]'

export function taskIdAt(target: HTMLElement): string | undefined {
  return target.dataset.taskFocus ?? target.closest<HTMLElement>('[data-task-id]')?.dataset.taskId
}

export function taskTarget(id: string, scope: ParentNode = document): HTMLElement | null {
  const escaped = CSS.escape(id)
  return scope.querySelector<HTMLElement>(
    `[data-task-id="${escaped}"] [data-row-focus], [data-task-focus="${escaped}"]`
  )
}

interface TaskKeys {
  edit?: (id: string) => void
  openMenu: () => void
  openAction: (action: TaskAction) => void
  onToggleCollapse?: () => void
  onSelectKey?: (id: string) => void
  orderedIds?: string[]
}

/** One command set for the focused list row, board card and table title. */
export function handleTaskKey(
  event: React.KeyboardEvent,
  task: Task,
  { openMenu, openAction, edit, onToggleCollapse, onSelectKey, orderedIds }: TaskKeys
): void {
  const target = event.target
  if (event.defaultPrevented || !(target instanceof HTMLElement) || !event.currentTarget.contains(target)) return
  // A modal can contain its own task rows. A drag or a portal must not
  // dispatch commands to a card behind it.
  const modal = target.closest('[aria-modal="true"]')
  if (target.closest('[inert]') || layers.blocksShortcuts(Boolean(modal))) return
  const scope = modal ?? target.closest('[data-region="view"]') ?? document
  const command = matchCommand(event, 'task')
  if (!command || command === 'pending') return
  if (command === 'taskMenu') {
    event.preventDefault()
    openMenu()
    return
  }
  if (!target.matches(TASK_FOCUS) || taskIdAt(target) !== task.id) return
  const state = useAppStore.getState()
  const { openTask, updateTask, toggleTask, indentTask, outdentTask } = state
  const refocus = (): void => {
    window.requestAnimationFrame(() => {
      const item = taskTarget(task.id, scope)
      if (item) item.focus()
      else if (!modal && target.dataset.taskFocus) state.focusTaskRow(task.id)
    })
  }
  switch (command) {
    case 'openTask':
      return
    case 'editTask':
      if (edit) edit(task.id)
      else openTask(task.id, { focus: 'title' })
      break
    case 'commentTask':
      openTask(task.id, { focus: 'comment' })
      break
    case 'changeLabels':
      openTask(task.id, { focus: 'labels' })
      break
    case 'reminders':
      openTask(task.id, { focus: 'reminders' })
      break
    case 'changePriority':
      openAction('priority')
      break
    case 'setDeadline':
      openAction('deadline')
      break
    case 'removeDeadline':
      if (task.deadline) void updateTask({ id: task.id, deadline: null })
      break
    case 'removeDate':
      if (task.dueDate) void updateTask({ id: task.id, dueDate: null })
      break
    case 'openInProject':
      state.revealTask(task)
      break
    case 'pickUp': {
      // Shift+Space picks the task up (plan E41f): the drag handle starts
      // a keyboard drag; arrows move it, Space drops it, Esc puts it back.
      const handle = target
        .closest('[data-task-id]')
        ?.querySelector<HTMLElement>('[data-drag-handle]')
      // Without a handle, consume Shift+Space so the button does not
      // synthesize a selection click on keyup.
      if (!handle) break
      handle.focus()
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }))
      break
    }
    case 'toggleSubtasks':
      onToggleCollapse?.()
      break
    case 'editAbove':
    case 'editBelow': {
      // The task above or below, in the same layout (Ctrl+↑/↓, E41a, E120).
      const ids = orderedIds ?? [...scope.querySelectorAll<HTMLElement>(TASK_FOCUS)].map(taskIdAt)
      const index = ids.indexOf(task.id)
      if (index < 0) return
      const id = ids[command === 'editAbove' ? index - 1 : index + 1]
      if (id && edit) edit(id)
      else if (id) openTask(id, { focus: 'title' })
      break
    }
    case 'completeTask':
      if (!isUncompletable(task.content)) void toggleTask(task.id, !task.isCompleted)
      break
    case 'priority1':
    case 'priority2':
    case 'priority3':
    case 'priority4':
      void updateTask({ id: task.id, priority: Number(command.slice(-1)) as 1 | 2 | 3 | 4 })
      break
    case 'scheduleTask':
      openAction('schedule')
      break
    case 'moveTask':
      openAction('move')
      break
    case 'deleteTask':
      openAction('delete')
      break
    case 'selectTask':
      if (!onSelectKey) return
      onSelectKey(task.id)
      break
    case 'indentTask':
      void indentTask(task.id).then(refocus)
      break
    case 'outdentTask':
      void outdentTask(task.id).then(refocus)
      break
    case 'copyTaskLink':
      void state.copyTaskLink(task.id)
      break
    default:
      return
  }
  event.preventDefault()
}

/** A palette request belongs to the currently mounted target, once only. */
export function useTaskAction(taskId: string | undefined, open: (action: TaskAction) => void): void {
  const request = useAppStore((state) => taskId && state.rowAction?.taskId === taskId ? state.rowAction : null)
  useEffect(() => {
    if (!request || request !== useAppStore.getState().rowAction) return
    useAppStore.setState({ rowAction: null })
    open(request.action)
  }, [request, open])
}
