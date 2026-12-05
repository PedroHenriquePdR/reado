import { describe, expect, it } from 'vitest'
import { acceleratorKeys } from './accelerator'

describe('teclas de um atalho do Electron (E10)', () => {
  it('nomes que as pessoas reconhecem', () => {
    expect(acceleratorKeys('Control+Space', 'Espaço')).toEqual(['Ctrl', 'Espaço'])
    expect(acceleratorKeys('Control+Shift+Space', 'Espaço')).toEqual(['Ctrl', 'Shift', 'Espaço'])
    expect(acceleratorKeys('CommandOrControl+Alt+a', 'Space')).toEqual(['Ctrl', 'Alt', 'A'])
    expect(acceleratorKeys('F5', 'Espaço')).toEqual(['F5'])
  })
})
