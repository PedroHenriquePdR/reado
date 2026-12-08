import { describe, expect, it } from 'vitest'
import { getHistoryStatus, undo } from '../history'
import { useTestDatabase } from '../testing/database'
import { createFilter, listFilters, reorderFilters, updateFilter } from './filters'
import { createLabel, getLabel, listLabels, updateLabel } from './labels'
import { createProject, updateProject } from './projects'

useTestDatabase()

describe('filtros e etiquetas: favoritos e ordem (E18)', () => {
  it('reordenar filtros grava a ordem nova, que a lista devolve', () => {
    const a = createFilter({ name: 'A', query: 'hoje' })
    const b = createFilter({ name: 'B', query: 'p1' })
    const c = createFilter({ name: 'C', query: 'sem data' })

    const result = reorderFilters({
      items: [
        { id: c.id, filterOrder: 0 },
        { id: a.id, filterOrder: 1 },
        { id: b.id, filterOrder: 2 }
      ]
    })
    expect(result.map((filter) => filter.name)).toEqual(['C', 'A', 'B'])
    expect(listFilters().map((filter) => filter.name)).toEqual(['C', 'A', 'B'])
  })

  it('reordenar filtros é um passo do desfazer e, como todo passo, apaga o refazer (E24b)', () => {
    const a = createFilter({ name: 'A', query: 'hoje' })
    const b = createFilter({ name: 'B', query: 'p1' })
    const project = createProject({ name: 'Obra' })
    updateProject({ id: project.id, name: 'Obra 2' })
    undo()
    expect(getHistoryStatus().canRedo).toBe(true)

    reorderFilters({ items: [{ id: b.id, filterOrder: 0 }, { id: a.id, filterOrder: 1 }] })
    expect(getHistoryStatus().canRedo).toBe(false)
    undo()
    expect(listFilters().map((filter) => filter.id)).toEqual([a.id, b.id])
  })

  it('favoritar filtro e etiqueta; o da etiqueta se desfaz', () => {
    const filter = createFilter({ name: 'Urgentes', query: 'p1' })
    expect(updateFilter({ id: filter.id, isFavorite: true }).isFavorite).toBe(true)
    expect(listFilters()[0].isFavorite).toBe(true)

    const label = createLabel({ name: 'casa' })
    updateLabel({ id: label.id, isFavorite: true })
    expect(getLabel(label.id)?.isFavorite).toBe(true)
    undo()
    expect(getLabel(label.id)?.isFavorite).toBe(false)
  })
})

describe('descrição do filtro (E77)', () => {
  it('começa vazia, salva aparada e o desfazer volta', () => {
    const filter = createFilter({ name: 'Foco E77', query: 'p1' })
    expect(filter.description).toBe('')
    const updated = updateFilter({ id: filter.id, description: '  Só o urgente  ' })
    expect(updated.description).toBe('Só o urgente')
    expect(listFilters().find((entry) => entry.id === filter.id)?.description).toBe('Só o urgente')
    undo()
    expect(listFilters().find((entry) => entry.id === filter.id)?.description).toBe('')
  })
})

describe('etiqueta acima ou abaixo (E78)', () => {
  it('cria na posição pedida, entre as vizinhas, e o desfazer a remove', () => {
    const a = createLabel({ name: 'a-E78' })
    const c = createLabel({ name: 'c-E78' })
    createLabel({ name: 'b-E78', labelOrder: (a.labelOrder + c.labelOrder) / 2 })
    expect(listLabels().map((label) => label.name)).toEqual(['a-E78', 'b-E78', 'c-E78'])
    undo()
    expect(listLabels().map((label) => label.name)).toEqual(['a-E78', 'c-E78'])
  })
})
