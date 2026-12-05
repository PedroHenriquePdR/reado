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
