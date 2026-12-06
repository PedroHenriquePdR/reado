import { describe, expect, it } from 'vitest'
import { deadlineText, deadlineTone } from './deadline'

const now = new Date(2026, 11, 6, 10, 0)

describe('prazo na tela (E42)', () => {
  it('escreve o dia como as datas de vencimento', () => {
    expect(deadlineText('2026-12-06', now, '24')).toBe('Hoje')
    expect(deadlineText('2026-12-07', now, '24')).toBe('Amanhã')
    expect(deadlineText(null, now, '24')).toBe('')
  })

  it('vermelho quando o dia já passou; hoje em destaque', () => {
    expect(deadlineTone('2026-12-05', now)).toBe('overdue')
    expect(deadlineTone('2026-12-06', now)).toBe('today')
    expect(deadlineTone('2026-12-20', now)).toBe('future')
  })
})
