import * as chrono from 'chrono-node'
import { describe, expect, it } from 'vitest'
import { parseQuickAdd } from './parser'

/**
 * chrono reads 3-letter abbreviations as weekdays. Some are ordinary words
 * ("Ter paciência", "Dom de cantar", "Buy sun cream"): the parser drops
 * those (WORD_NOT_WEEKDAY, plan E33) and keeps the others ("Reunião seg").
 */
describe('chrono: abreviações de dia da semana', () => {
  const now = new Date(2026, 11, 4, 10, 0)
  const weekdayIn = (text: string): string | undefined =>
    [
      ...chrono.pt.casual.parse(text, now, { forwardDate: true }),
      ...chrono.en.casual.parse(text, now, { forwardDate: true })
    ].find((result) => result.start.isCertain('weekday'))?.text

  it.each([
    ['Ter paciência', 'Ter'],
    ['Dom de cantar', 'Dom'],
    ['Buy sun cream', 'sun'],
    ['I sat down', 'sat']
  ])('em "%s" o chrono vê "%s", e o parser não dá data', (text, word) => {
    expect(weekdayIn(text)).toBe(word)
    expect(parseQuickAdd(text, { now }).dueDate).toBeNull()
  })

  it.each([
    ['Reunião seg', 'seg', '2026-12-07'],
    ['Reunião qua', 'qua', '2026-12-09']
  ])('em "%s" o chrono vê "%s", e a data vale', (text, word, dueDate) => {
    expect(weekdayIn(text)).toBe(word)
    expect(parseQuickAdd(text, { now }).dueDate).toBe(dueDate)
  })
})
