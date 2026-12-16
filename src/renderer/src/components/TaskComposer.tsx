import { useRef, useState } from 'react'
import type { Task } from '@shared/types'
import { orderNextTo } from '../lib/taskTree'
import { useAppStore, type QuickAddDefaults } from '../store/appStore'
import { QuickAddEditor, type EditorGuard, type NextPosition, type RecoverCreation } from './QuickAddDialog'
import styles from './TaskComposer.module.css'

/** Keep navigation in the parent and the discard decision in the editor. */
export function useComposerGuard(): [EditorGuard, (proceed: () => void) => void] {
  const ref = useRef<EditorGuard['current']>(null)
  return [ref, (proceed) => {
    if (ref.current) ref.current(proceed)
    else proceed()
  }]
}

interface TaskComposerProps {
  recover?: RecoverCreation
  guardRef?: EditorGuard
  defaults?: QuickAddDefaults
  parentId?: string | null
  placeholder?: string
  autoFocus?: boolean
  keepOpen?: boolean
  childOrder?: number
  onCancel: () => void
  onCreated?: (task: Task) => void
}

export function TaskComposer({
  defaults = {},
  recover,
  guardRef,
  parentId = null,
  placeholder,
  autoFocus = false,
  keepOpen = true,
  childOrder,
  onCancel,
  onCreated
}: TaskComposerProps): React.JSX.Element {
  // A positioned composer keeps inserting next to the last task it saved (E20i).
  const [nextOrder, setNextOrder] = useState(childOrder)
  const created = (task: Task, place: NextPosition): void => {
    onCreated?.(task)
    if (!keepOpen) return
    const tasks = useAppStore.getState().tasks
    if (place === 'above') setNextOrder(orderNextTo(tasks, task, 'above'))
    else if (place === 'below' || nextOrder !== undefined) setNextOrder(orderNextTo(tasks, task, 'below'))
  }

  return (
    <QuickAddEditor
      recover={recover}
      inlineClassName={styles.composer}
      guardRef={guardRef}
      defaults={{ ...defaults, childOrder: nextOrder }}
      parentId={parentId}
      autoFocus={autoFocus}
      placeholder={placeholder}
      keepOpen={keepOpen}
      onCreated={created}
      onCancel={onCancel}
    />
  )
}
