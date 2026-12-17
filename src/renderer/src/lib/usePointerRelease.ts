import { useLayoutEffect } from 'react'
import { useDndContext, type Collision, type CollisionDetection, type Over } from '@dnd-kit/core'

/** A pointerup can precede the last frame of onDragOver. Resolve the
 * destination at release, preserving the grab offset for timed blocks. */
export function usePointerRelease(
  collision: CollisionDetection,
  onRelease: (hit: Collision | undefined, over: Over | null, event: PointerEvent) => void
): void {
  const { active, activatorEvent, droppableContainers, droppableRects } = useDndContext()
  useLayoutEffect(() => {
    if (!active || !(activatorEvent instanceof PointerEvent)) return
    const release = (event: PointerEvent) => {
      const box = active.rect.current.initial
      if (!box || event.pointerId !== activatorEvent.pointerId) return
      const dx = event.clientX - activatorEvent.clientX
      const dy = event.clientY - activatorEvent.clientY
      const [hit] = collision({
        active, droppableRects,
        collisionRect: {
          top: box.top + dy, bottom: box.bottom + dy,
          left: box.left + dx, right: box.right + dx,
          width: box.width, height: box.height
        },
        droppableContainers: droppableContainers.getEnabled(),
        pointerCoordinates: { x: event.clientX, y: event.clientY }
      })
      const zone = hit && droppableContainers.get(hit.id)
      const rect = hit && droppableRects.get(hit.id)
      onRelease(hit, zone && rect ? { id: zone.id, data: zone.data, disabled: zone.disabled, rect } : null, event)
    }
    document.addEventListener('pointerup', release, true)
    return () => document.removeEventListener('pointerup', release, true)
  }, [active, activatorEvent, droppableContainers, droppableRects, collision, onRelease])
}
