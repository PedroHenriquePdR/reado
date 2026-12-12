import { describe, expect, it } from 'vitest'
import { timeZoneLabel, timeZoneOffset } from './date'

describe('fuso do sistema nas Configurações (E102)', () => {
  it.each([
    ['America/Sao_Paulo', '2026-12-11', '−03:00', '(GMT-0300) Sao Paulo'],
    ['Asia/Kolkata', '2026-12-11', '+05:30', '(GMT+0530) Kolkata'],
    ['America/New_York', '2026-07-01', '−04:00', '(GMT-0400) New York'],
    ['America/New_York', '2026-01-15', '−05:00', '(GMT-0500) New York'],
    ['UTC', '2026-12-11', '+00:00', '(GMT+0000) UTC']
  ])('%s em %s', (zone, day, offset, label) => {
    const at = new Date(`${day}T12:00:00Z`)
    expect(timeZoneLabel(zone, at)).toBe(label)
    expect(timeZoneOffset(zone, at)).toBe(offset)
  })
})
