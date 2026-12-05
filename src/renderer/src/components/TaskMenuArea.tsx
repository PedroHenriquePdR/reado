import { useCallback, useRef, useState, type ReactNode } from 'react'
import type { Task } from '@shared/types'
import { TaskMenu } from './TaskMenu'
import styles from './TaskMenuArea.module.css'

/** Right click, Shift+F10 or the Menu key (plan E11f). */
export function isMenuKey(event: React.KeyboardEvent): boolean {
  return (event.key === 'F10' && event.shiftKey) || event.key === 'ContextMenu'
}

/**
 * Gives a board card or a calendar chip the task menu (plan E11g): right
 * click opens it at the pointer, Shift+F10 / Menu under the focused element.
 * The wrapper takes no room in the layout.
 */
export function TaskMenuArea({ task, children }: { task: Task; children: ReactNode }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(false)
  const idle = useCallback(() => setActive(false), [])
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null)
  const anchorRef = useRef<HTMLElement | null>(null)
  const close = useCallback(() => setOpen(false), [])

  return (
    <div
      className={styles.area}
      onContextMenu={(event) => {
        event.preventDefault()
        const target = event.target instanceof HTMLElement ? event.target : null
        anchorRef.current = target?.closest<HTMLElement>('button, [tabindex]') ?? target
        setPoint({ x: event.clientX, y: event.clientY })
        setActive(true)
        setOpen(true)
      }}
      onKeyDown={(event) => {
        if (!isMenuKey(event)) return
        event.preventDefault()
        anchorRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        setPoint(null)
        setActive(true)
        setOpen(true)
      }}
    >
      {children}
      {active ? (
        <TaskMenu
          task={task}
          open={open}
          onClose={close}
          anchorRef={anchorRef}
          point={point}
          onIdle={idle}
        />
      ) : null}
    </div>
  )
}
