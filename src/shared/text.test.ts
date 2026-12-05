import { describe, expect, it } from 'vitest'
import { normalizeText } from './text'

describe('normalizeText', () => {
  it('remove acentos, caixa e espaços das pontas', () => {
    expect(normalizeText('  Café com Pão  ')).toBe('cafe com pao')
    expect(normalizeText('AÇÃO')).toBe('acao')
    expect(normalizeText('Reuniões')).toBe(normalizeText('reunioes'))
  })

  it('não depende do locale da máquina (i turco)', () => {
    expect(normalizeText('ISTANBUL')).toBe('istanbul')
    expect(normalizeText('İ')).toBe('i')
  })
})
