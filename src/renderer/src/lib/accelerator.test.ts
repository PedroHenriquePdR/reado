import { describe, expect, it } from 'vitest'
import { acceleratorFromKey, acceleratorKeys } from './accelerator'

describe('teclas de um atalho do Electron (E10)', () => {
  it('nomes que as pessoas reconhecem', () => {
    expect(acceleratorKeys('Control+Space', 'Espaço')).toEqual(['Ctrl', 'Espaço'])
    expect(acceleratorKeys('Control+Shift+Space', 'Espaço')).toEqual(['Ctrl', 'Shift', 'Espaço'])
    expect(acceleratorKeys('CommandOrControl+Alt+a', 'Space')).toEqual(['Ctrl', 'Alt', 'A'])
    expect(acceleratorKeys('F5', 'Espaço')).toEqual(['F5'])
  })
})

describe('gravar um atalho global (E27a)', () => {
  const key = (key: string, code: string, mods: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>> = {}) => ({
    key,
    code,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    ...mods
  })
  it('modificadores mais uma tecla viram um atalho do Electron', () => {
    expect(acceleratorFromKey(key(' ', 'Space', { ctrlKey: true }))).toBe('Control+Space')
    expect(acceleratorFromKey(key('T', 'KeyT', { ctrlKey: true, shiftKey: true }))).toBe('Control+Shift+T')
    expect(acceleratorFromKey(key('ç', 'Digit1', { altKey: true }))).toBe('Alt+1')
    expect(acceleratorFromKey(key('x', 'KeyX', { metaKey: true, altKey: true }))).toBe('Alt+Super+X')
    expect(acceleratorFromKey(key('F8', 'F8'))).toBe('F8')
    expect(acceleratorFromKey(key('ArrowUp', 'ArrowUp', { ctrlKey: true }))).toBe('Control+Up')
  })

  it('só modificadores, tecla sem modificador ou tecla desconhecida: ainda não é atalho', () => {
    expect(acceleratorFromKey(key('Control', 'ControlLeft', { ctrlKey: true }))).toBeNull()
    expect(acceleratorFromKey(key('a', 'KeyA'))).toBeNull()
    expect(acceleratorFromKey(key('a', 'KeyA', { shiftKey: true }))).toBeNull()
    expect(acceleratorFromKey(key('Dead', 'IntlRo', { ctrlKey: true }))).toBeNull()
  })
})
