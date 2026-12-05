import { COLOR_HEX, PICKER_COLORS } from '@shared/palette'

const COLORS: Record<string, string> = COLOR_HEX

export const PROJECT_COLORS: string[] = PICKER_COLORS

export function colorHex(name: string | null | undefined): string {
  if (!name) return COLORS.charcoal
  return COLORS[name] ?? COLORS.charcoal
}

export const PRIORITY_COLORS: Record<number, string> = {
  1: '#d1453b',
  2: '#eb8909',
  3: '#246fe0',
  4: '#999999'
}

export const PRIORITY_LABELS: Record<number, string> = {
  1: 'Prioridade 1',
  2: 'Prioridade 2',
  3: 'Prioridade 3',
  4: 'Prioridade 4'
}
