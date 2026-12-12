import { useCallback, useRef, useState, type ReactNode } from 'react'
import type { Task } from '@shared/types'
import { TaskMenu } from './TaskMenu'
import styles from './TaskMenuArea.module.css'

/** Right click, Shift+F10 or the Menu key (plan E11f). */
export function isMenuKey(event: React.KeyboardEvent): boolean {
  return (event.key === 'F10' && event.shiftKey) || event.key === 'ContextMenu'
}

type AddAt = (position: 'above' | 'below') => void

/** Shared by cards, calendar chips and table rows, without wrapping a tr. */
export function useTaskMenu(task: Task, onAddAt?: AddAt): {
  areaProps: Pick<React.HTMLAttributes<HTMLElement>, 'onContextMenu' | 'onKeyDown'>
  menu: React.JSX.Element | null
} {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(false)
  const idle = useCallback(() => setActive(false), [])
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null)
  const anchorRef = useRef<HTMLElement | null>(null)
  const close = useCallback(() => setOpen(false), [])

  const show = (anchor: HTMLElement | null, position: typeof point): void => {
    anchorRef.current = anchor
    setPoint(position)
    setActive(true)
    setOpen(true)
  }

  return {
    areaProps: {
      onContextMenu(event) {
        const target = event.target
        if (!(target instanceof Element) || !event.currentTarget.contains(target)) return
        event.preventDefault()
        // The empty cells have no focusable element. Return to the row's title.
        const anchor = target.closest<HTMLElement>('button, [tabindex]') ??
          event.currentTarget.querySelector<HTMLElement>('[data-task-title]')
        show(anchor, { x: event.clientX, y: event.clientY })
      },
      onKeyDown(event) {
        if (!isMenuKey(event) || !event.currentTarget.contains(event.target as Node)) return
        event.preventDefault()
        show(document.activeElement instanceof HTMLElement ? document.activeElement : null, null)
      }
    },
    menu: active ? (
      <TaskMenu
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
  children
}: {
  task: Task
  onAddAt?: AddAt
  children: ReactNode
}): React.JSX.Element {
  const { areaProps, menu } = useTaskMenu(task, onAddAt)
  return (
    <div className={styles.area} {...areaProps}>
      {children}
      {menu}
    </div>
  )
}
