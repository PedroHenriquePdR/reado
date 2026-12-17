import { describe, expect, it } from 'vitest'
import { composerBounds, restoreBounds } from './window-state'

const primary = { x: 0, y: 32, width: 1440, height: 836 }
const left = { x: -1280, y: -600, width: 1280, height: 760 }

describe('geometria das janelas (E154)', () => {
  it('preserva o monitor à esquerda e acima da tela principal', () => {
    const saved = { x: -1100, y: -550, width: 900, height: 600, maximized: true }
    expect(restoreBounds(JSON.stringify(saved), primary, [left])).toMatchObject(saved)
  })

  it('recentraliza ao desconectar a tela sem ocupar as barras do sistema', () => {
    const saved = { x: -1100, y: -550, width: 900, height: 600, maximized: false }
    expect(restoreBounds(JSON.stringify(saved), primary, [])).toMatchObject({ ...saved, x: 270, y: 150 })
  })

  it('preserva a maior interseção e traz o restante da janela para a área útil', () => {
    const saved = { x: -1000, y: -90, width: 1100, height: 690 }
    expect(restoreBounds(JSON.stringify(saved), primary, [left])).toMatchObject({ ...saved, x: -1100, y: -530 })
  })

  it.each([null, '{', 'null', '{"width":"100","x":-50}', '{"y":2,"height":1e500}'])(
    'lê uma preferência incompleta ou inválida (%s)', data => {
      expect(restoreBounds(data, primary, [left])).toEqual({
        width: 1240, height: 820, x: 100, y: 40, minWidth: 600, minHeight: 480, maximized: false
      })
    }
  )

  it('centraliza a janela global no monitor onde está o ponteiro', () => {
    expect(composerBounds(left)).toEqual({ x: -980, y: -463, width: 680, height: 210 })
  })

  it('reduz até as dimensões mínimas quando a área útil é menor', () => {
    const area = { x: 15, y: 3, width: 450, height: 192 }
    expect(restoreBounds(null, area, [])).toEqual({ ...area, minWidth: 450, minHeight: 192, maximized: false })
    expect(composerBounds(area)).toEqual(area)
  })
})
