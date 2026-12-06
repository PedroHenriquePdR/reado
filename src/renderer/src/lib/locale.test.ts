import { afterEach, describe, expect, it } from 'vitest'
import { formatDateLabel, formatGroupTitle } from './format'
import { intlLocale, setUiLanguage } from './locale'

/** Plan E27c2: dates follow the interface language. */
describe('datas no idioma da interface (E27c2)', () => {
  afterEach(() => setUiLanguage('pt-BR'))

  it('pt-BR por padrão; em inglês, as palavras e o formato do inglês', () => {
    expect(formatDateLabel('2026-12-07', '2026-12-07')).toBe('Hoje')
    expect(formatGroupTitle('2026-12-08', '2026-12-07')).toBe('Amanhã · 8 dez')
    setUiLanguage('en')
    expect(intlLocale()).toBe('en-US')
    expect(formatDateLabel('2026-12-07', '2026-12-07')).toBe('Today')
    expect(formatDateLabel('2026-12-06', '2026-12-07')).toBe('Yesterday')
    expect(formatGroupTitle('2026-12-08', '2026-12-07')).toBe('Tomorrow · Dec 8')
    expect(formatGroupTitle('2026-12-14', '2026-12-07')).toBe('Monday · Dec 14')
  })
})
