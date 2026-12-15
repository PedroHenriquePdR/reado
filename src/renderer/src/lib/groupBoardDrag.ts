import { useRef } from 'react'
import { pointerWithin, type CollisionDetection, type KeyboardCoordinateGetter } from '@dnd-kit/core'

interface Column {
  id: string
  cards: string[]
  index: number
}

/** A keyboard move is one slot even across cards of very different heights.
 * The sensor reads the next key before React necessarily paints "over". */
export function useGroupTargets({ rememberRow = false } = {}) {
  const preferredRow = useRef(0)
  const target = useRef<string | null>(null)
  const keyboard: KeyboardCoordinateGetter = (event, { active, context }) => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) return
    event.preventDefault()
    const columns: Column[] = context.droppableContainers.getEnabled()
      .flatMap((entry) => entry.data.current?.column ?? [])
      .sort((a, b) => a.index - b.index)
    const current = target.current ?? String(active)
    const column = columns.find((item) => item.id === current || item.cards.includes(current))
    if (!column) return
    const row = column.cards.indexOf(current)
    // A round trip through an empty or folded column must not reorder
    // the card on return. Only a vertical arrow changes the chosen row.
    const desired = rememberRow && current !== String(active) ? preferredRow.current : Math.max(0, row)
    const vertical = event.code === 'ArrowUp' || event.code === 'ArrowDown'
    let next: string | undefined
    if (vertical) {
      next = column.cards[row + (event.code === 'ArrowDown' ? 1 : -1)]
    } else {
      const adjacent = columns[column.index + (event.code === 'ArrowRight' ? 1 : -1)]
      if (adjacent) next = adjacent.cards[Math.min(desired, adjacent.cards.length - 1)] ?? adjacent.id
    }
    const rect = next ? context.droppableRects.get(next) : null
    if (!rect || !next) return
    preferredRow.current = vertical ? column.cards.indexOf(next) : desired
    target.current = next
    return { x: rect.left, y: rect.top }
  }

  const collision: CollisionDetection = (args) => {
    if (!args.pointerCoordinates) return [{ id: target.current ?? args.active.id }]
    const { x, y } = args.pointerCoordinates
    // The scrollport can clip an otherwise valid droppable rectangle.
    if (!document.elementFromPoint(x, y)?.closest('[data-board-column]')) return []
    const under = pointerWithin(args)
    const column: Column | undefined = under.find((hit) => hit.data?.droppableContainer.data.current?.column)
      ?.data?.droppableContainer.data.current?.column
    if (!column) return []
    const from = column.cards.indexOf(String(args.active.id))
    if (from < 0) return [{ id: column.id }]
    const hit = under.find((candidate) => column.cards.includes(String(candidate.id)))
    if (hit) return [hit]
    // The pointer is in a gap. The card immediately below defines the
    // insertion slot, discounting the active card if moving down.
    const below = column.cards.findIndex((id) => (args.droppableRects.get(id)?.top ?? -Infinity) > y)
    if (below < 0) return [{ id: column.id }]
    return [{ id: column.cards[below > from ? below - 1 : below] }]
  }
  return { keyboard, collision, target }
}
