import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { useDndContext, type CollisionDetection, type DragEndEvent, type DragStartEvent, type Over } from '@dnd-kit/core'
import { useAppStore } from '../store/appStore'
import { dndAccessibility } from './dndAccessibility'
import { taskTarget } from './taskKeys'
import { layers } from './layers'
import { useT } from './useT'

type Release = Over | null | undefined

// The last highlighted target can lag behind a quick pointerup. Share
// the actual release between the write and the screen reader announcement.
export function BoardRelease({ target, collision }: { target: RefObject<Release>; collision: CollisionDetection }): null {
  const { active, activatorEvent, droppableContainers, droppableRects } = useDndContext()
  useLayoutEffect(() => {
    if (!active || !(activatorEvent instanceof PointerEvent)) return
    const release = (event: PointerEvent) => {
      const collisionRect = active.rect.current.translated ?? active.rect.current.initial
      if (!collisionRect || event.pointerId !== activatorEvent.pointerId) return
      const [over] = collision({
        active, collisionRect, droppableRects,
        droppableContainers: droppableContainers.getEnabled(),
        pointerCoordinates: { x: event.clientX, y: event.clientY }
      })
      const zone = over && droppableContainers.get(over.id)
      const rect = over && droppableRects.get(over.id)
      target.current = zone && rect ? { id: zone.id, data: zone.data, disabled: zone.disabled, rect } : null
    }
    document.addEventListener('pointerup', release, true)
    return () => document.removeEventListener('pointerup', release, true)
  }, [active, activatorEvent, droppableContainers, droppableRects, target, collision])
  return null
}

interface Pickup {
  card: HTMLElement
  board: HTMLElement
  left: number
}

function restore(origin: Pickup): void {
  if (document.activeElement !== origin.card) return
  origin.board.scrollLeft = origin.left
  origin.card.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
}

/** Only a keyboard drag can return the focus to its card. The two
 * layouts have different drop rules but share this interaction. */
export function useBoardDragFocus() {
  const t = useT()
  const pickup = useRef<Pickup | null>(null)
  const dragging = useRef(false)
  // Use the last arrow immediately, even before React publishes "over".
  // No arrow yet is undefined. Releasing outside the board is null.
  const release = useRef<Release>(undefined)
  const accessibility = useMemo(() => {
    const { announcements, screenReaderInstructions } = dndAccessibility(t)
    return {
      screenReaderInstructions,
      announcements: {
        ...announcements,
        onDragEnd: ({ active, over }: Pick<DragEndEvent, 'active' | 'over'>) => announcements.onDragEnd({
          active, over: release.current === undefined ? over : release.current
        })
      }
    }
  }, [t])
  useLayoutEffect(() => () => {
    if (!dragging.current) return
    dragging.current = false
    // A view change can unmount the board before the sensor sees the release.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }))
  }, [])
  const start = ({ active, activatorEvent }: DragStartEvent): void => {
    dragging.current = true
    const keyboard = activatorEvent.type === 'keydown'
    release.current = keyboard ? undefined : null
    const id = String(active.id)
    const card = keyboard && !id.startsWith('column:') ? taskTarget(id) : null
    const board = card?.closest<HTMLElement>('[data-board]')
    pickup.current = card && board && document.activeElement === card
      ? { card, board, left: board.scrollLeft } : null
  }
  const cancel = (): void => {
    dragging.current = false
    if (pickup.current) restore(pickup.current)
    pickup.current = null
  }
  const drop = async (move: () => Promise<boolean | void>): Promise<void> => {
    if (!dragging.current) return
    dragging.current = false
    const origin = pickup.current
    if (!origin || document.activeElement !== origin.card) {
      pickup.current = null
      await move()
      return
    }
    // Do not reclaim focus after another drag, a change of view or a
    // new focus target chosen by the user during a slow write.
    const view = useAppStore.getState().activeView
    let left = false
    const trackFocus = (event: FocusEvent) => {
      if (event.target !== origin.card) left = true
    }
    document.addEventListener('focusin', trackFocus, true)
    try {
      const moved = await move()
      const state = useAppStore.getState()
      if (left || origin !== pickup.current || !origin.board.isConnected || state.activeView !== view ||
          state.revealTaskId || layers.blocksShortcuts()) return
      if (!moved) restore(origin)
      else if (document.activeElement === origin.card || document.activeElement === document.body) {
        state.focusTaskRow(origin.card.dataset.taskFocus!)
      }
    } finally {
      if (pickup.current === origin) pickup.current = null
      document.removeEventListener('focusin', trackFocus, true)
    }
  }
  return { accessibility, release, start, cancel, drop }
}
