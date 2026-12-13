import { describe, expect, it } from 'vitest'
import { LIMITS, limitCounter, splitPastedTitle } from './limits'

/** Plan E47b, decision 23: one place for the text limits. */
describe('limites de texto (E47b)', () => {
  it('mantém os maiores que os do original e sobe os menores', () => {
    expect(LIMITS).toMatchObject({
      taskContent: 2_000,
      taskDescription: 20_000,
      name: 200,
      filterQuery: 1_024,
      comment: 15_000,
      labelsPerTask: 100
    })
    // Copying a task as text carries its name and description.
    expect(LIMITS.copyText).toBeGreaterThanOrEqual(LIMITS.taskContent + LIMITS.taskDescription)
  })

  it('o contador aparece a partir de 90% do limite', () => {
    expect(limitCounter(1_799, 2_000)).toBeNull()
    expect(limitCounter(1_800, 2_000)).toEqual({ text: '1800/2000', over: false })
    expect(limitCounter(2_001, 2_000)).toEqual({ text: '2001/2000', over: true })
  })

  it('o texto colado que passa do limite do título vai para a descrição', () => {
    expect(splitPastedTitle({ value: 'Ler ', start: 4, end: 4, pasted: 'livro', limit: 20 })).toEqual({ title: 'Ler livro', overflow: '' })
    expect(splitPastedTitle({ value: 'Ler ', start: 4, end: 4, pasted: 'um capítulo por dia', limit: 12 })).toEqual({
      title: 'Ler um capít',
      overflow: 'ulo por dia'
    })
    // The selection is replaced, as a paste does.
    expect(splitPastedTitle({ value: 'ABCDE', start: 1, end: 4, pasted: 'xy', limit: 10 })).toEqual({ title: 'AxyE', overflow: '' })
  })
})

it('o excedente fica com o grafema inteiro no limite do título (E120)', () => {
  const start = 'a'.repeat(LIMITS.taskContent - 1)
  for (const ending of ['😀fim', 'e\u0301poca', '🇧🇷', '👩‍🔧']) {
    const split = splitPastedTitle({
      value: '', start: 0, end: 0, pasted: start + ending, limit: LIMITS.taskContent
    })
    expect(split.title.length).toBe(start.length)
    expect(split.overflow).toBe(ending)
  }
})
