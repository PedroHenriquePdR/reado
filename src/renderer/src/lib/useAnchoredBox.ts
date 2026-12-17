import { useLayoutEffect, type RefObject } from 'react'
import { computePosition, type Placement } from './popoverPosition'

/**
 * A child of the same popover stays inside the parent's outside-click boundary.
 * Fixed positioning lets it extend beyond the scrollable part of that parent.
 */
export function useAnchoredBox(
  anchor: RefObject<HTMLElement | null>,
  box: RefObject<HTMLElement | null>,
  placement: Placement,
  active = true,
  besideWhenAbove = false
): void {
  useLayoutEffect(() => {
    const node = box.current
    const target = anchor.current
    if (!active || !target || !node) return
    const parent = target.closest<HTMLElement>('[role="dialog"]')
    const place = () => {
      // A time and its day can still be submitted together. When the popup
      // flips above its trigger it would otherwise cover all seven columns.
      if (besideWhenAbove && parent) parent.style.marginLeft = ''
      const rect = target.getBoundingClientRect()
      if (placement === 'choice' || node.getAttribute('role') === 'listbox') {
        const room = Math.max(rect.top, window.innerHeight - rect.bottom) - 12
        const max = placement === 'choice' ? 280 : 250
        node.style.maxHeight = room < max ? Math.max(36, room) + 'px' : ''
      }
      const position = computePosition(
        rect,
        { width: node.offsetWidth, height: node.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight },
        placement
      )
      if (besideWhenAbove && parent) {
        const panel = parent.getBoundingClientRect()
        const width = node.offsetWidth
        if (position.top < rect.bottom && window.innerWidth >= panel.width + width + 20) {
          const space = panel.left >= window.innerWidth - panel.right
          const offset = space ? Math.max(0, width + 12 - panel.left)
            : Math.min(0, window.innerWidth - width - 12 - panel.right)
          parent.style.marginLeft = offset + 'px'
          position.left = (space ? panel.left - width - 4 : panel.right + 4) + offset
        } else {
          position.left = Math.max(8, Math.min(Math.round(rect.left + (rect.width - width) / 2), window.innerWidth - width - 8))
        }
      }
      node.style.top = position.top + 'px'
      node.style.left = position.left + 'px'
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(target)
    observer.observe(node)
    // Closing another control, changing the preview or resizing a parent
    // can move a trigger without changing its own size.
    if (parent) observer.observe(parent)
    const reposition = (event: Event) => {
      if (event.target instanceof Node && event.target.contains(target)) place()
    }
    window.addEventListener('resize', place)
    window.addEventListener('scroll', reposition, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', reposition, true)
      if (besideWhenAbove && parent) parent.style.marginLeft = ''
      observer.disconnect()
    }
  }, [active, anchor, box, placement, besideWhenAbove])
}
