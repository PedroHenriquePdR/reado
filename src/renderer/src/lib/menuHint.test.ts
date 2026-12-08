import { describe, expect, it } from 'vitest'
import { menuHint } from './menuHint'

describe('menuHint (E84)', () => {
  it('mostra o atalho como no original', () => {
    expect(menuHint('Ctrl+Shift+N')).toBe('Ctrl ⇧ N')
    expect(menuHint('S')).toBe('S')
    expect(menuHint('?')).toBe('?')
  })
})
