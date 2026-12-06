import { describe, expect, it } from 'vitest'
import { DURATION_CHOICES, durationEnd, formatDuration, resizedDuration, weekBlockHeight } from './duration'

describe('duração na tela (E43b)', () => {
  it('escreve como o original: 15m, 1h, 1h30m', () => {
    expect(formatDuration(15, 'minute')).toBe('15m')
    expect(formatDuration(60, 'minute')).toBe('1h')
    expect(formatDuration(90, 'minute')).toBe('1h30m')
    expect(formatDuration(1_439, 'minute')).toBe('23h59m')
    expect(formatDuration(2, 'day')).toBe('2d')
    expect(formatDuration(null, null)).toBe('')
  })

  it('as escolhas começam como no original', () => {
    expect(DURATION_CHOICES.slice(0, 6)).toEqual([15, 30, 45, 60, 90, 120])
  })

  it('o fim do intervalo, para mostrar 15:00–16:30', () => {
    const start = new Date(2026, 11, 4, 15, 0).toISOString()
    expect(durationEnd(start, 90, 'minute')?.getHours()).toBe(16)
    expect(durationEnd(start, 90, 'minute')?.getMinutes()).toBe(30)
    expect(durationEnd(null, 90, 'minute')).toBeNull()
    expect(durationEnd(start, 2, 'day')).toBeNull()
  })
})

describe('bloco na semana (E43d)', () => {
  it('altura pela duração e arrasto em passos de 15 min', () => {
    expect(weekBlockHeight(null)).toBe(22)
    expect(weekBlockHeight(30)).toBe(30)
    expect(weekBlockHeight(120)).toBe(120)
    expect(weekBlockHeight(1_439)).toBe(240)
    // 1 px per minute; the drag rounds to 15 min and stays within 15–1,439.
    expect(resizedDuration(30, 22)).toBe(45)
    expect(resizedDuration(30, -100)).toBe(15)
    expect(resizedDuration(1_430, 200)).toBe(1_439)
  })
})
