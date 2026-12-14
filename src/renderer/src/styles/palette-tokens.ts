import { paletteDeclarations } from '@shared/palette'
import { themePaletteStyles } from './theme-palettes'

/**
 * Puts the color tokens of both themes in the page (E39). The values live in
 * @shared/palette, the single source also used by the tests and the import.
 */
export function installPaletteTokens(doc: Document = document): void {
  if (doc.getElementById('reado-palette')) return
  const style = doc.createElement('style')
  style.id = 'reado-palette'
  style.textContent =
    `:root { ${paletteDeclarations('light')} }\n` +
    `html[data-theme='dark'] { ${paletteDeclarations('dark')} }\n` +
    themePaletteStyles()
  doc.head.append(style)
}
