/**
 * Multi-selection as in the original (plan E41b). `ids` are the rows in
 * display order.
 */

/** Shift+click: everything between the anchor and the target joins the selection. */
export function selectRange(ids: string[], selected: string[], anchor: string | null, target: string): string[] {
  const from = anchor ? ids.indexOf(anchor) : -1
  const to = ids.indexOf(target)
  if (to < 0) return selected
  const range = from < 0 ? [target] : ids.slice(Math.min(from, to), Math.max(from, to) + 1)
  const result = new Set(selected)
  for (const id of range) result.add(id)
  return [...result]
}

/** Shift+↓ / Shift+↑: the focused row and its neighbour are selected; the focus moves. */
export function extendSelection(
  ids: string[],
  selected: string[],
  focused: string,
  step: 1 | -1
): { selected: string[]; focus: string } {
  const index = ids.indexOf(focused)
  const next = ids[index + step]
  const withFocused = selected.includes(focused) ? selected : [...selected, focused]
  if (index < 0 || !next) return { selected: withFocused, focus: focused }
  return { selected: withFocused.includes(next) ? withFocused : [...withFocused, next], focus: next }
}
