/**
 * Where a popover or menu goes next to its anchor (plan E11/E13 infra):
 * below the anchor (aligned to its end or start) or beside it (submenus),
 * flipped when it would leave the window, and kept inside it.
 */

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export type Placement = 'bottom-end' | 'bottom-start' | 'bottom-center' | 'right-start' | 'header-end' | 'choice' | 'picker' | 'menu-picker' | 'month'

const GAP = 4
const MARGIN = 8

export function computePosition(
  anchor: Box,
  size: { width: number; height: number },
  viewport: { width: number; height: number },
  placement: Placement
): { top: number; left: number } {
  let top: number
  let left: number
  if (placement === 'menu-picker') {
    left = anchor.x + (anchor.width - size.width) / 2
    top = anchor.y + anchor.height - GAP - size.height
    if (top < MARGIN) top = anchor.y + GAP
  } else if (placement === 'right-start') {
    left = anchor.x + anchor.width + GAP
    if (left + size.width > viewport.width - MARGIN) left = anchor.x - size.width - GAP
    top = anchor.y
    if (top + size.height > viewport.height - MARGIN) {
      top = anchor.y + anchor.height - size.height
    }
  } else {
    const gap = { month: GAP, choice: 3, 'header-end': 0, picker: 1, 'bottom-start': GAP, 'bottom-end': GAP, 'bottom-center': GAP }[placement]
    left = anchor.x
    if (placement === 'header-end') left = viewport.width - size.width - MARGIN
    if (placement === 'choice' || placement === 'picker' || placement === 'month') left += (anchor.width - size.width) / 2
    if (placement === 'bottom-end') left += anchor.width - size.width
    if (placement === 'bottom-center') left += (anchor.width - size.width) / 2 + GAP
    top = anchor.y + anchor.height + gap
    if (top + size.height > viewport.height - MARGIN && anchor.y - size.height - gap >= MARGIN) {
      top = anchor.y - size.height - gap
    }
  }
  const clamp = (value: number, max: number): number =>
    Math.max(MARGIN, Math.min(value, Math.max(MARGIN, max)))
  return {
    top: clamp(top, viewport.height - size.height - (placement === 'header-end' ? 6 : MARGIN)),
    left: clamp(left, viewport.width - size.width - MARGIN)
  }
}
