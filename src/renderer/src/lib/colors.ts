import { PICKER_COLORS, canonicalColor, colorToken } from '@shared/palette'

export const PROJECT_COLORS: readonly string[] = PICKER_COLORS

/**
 * CSS value of a project, label or filter color, following the theme (E39).
 * Old names (olive, mint, sky, purple, pink, peach) resolve to their
 * official color; anything unknown is charcoal.
 */
export function colorVar(name: string | null | undefined): string {
  return `var(${colorToken(canonicalColor(name))})`
}

/** Priority colors as theme tokens (global.css: --priority-1 … --priority-4). */
export const PRIORITY_COLORS: Record<number, string> = {
  1: 'var(--priority-1)',
  2: 'var(--priority-2)',
  3: 'var(--priority-3)',
  4: 'var(--priority-4)'
}

export const PRIORITY_LABELS: Record<number, string> = {
  1: 'Prioridade 1',
  2: 'Prioridade 2',
  3: 'Prioridade 3',
  4: 'Prioridade 4'
}
