import { normalizeText } from '@shared/text'

/**
 * Keyboard navigation of menus (plan E11 infra), kept pure so it is tested
 * without a DOM: arrows and Home/End skip separators and disabled items;
 * typing jumps to the next item that starts with the typed text.
 */

export interface NavigableItem {
  label?: string
  disabled?: boolean
  separator?: boolean
  /** A group's title (plan E64): shown, never focused. */
  heading?: boolean
}

export type MoveKey = 'ArrowDown' | 'ArrowUp' | 'Home' | 'End'

const usable = (item: NavigableItem | undefined): boolean =>
  item !== undefined && !item.separator && !item.disabled && !item.heading

/** Next index for `key`, wrapping around; -1 when nothing can take focus. */
export function moveIndex(items: readonly NavigableItem[], current: number, key: MoveKey): number {
  const count = items.length
  if (!items.some(usable)) return -1
  if (key === 'Home' || key === 'End') {
    const step = key === 'Home' ? 1 : -1
    let index = key === 'Home' ? 0 : count - 1
    while (!usable(items[index])) index += step
    return index
  }
  const step = key === 'ArrowDown' ? 1 : -1
  let index = current
  for (let tries = 0; tries < count; tries += 1) {
    index = (((index + step) % count) + count) % count
    if (usable(items[index])) return index
  }
  return current
}

/**
 * Item for the typed text, searching after `current` and wrapping. Typing
 * the same letter again ("aa") cycles through the items starting with it.
 */
export function typeaheadIndex(
  items: readonly NavigableItem[],
  current: number,
  typed: string
): number {
  const query = normalizeText(typed)
  if (!query) return current
  const sameLetter = [...query].every((char) => char === query[0])
  const find = (prefix: string, startAfter: number): number => {
    const count = items.length
    for (let offset = 1; offset <= count; offset += 1) {
      const index = (startAfter + offset) % count
      const item = items[index]
      if (usable(item) && normalizeText(item.label ?? '').startsWith(prefix)) return index
    }
    return -1
  }
  // A longer query refines the current item; a repeated letter moves on.
  const exact = find(query, query.length > 1 && !sameLetter ? current - 1 : current)
  if (exact !== -1) return exact
  if (sameLetter) {
    const cycled = find(query[0], current)
    if (cycled !== -1) return cycled
  }
  return current
}
