import { describe, expect, it } from 'vitest'
import { LayerStack } from './layers'

describe('pilha de camadas (E31)', () => {
  it('Esc fecha só a camada do topo', () => {
    const stack = new LayerStack()
    const closed: string[] = []
    const preferences = stack.push('modal', () => closed.push('preferências'))
    stack.push('modal', () => closed.push('confirmação'))

    expect(stack.escape()).toBe(true)
    expect(closed).toEqual(['confirmação'])
    expect(stack.topModal()).not.toBe(preferences)
  })

  it('sem camadas, Esc segue para o resto do app', () => {
    expect(new LayerStack().escape()).toBe(false)
  })

  it('modal e popover bloqueiam atalhos de tecla única; o painel não', () => {
    const stack = new LayerStack()
    const panel = stack.push('panel')
    expect(stack.blocksShortcuts()).toBe(false)
    const menu = stack.push('popover')
    expect(stack.blocksShortcuts()).toBe(true)
    stack.remove(menu)
    stack.remove(panel)
    expect(stack.blocksShortcuts()).toBe(false)
  })

  it('a tarefa do modal recebe atalhos só enquanto nada mais estiver sobre ele', () => {
    const stack = new LayerStack()
    stack.push('modal')
    expect(stack.blocksShortcuts(true)).toBe(false)
    const menu = stack.push('popover')
    expect(stack.blocksShortcuts(true)).toBe(true)
    stack.remove(menu)
    stack.push('drag')
    expect(stack.blocksShortcuts(true)).toBe(true)
  })

  it('o modal de cima é o único que não fica inerte', () => {
    const stack = new LayerStack()
    const lower = stack.push('modal')
    const upper = stack.push('modal')
    stack.push('popover')
    expect(stack.topModal()).toBe(upper)
    stack.remove(upper)
    expect(stack.topModal()).toBe(lower)
  })

  it('avisa os assinantes a cada mudança', () => {
    const stack = new LayerStack()
    let calls = 0
    const off = stack.subscribe(() => (calls += 1))
    const id = stack.push('modal')
    stack.remove(id)
    stack.remove(id)
    off()
    stack.push('modal')
    expect(calls).toBe(2)
  })
})
