/** The text of the taskbar badge (plan E28a): 1–9, then "9+", as the original. */
export function badgeLabel(count: number): string {
  if (!Number.isFinite(count) || count < 1) return ''
  return count > 9 ? '9+' : String(Math.floor(count))
}
