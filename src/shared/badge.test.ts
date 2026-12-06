import { describe, expect, it } from 'vitest'
import { badgeLabel } from './badge'

/** Plan E28a: the number on the Windows taskbar icon, as the original. */
describe('selo do ícone (E28a)', () => {
  it('nada com zero, 1 a 9 e depois 9+', () => {
    expect(badgeLabel(0)).toBe('')
    expect(badgeLabel(-3)).toBe('')
    expect(badgeLabel(1)).toBe('1')
    expect(badgeLabel(9)).toBe('9')
    expect(badgeLabel(10)).toBe('9+')
    expect(badgeLabel(250)).toBe('9+')
  })
})
