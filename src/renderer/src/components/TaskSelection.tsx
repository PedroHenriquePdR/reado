import { createContext, useContext, useLayoutEffect, useState, type RefObject } from 'react'
import clsx from 'clsx'
import { Check } from 'lucide-react'
import { taskTarget } from '../lib/taskKeys'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import styles from './TaskRow.module.css'

interface Selection {
  active: boolean
  ids: ReadonlySet<string>
  order: string[]
  select: (id: string, mode?: 'toggle' | 'range') => void
}

export const TaskSelection = createContext<Selection | null>(null)

/** A board has independent pages and folds in each column. Its mounted
 * targets (never the drag overlay) are the selectable cards and children. */
export function useBoardOrder(ref: RefObject<HTMLElement | null>, enabled: boolean): string[] {
  const [order, setOrder] = useState<string[]>([])
  useLayoutEffect(() => {
    const view = ref.current
    if (!enabled || !view) return
    const sync = (): void => {
      const ids = [...view.querySelectorAll<HTMLElement>('[data-board] [data-task-focus]')]
        .map((node) => node.dataset.taskFocus!)
      setOrder((current) => current.length === ids.length && current.every((id, i) => ids[i] === id) ? current : ids)
    }
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(view, { childList: true, subtree: true, attributeFilter: ['data-task-focus'] })
    return () => observer.disconnect()
  }, [ref, enabled])
  return order
}

/** The same selection gestures and square checkbox as the list. */
export function useTaskSelection(id: string) {
  const t = useT()
  const selection = useContext(TaskSelection)
  const selected = selection?.ids.has(id) ?? false
  const open = (event: React.MouseEvent): void => {
    if (selection && (selection.active || event.ctrlKey || event.metaKey || event.shiftKey)) {
      taskTarget(id)?.focus()
      selection.select(id, event.shiftKey ? 'range' : 'toggle')
    } else {
      useAppStore.getState().openTask(id)
    }
  }
  const control = selection?.active ? (
    <button
      type="button"
      className={clsx(styles.selectBox, selected && styles.selectBoxChecked)}
      aria-label={selected ? t('taskRow.deselect') : t('taskRow.select')}
      aria-pressed={selected}
      onClick={(event) => {
        taskTarget(id)?.focus()
        selection.select(id, event.shiftKey ? 'range' : 'toggle')
      }}
    >
      {selected ? <Check size={11} strokeWidth={3} /> : null}
    </button>
  ) : null
  return { selected, open, control }
}
