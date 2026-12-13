/**
 * Canonical form used to compare names and search text: no diacritics, lower
 * case, trimmed. `toLowerCase` (not `toLocaleLowerCase`) keeps the result
 * independent of the machine locale (e.g. Turkish dotted/dotless i).
 */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

/** Match an existing multi-word name without consuming an implicit next term. */
export function knownNamePrefix(text: string, names: readonly { name: string }[]): string | null {
  if (!/\S\s+\S/u.test(text)) return null
  const wanted = new Set<string>()
  let longest = 0
  for (const { name } of names) {
    if (!name.includes(' ')) continue
    const key = normalizeText(name)
    wanted.add(key)
    longest = Math.max(longest, key.length)
  }
  if (!longest) return null
  let best: string | null = null
  for (const part of text.matchAll(/\S+/gu)) {
    if (!part.index) continue
    const candidate = text.slice(0, part.index + part[0].length)
    const key = normalizeText(candidate).replace(/\s+/gu, ' ')
    if (key.length > longest) break
    if (wanted.has(key)) best = candidate
  }
  return best
}
