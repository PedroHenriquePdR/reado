const COLORS: Record<string, string> = {
  charcoal: '#808080',
  grey: '#b8b8b8',
  red: '#db4035',
  orange: '#ff9933',
  yellow: '#fad000',
  olive: '#afb83b',
  green: '#299438',
  mint: '#6accbc',
  teal: '#158fad',
  sky: '#14aaf5',
  blue: '#4073ff',
  purple: '#884dff',
  grape: '#884dff',
  violet: '#af38eb',
  lavender: '#eb96eb',
  magenta: '#e05194',
  salmon: '#ff8d85',
  peach: '#ffc993',
  taupe: '#ccac93'
}

export const PROJECT_COLORS = [
  'charcoal',
  'red',
  'orange',
  'yellow',
  'olive',
  'green',
  'teal',
  'blue',
  'grape',
  'violet',
  'magenta',
  'salmon'
]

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
