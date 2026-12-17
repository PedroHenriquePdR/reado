import { useLayoutEffect, useRef, useState } from 'react'
import {
  DndContext,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent
} from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import {
  AtSign, Bell, CalendarDays, ChevronDown, ChevronUp, Flag, GripVertical,
  Hash, Minus, Paperclip, Plus, Target, type LucideIcon
} from 'lucide-react'
import { moreQuickAddActions, type QuickAddAction } from '@shared/quick-add-actions'
import { dndAccessibility } from '../lib/dndAccessibility'
import { useLayer } from '../lib/layers'
import { useT } from '../lib/useT'
import styles from './PreferencesDialog.module.css'

export const QUICK_ADD_ICONS: Record<QuickAddAction, LucideIcon> = {
  project: Hash,
  date: CalendarDays,
  attachment: Paperclip,
  priority: Flag,
  reminders: Bell,
  labels: AtSign,
  deadline: Target
}

type ListId = 'bar' | 'more'
type Move = (action: QuickAddAction, to: ListId, index?: number) => void

/** One keyboard-accessible operation for each drag, including moving between lists. */
function ActionRow({ action, list, index, last, move }: {
  action: QuickAddAction
  list: ListId
  index: number
  last: boolean
  move: Move
}): React.JSX.Element {
  const t = useT()
  const label = t(`quickAdd.action.${action}`)
  const Icon = QUICK_ADD_ICONS[action]
  const onBar = list === 'bar'
  const pinned = onBar && action === 'project'
  const drag = useDraggable({ id: action, data: { action, label } })
  const drop = useDroppable({ id: action, data: { list, index, label } })
  const toggle = t(onBar ? 'preferences.quickAdd.toMore' : 'preferences.quickAdd.toBar', { action: label })
  const up = t('preferences.quickAdd.up', { action: label })
  const down = t('preferences.quickAdd.down', { action: label })
  return (
    <li
      ref={drop.setNodeRef}
      className={styles.quickRow}
      data-action={action}
      tabIndex={-1}
      data-over={drop.isOver || undefined}
      data-dragging={drag.isDragging || undefined}
      style={{ transform: CSS.Translate.toString(drag.transform) }}
    >
      <button
        type="button"
        aria-label={toggle}
        title={pinned ? t('preferences.quickAdd.pinned') : toggle}
        disabled={pinned}
        data-control="toggle"
        onClick={() => move(action, onBar ? 'more' : 'bar')}
      >
        {onBar ? <Minus size={16} aria-hidden /> : <Plus size={16} aria-hidden />}
      </button>
      <span ref={drag.setNodeRef} className={styles.quickGrip} {...drag.listeners}>
        <Icon size={24} aria-hidden />
        {label}
        <GripVertical size={16} aria-hidden />
      </span>
      {onBar ? (
        <>
          <button type="button" data-control="up" aria-label={up} title={up} disabled={index === 0} onClick={() => move(action, list, index - 1)}>
            <ChevronUp size={16} aria-hidden />
          </button>
          <button type="button" data-control="down" aria-label={down} title={down} disabled={last} onClick={() => move(action, list, index + 1)}>
            <ChevronDown size={16} aria-hidden />
          </button>
        </>
      ) : null}
    </li>
  )
}

function ActionList({ list, actions, move }: { list: ListId; actions: QuickAddAction[]; move: Move }): React.JSX.Element {
  const t = useT()
  const label = t(`preferences.quickAdd.${list}`)
  // An empty list is still a target (older backups can also carry an empty bar).
  const drop = useDroppable({ id: list, data: { list, label }, disabled: actions.length > 0 })
  return (
    <div className={styles.quickList}>
      <h4>{label}</h4>
      <ul ref={drop.setNodeRef} aria-label={label} data-over={drop.isOver || undefined}>
        {actions.map((action, index) => (
          <ActionRow key={action} action={action} index={index} last={index === actions.length - 1} list={list} move={move} />
        ))}
      </ul>
    </div>
  )
}

export function QuickAddBarSettings({ bar, onChange }: {
  bar: QuickAddAction[]
  onChange: (change: (bar: QuickAddAction[]) => QuickAddAction[]) => void
}): React.JSX.Element {
  const t = useT()
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  const root = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  useLayer(dragging, 'drag')
  const focus = useRef<{ action: QuickAddAction; control: 'up' | 'down' | 'toggle' } | null>(null)
  useLayoutEffect(() => {
    if (!focus.current) return
    const { action, control } = focus.current
    focus.current = null
    const row = root.current?.querySelector<HTMLElement>(`[data-action="${action}"]`)
    if (!row) return
    // At either end the previous control is disabled. Prefer the opposite arrow.
    const target = row.querySelector<HTMLButtonElement>(`[data-control="${control}"]:enabled`)
      ?? row.querySelector<HTMLButtonElement>('[data-control]:not([data-control="toggle"]):enabled')
      ?? row.querySelector<HTMLButtonElement>('button:enabled')
      ?? row
    target.focus()
  }, [bar])

  const move: Move = (action, to, index) => {
    const from = bar.indexOf(action)
    if (to === 'more') {
      // The original keeps Project on the bar. Its position can still change.
      if (action === 'project' || from < 0) return
      focus.current = { action, control: 'toggle' }
      onChange(current => current.filter(id => id !== action))
      return
    }
    if (from >= 0 && (index === undefined || index === from)) return
    // Keep the intended neighbour even if an earlier change was rejected.
    const anchor = index === undefined ? undefined : bar[index]
    const after = from >= 0 && index !== undefined && index > from
    focus.current = { action, control: from < 0 ? 'toggle' : after ? 'down' : 'up' }
    onChange(current => {
      if (from >= 0 && !current.includes(action)) return current
      const next = current.filter(item => item !== action)
      const at = anchor === undefined ? next.length : next.indexOf(anchor)
      if (at < 0 && from >= 0) return current
      next.splice(at < 0 ? next.length : at + Number(after), 0, action)
      return next
    })
  }
  const drop = ({ active, over }: DragEndEvent): void => {
    setDragging(false)
    const target = over?.data.current
    if (target) move(active.data.current?.action, target.list, target.index)
  }

  return (
    <div ref={root} className={styles.quickSettings}>
      <p>{t('preferences.quickAdd.hint')}</p>
      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        accessibility={dndAccessibility(t)}
        onDragStart={() => setDragging(true)}
        onDragCancel={() => setDragging(false)}
        onDragEnd={drop}
      >
        <ActionList list="bar" actions={bar} move={move} />
        <ActionList list="more" actions={moreQuickAddActions(bar)} move={move} />
      </DndContext>
    </div>
  )
}
