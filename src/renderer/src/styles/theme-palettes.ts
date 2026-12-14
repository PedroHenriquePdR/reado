import { THEME_PALETTES, type ThemePalette } from '@shared/types'

// The first four colors reproduce the measured miniatures. Text and solid
// buttons use separate shades for contrast on tinted surfaces and white.
type Colors = readonly [
  sidebar: string, accent: string, selected: string, hover: string,
  ink: string, solid: string, solidHover: string
]

const samples: Record<'light' | 'dark', Record<ThemePalette, Colors>> = {
  light: {
    reado: ['#fcf9f9', '#dc4c3e', '#fee6e3', '#f6efee', '#b23e32', '#ca4639', '#b23e32'],
    moonstone: ['#f8f9fc', '#4a5462', '#eeeeee', '#f2f2f2', '#4a5462', '#6c7480', '#5f6671'],
    tangerine: ['#fcf9f8', '#d68400', '#feebe3', '#f6f1ee', '#8f5800', '#a56600', '#915a00'],
    kale: ['#f9faf8', '#4c7a45', '#ecf2dd', '#eff2ec', '#456f3f', '#517e4b', '#476f42'],
    blueberry: ['#f8fafc', '#3669ba', '#e3f2fe', '#eef2f6', '#3364b1', '#4474bf', '#3c66a8'],
    lavender: ['#f9f9fc', '#766bbd', '#f1eeff', '#f1eef6', '#655ca3', '#7469b9', '#665ca3'],
    raspberry: ['#fbf9f9', '#c94f71', '#ffeaef', '#f2ecf0', '#a7425e', '#c14c6c', '#aa435f']
  },
  dark: {
    reado: ['#262626', '#d04348', '#472525', '#322f2a', '#e39093', '#ce4247', '#b53a3e'],
    moonstone: ['#262626', '#677890', '#2f3033', '#2f2f31', '#9ca7b7', '#64748c', '#58667b'],
    tangerine: ['#272624', '#a36b00', '#392f17', '#312f2b', '#c5a25e', '#a06900', '#8d5c00'],
    kale: ['#262623', '#53824c', '#2e3321', '#303029', '#8fae8b', '#517f4a', '#477041'],
    blueberry: ['#252627', '#2a7bbd', '#27313c', '#2d3033', '#79acd5', '#2977b7', '#2469a1'],
    lavender: ['#262627', '#776cbd', '#312e3a', '#2f2f33', '#a8a1d5', '#756ab9', '#675da3'],
    raspberry: ['#282525', '#c64a6d', '#3b2b2f', '#322e2e', '#dc91a6', '#c4496c', '#ac405f']
  }
}

/** The same seven miniatures are available in either mode. Keep the default
 * application theme's own colors, which differ slightly from its preview. */
export function themePaletteStyles(): string {
  return (['light', 'dark'] as const).flatMap(mode => THEME_PALETTES.map(id => {
    const [sidebar, accent, selected, hover, ink, solid, solidHover] = samples[mode][id]
    const root = `html[data-theme='${mode}']`
    const preview = `${root} [data-swatch='${id}'] {
      --sample-sidebar: ${sidebar};
      --sample-accent: ${accent};
      --sample-selected: ${selected};
      --sample-hover: ${hover};
      --sample-ink: ${ink};
    }`
    if (id === 'reado') return preview
    return `${preview}
    ${root}[data-palette='${id}'] {
      --bg-sidebar: ${sidebar};
      --bg-active: ${selected};
      --bg-hover: ${hover};
      --accent: ${ink};
      --accent-soft: ${selected};
      --accent-text: ${ink};
      --accent-strong: ${ink};
      --accent-solid: ${solid};
      --accent-solid-hover: ${solidHover};
      --sidebar-add-task: ${ink};
      --sidebar-add-symbol: ${solid};
      --sidebar-add-hover: ${ink};
      --sidebar-active-text: ${ink};
      --view-icon: ${ink};
      --sidebar-count-active: ${ink};
      --quick-add-submit: ${solid};
      --quick-add-submit-hover: ${solidHover};
      --quick-add-mark: ${selected};
      --switch-on: ${solid};
    }`
  })).join('\n')
}
