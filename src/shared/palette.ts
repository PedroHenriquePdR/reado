/**
 * Colors for projects, labels and filters (E39).
 *
 * The 20 names, their order and the numeric ids (30–49) follow the current
 * Todoist palette (developer docs, `colors`). The hex values were read from
 * the tokens of the Todoist desktop app 9.37.0 installed here, in both
 * themes: `tint` is what icons and colored text use, `fill` is for larger
 * areas such as chart bars.
 *
 * Older ReaDo versions stored other names (olive, mint, sky, purple, pink,
 * peach). They stay valid as aliases, so no stored row or backup needs to
 * change; new writes use the official name.
 */
export const OFFICIAL_COLORS = [
  'berry_red',
  'red',
  'orange',
  'yellow',
  'olive_green',
  'lime_green',
  'green',
  'mint_green',
  'teal',
  'sky_blue',
  'light_blue',
  'blue',
  'grape',
  'violet',
  'lavender',
  'magenta',
  'salmon',
  'charcoal',
  'grey',
  'taupe'
] as const

export type OfficialColor = (typeof OFFICIAL_COLORS)[number]

/** Names written by older ReaDo versions, and what each means now. */
export const LEGACY_COLOR_ALIASES = {
  olive: 'olive_green',
  mint: 'mint_green',
  sky: 'sky_blue',
  purple: 'grape',
  // Labels created automatically by old versions; it was drawn as salmon.
  pink: 'salmon',
  // A light orange; the closest official color.
  peach: 'orange'
} as const satisfies Record<string, OfficialColor>

export type LegacyColor = keyof typeof LEGACY_COLOR_ALIASES

export type ColorName = OfficialColor | LegacyColor

export const COLOR_NAMES = [
  ...OFFICIAL_COLORS,
  ...(Object.keys(LEGACY_COLOR_ALIASES) as LegacyColor[])
] as [ColorName, ...ColorName[]]

export const DEFAULT_COLOR: OfficialColor = 'charcoal'

/** Colors offered by the color pickers: all 20, in the official order. */
export const PICKER_COLORS: readonly OfficialColor[] = OFFICIAL_COLORS

/** Todoist's numeric color ids (30 = berry_red … 49 = taupe). */
export const COLOR_IDS: Readonly<Record<OfficialColor, number>> = Object.fromEntries(
  OFFICIAL_COLORS.map((name, index) => [name, 30 + index])
) as Record<OfficialColor, number>

interface ThemeColor {
  tint: string
  fill: string
}

type Theme = 'light' | 'dark'

/** Hex per theme, as the original app draws them. */
export const COLOR_VALUES: Readonly<Record<Theme, Record<OfficialColor, ThemeColor>>> = {
  light: {
    berry_red: { tint: '#d43876', fill: '#b8255f' },
    red: { tint: '#ea584a', fill: '#dc4c3e' },
    orange: { tint: '#c77100', fill: '#f48318' },
    yellow: { tint: '#b29104', fill: '#fecf05' },
    olive_green: { tint: '#949c31', fill: '#aeb83a' },
    lime_green: { tint: '#65a33a', fill: '#7ecc48' },
    green: { tint: '#369307', fill: '#369307' },
    mint_green: { tint: '#42a393', fill: '#52ccb8' },
    teal: { tint: '#148fad', fill: '#148fad' },
    sky_blue: { tint: '#319dc0', fill: '#3ab9e2' },
    light_blue: { tint: '#6988a4', fill: '#96c3eb' },
    blue: { tint: '#4180ff', fill: '#2a67e2' },
    grape: { tint: '#692ec2', fill: '#692ec2' },
    violet: { tint: '#ca3fee', fill: '#ac30cc' },
    lavender: { tint: '#a4698c', fill: '#eb96c8' },
    magenta: { tint: '#e05095', fill: '#e05095' },
    salmon: { tint: '#ff8e84', fill: '#c9766f' },
    charcoal: { tint: '#808080', fill: '#808080' },
    grey: { tint: '#999999', fill: '#999999' },
    taupe: { tint: '#8f7a69', fill: '#ccae96' }
  },
  dark: {
    berry_red: { tint: '#d62b6f', fill: '#d62b6f' },
    red: { tint: '#cf473a', fill: '#dc4c3e' },
    orange: { tint: '#f48318', fill: '#f48318' },
    yellow: { tint: '#f0c50a', fill: '#fecf05' },
    olive_green: { tint: '#b3bf2b', fill: '#aeb83a' },
    lime_green: { tint: '#7ecc48', fill: '#7ecc48' },
    green: { tint: '#369307', fill: '#369307' },
    mint_green: { tint: '#52ccb8', fill: '#52ccb8' },
    teal: { tint: '#148fad', fill: '#148fad' },
    sky_blue: { tint: '#3ab9e2', fill: '#3ab9e2' },
    light_blue: { tint: '#96c3eb', fill: '#96c3eb' },
    blue: { tint: '#5c91ff', fill: '#2a67e2' },
    grape: { tint: '#8758ce', fill: '#692ec2' },
    violet: { tint: '#ac30cc', fill: '#ac30cc' },
    lavender: { tint: '#eb96c8', fill: '#eb96c8' },
    magenta: { tint: '#e05095', fill: '#e05095' },
    salmon: { tint: '#ff8e84', fill: '#ff8e84' },
    charcoal: { tint: '#808080', fill: '#808080' },
    grey: { tint: '#999999', fill: '#999999' },
    taupe: { tint: '#e3ad82', fill: '#ccae96' }
  }
}

export function isColorName(value: string): value is ColorName {
  return (
    (OFFICIAL_COLORS as readonly string[]).includes(value) ||
    Object.prototype.hasOwnProperty.call(LEGACY_COLOR_ALIASES, value)
  )
}

/** The official name for any stored name; unknown or empty → charcoal. */
export function canonicalColor(value: string | null | undefined): OfficialColor {
  if (!value) return DEFAULT_COLOR
  if ((OFFICIAL_COLORS as readonly string[]).includes(value)) return value as OfficialColor
  if (Object.prototype.hasOwnProperty.call(LEGACY_COLOR_ALIASES, value)) {
    return LEGACY_COLOR_ALIASES[value as LegacyColor]
  }
  return DEFAULT_COLOR
}

/** Custom property name of a color; `fill` for areas, otherwise the tint. */
export function colorToken(name: OfficialColor, kind: 'tint' | 'fill' = 'tint'): string {
  const base = `--color-${name.replace(/_/g, '-')}`
  return kind === 'fill' ? `${base}-fill` : base
}

/** CSS declarations of every color token for one theme. */
export function paletteDeclarations(theme: Theme): string {
  return OFFICIAL_COLORS.map((name) => {
    const value = COLOR_VALUES[theme][name]
    return `${colorToken(name)}: ${value.tint}; ${colorToken(name, 'fill')}: ${value.fill};`
  }).join(' ')
}
