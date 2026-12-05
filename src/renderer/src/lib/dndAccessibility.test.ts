import { describe, expect, it } from 'vitest'
import { createTranslator } from '@shared/i18n'
import { dndAccessibility } from './dndAccessibility'

const named = (label?: string) => ({ id: label ?? 'x', data: { current: label ? { label } : {} } })

describe('anúncios do arrastar (E31i)', () => {
  it('em português, com o nome do item e do destino', () => {
    const { announcements, screenReaderInstructions } = dndAccessibility(createTranslator('pt-BR'))
    const active = named('Comprar café') as never
    expect(announcements.onDragStart({ active })).toBe('Pegou Comprar café.')
    expect(announcements.onDragOver({ active, over: named('Ler livro') as never })).toBe(
      'Comprar café está sobre Ler livro.'
    )
    expect(announcements.onDragEnd({ active, over: null })).toBe('Comprar café solto.')
    expect(announcements.onDragCancel({ active, over: null })).toMatch(/^Arrasto cancelado/)
    expect(screenReaderInstructions.draggable).toMatch(/Espaço ou Enter/)
  })

  it('em inglês, e um nome genérico quando o item não tem rótulo', () => {
    const { announcements } = dndAccessibility(createTranslator('en'))
    expect(announcements.onDragStart({ active: named() as never })).toBe('Picked up item.')
  })
})
