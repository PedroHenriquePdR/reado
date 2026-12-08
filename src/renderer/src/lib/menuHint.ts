/** A shortcut as the original's menus show it (plan E84): "Ctrl+Shift+N" reads "Ctrl ⇧ N". */
export function menuHint(hint: string): string {
  return hint
    .split('+')
    .map((part) => (part === 'Shift' ? '⇧' : part))
    .join(' ')
}
