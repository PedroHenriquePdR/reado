/**
 * Color names accepted for projects, labels and filters, with their hex
 * values. `pink` is kept for labels created automatically by older versions
 * (it was missing here, so those labels rendered grey).
 */
export const COLOR_HEX = {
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
  pink: '#ff8d85',
  peach: '#ffc993',
  taupe: '#ccac93'
} as const

export type ColorName = keyof typeof COLOR_HEX

export const COLOR_NAMES = Object.keys(COLOR_HEX) as [ColorName, ...ColorName[]]

/** Colors offered by the color pickers. */
export const PICKER_COLORS: ColorName[] = [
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

export function isColorName(value: string): value is ColorName {
  return Object.prototype.hasOwnProperty.call(COLOR_HEX, value)
}
