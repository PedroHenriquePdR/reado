import type { RefObject } from 'react'
import { closestCenter, pointerWithin, type CollisionDetection, type KeyboardCoordinateGetter } from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'

/** The section header moves, but the whole section accepts a drop.
 * Keep the two kinds of targets separate, including for keyboard drags. */
export const listCollision = (target: RefObject<string | null>): CollisionDetection => (args) => {
  const section = args.active.data.current?.type === 'section'
  const droppableContainers = args.droppableContainers.filter((item) =>
    (item.data.current?.type === 'section') === section
  )
  if (!section) return closestCenter({ ...args, droppableContainers })
  if (!args.pointerCoordinates) return [{ id: target.current ?? args.active.id }]
  return pointerWithin({ ...args, droppableContainers })
}

export const listKeyboardCoordinates = (target: RefObject<string | null>): KeyboardCoordinateGetter => (event, args) => {
  const { context } = args
  const section = context.active?.data.current?.type === 'section'
  const droppableRects = new Map([...context.droppableRects].filter(([id]) =>
    (context.droppableContainers.get(id)?.data.current?.type === 'section') === section
  ))
  if (!section) return sortableKeyboardCoordinates(event, { ...args, context: { ...context, droppableRects } })
  if (event.code !== 'ArrowDown' && event.code !== 'ArrowUp') return
  event.preventDefault()
  const sections = [...droppableRects].sort(([, a], [, b]) => a.top - b.top)
  const index = sections.findIndex(([id]) => id === (target.current ?? args.active))
  if (index < 0) return
  const next = sections[index + (event.code === 'ArrowDown' ? 1 : -1)]
  if (!next) return
  target.current = String(next[0])
  return { x: next[1].left, y: next[1].top }
}
