import { describe, expect, it } from 'vitest'
import { useTestDatabase } from '../testing/database'
import { createLabel, ensureLabel, listLabels, updateLabel } from './labels'
import { createTask } from './tasks'

useTestDatabase()

describe('nome de etiqueta sem caixa nem acento (E33)', () => {
  it('"@cafe" acha "Café" e "CAFÉ" não cria outra', () => {
    const cafe = createLabel({ name: 'Café' })
    expect(ensureLabel('cafe').id).toBe(cafe.id)
    expect(ensureLabel('CAFÉ').id).toBe(cafe.id)
    expect(createTask({ content: 'Moer grãos', labelNames: ['cafe'] }).labelIds).toEqual([cafe.id])
    expect(listLabels()).toHaveLength(1)
  })

  it('criar ou renomear para um nome igual sem acento é recusado; a própria etiqueta pode mudar a grafia', () => {
    const cafe = createLabel({ name: 'Café' })
    const cha = createLabel({ name: 'Chá' })
    expect(() => createLabel({ name: 'cafe' })).toThrow()
    expect(() => updateLabel({ id: cha.id, name: 'CAFE' })).toThrow()
    expect(updateLabel({ id: cafe.id, name: 'CAFÉ' }).name).toBe('CAFÉ')
  })
})
