import { useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import type { Task } from '@shared/types'
import { handleTaskKey, taskTarget, useTaskAction, type TaskAction } from '../lib/taskKeys'
import { TaskSelection } from './TaskSelection'
import { TaskMenu } from './TaskMenu'
import styles from './TaskMenuArea.module.css'

/** Right click, Shift+F10 or the Menu key (plan E11f). */
export function isMenuKey(event: React.KeyboardEvent): boolean {
  return (event.key === 'F10' && event.shiftKey) || event.key === 'ContextMenu'
}

interface TaskKeys { toggleSubtasks?: () => void }

type AddAt = (position: 'above' | 'below') => void

/** Shared by cards, calendar chips and table rows, without wrapping a tr. */
export function useTaskMenu(task: Task, onAddAt?: AddAt, keys?: TaskKeys): {
  areaProps: Pick<React.HTMLAttributes<HTMLElement>, 'onContextMenu' | 'onKeyDown'>
  menu: React.JSX.Element | null
  openAction: (action: TaskAction, anchor?: HTMLElement) => void
  menuOpen: boolean
  toggleMenu: (anchor: HTMLElement) => void
} {
  const selection = useContext(TaskSelection)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(false)
  const [start, setStart] = useState<{ action?: TaskAction; key: number }>({ key: 0 })
  const idle = useCallback(() => setActive(false), [])
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null)
  const anchorRef = useRef<HTMLElement | null>(null)
  const close = useCallback(() => setOpen(false), [])

  const show = (anchor: HTMLElement | null, position: typeof point): void => {
    anchorRef.current = anchor
    setPoint(position)
    setStart(({ key }) => ({ key: key + 1 }))
    setActive(true)
    setOpen(true)
  }

  const openAction = (action: TaskAction, anchor?: HTMLElement): void => {
    anchorRef.current = anchor ?? taskTarget(task.id)
    // The palette has just unmounted. Give the next modal a return target.
    anchorRef.current?.focus()
    setPoint(null)
    setStart(({ key }) => ({ key: key + 1, action }))
    setOpen(false)
    setActive(true)
  }
  // Calendar chips keep their view's shortcuts.
  useTaskAction(keys ? task.id : undefined, openAction)

  return {
    openAction,
    menuOpen: open,
    toggleMenu: anchor => open ? close() : show(anchor, null),
    areaProps: {
      onContextMenu(event) {
        const target = event.target
        if (event.defaultPrevented || !(target instanceof Element) || !event.currentTarget.contains(target)) return
        event.preventDefault()
        // A pointer menu on an empty cell still returns to the title.
        // A keyboard menu returns to the focused control.
        // The main region is focusable too, but it is outside the row.
        const control = target.closest<HTMLElement>('button, [tabindex]')
        const anchor = control && !control.hasAttribute('data-empty-cell') && event.currentTarget.contains(control)
          ? control : event.currentTarget.querySelector<HTMLElement>('[data-task-title]')
        show(anchor, { x: event.clientX, y: event.clientY })
      },
      onKeyDown(event) {
        if (event.defaultPrevented || !event.currentTarget.contains(event.target as Node)) return
        if (keys) {
          handleTaskKey(event, task, {
            openMenu: () => show(event.target as HTMLElement, null),
            openAction,
            onToggleCollapse: keys.toggleSubtasks,
            onSelectKey: selection?.select,
            orderedIds: selection?.order
          })
          return
        }
        if (!isMenuKey(event)) return
        event.preventDefault()
        show(document.activeElement instanceof HTMLElement ? document.activeElement : null, null)
      }
    },
    menu: active ? (
      <TaskMenu
        key={start.key}
        startWith={start.action}
        task={task}
        open={open}
        onClose={close}
        anchorRef={anchorRef}
        point={point}
        onAddAt={onAddAt}
        onIdle={idle}
      />
    ) : null
  }
}

export function TaskMenuArea({
  task,
  onAddAt,
  keys,
  children
}: {
  task: Task
  onAddAt?: AddAt
  keys?: TaskKeys
  children: ReactNode
}): React.JSX.Element {
  const { areaProps, menu } = useTaskMenu(task, onAddAt, keys)
  return (
    <div className={styles.area} {...areaProps}>
      {children}
      {menu}
    </div>
  )
}
