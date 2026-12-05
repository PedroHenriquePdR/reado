import * as chrono from 'chrono-node'
import { describe, expect, it } from 'vitest'

/**
 * What chrono finds in ordinary words — the reason for isRealDate in
 * parser.ts (plan E33). If a chrono update stops matching one of these,
 * the filter for it may no longer be needed.
 */
describe('chrono: falsos positivos que o parser descarta', () => {
  const now = new Date(2026, 11, 4, 10, 0)
  const found = (text: string): string[] =>
    [
      ...chrono.pt.casual.parse(text, now, { forwardDate: true }),
      ...chrono.en.casual.parse(text, now, { forwardDate: true })
    ].map((result) => result.text)

  it.each([
    ['2h de leitura', '2h'],
    ['Comer 1/2 pizza', '1/2']
  ])('em "%s" o chrono acha "%s"', (text, match) => {
    expect(found(text)).toContain(match)
  })
})
