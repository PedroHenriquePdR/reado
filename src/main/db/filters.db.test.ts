import { describe, expect, it, vi } from 'vitest'
import { createTranslator } from '@shared/i18n'
import { getSqlite } from './database'
import { getHistoryStatus, redo, undo } from '../history'
import { filterUpdateSchema, labelUpdateSchema } from '../ipc/validation'
import { useTestDatabase } from '../testing/database'
import { createFilter, deleteFilter, duplicateFilter, listFilters, reorderFilters, updateFilter } from './filters'
import { createLabel, getLabel, listLabels, updateLabel } from './labels'
import { createProject, updateProject } from './projects'

// Keep the real pruning and transaction paths with a smaller journal for these fixtures.
vi.mock('@shared/limits', async (importOriginal) => {
  const original = await importOriginal<typeof import('@shared/limits')>()
  return { ...original, LIMITS: { ...original.LIMITS, historyPayload: 16 * 1024 } }
})

useTestDatabase()

describe('filtros e etiquetas: favoritos e ordem (E18)', () => {
  it('criar um filtro favorito é um único passo de histórico (E125)', () => {
    const plain = createFilter({ name: 'Normal', query: 'p1' })
    const saved = createFilter({ name: 'Favorito', query: 'p2', color: 'blue', isFavorite: true })
    expect(plain.isFavorite).toBe(false)
    expect(saved.isFavorite).toBe(true)
    undo()
    expect(listFilters()).toEqual([plain])
    redo()
    expect(listFilters()).toEqual([plain, saved])
  })

  it('o processo principal recusa edições obsoletas sem mexer no histórico (E125)', () => {
    const base = { name: 'Revisar', isFavorite: false, color: 'blue' }
    const label = createLabel(base)
    const filterBase = { ...base, query: 'hoje' }
    const filter = createFilter(filterBase)
    const remoteLabel = updateLabel({ id: label.id, isFavorite: true })
    const remoteFilter = updateFilter({ id: filter.id, query: 'p1' })
    const history = getHistoryStatus()
    expect(() => updateLabel({ id: label.id, name: 'Local', expected: base })).toThrow('mudou')
    expect(() => updateFilter({ id: filter.id, name: 'Local', expected: filterBase })).toThrow('mudou')
    expect(getLabel(label.id)).toEqual(remoteLabel)
    expect(listFilters()).toEqual([remoteFilter])
    expect(getHistoryStatus()).toEqual(history)
  })

  it('mudar descrição e ordem não interfere na edição do filtro (E125)', () => {
    const expected = { name: 'Antes', query: 'hoje', isFavorite: false, color: 'green' }
    const { id } = createFilter(expected)
    updateFilter({ id, description: 'De fora' })
    reorderFilters({ items: [{ id, filterOrder: 42 }] })
    expect(updateFilter({ id, name: 'Depois', expected })).toMatchObject({
      name: 'Depois', description: 'De fora', filterOrder: 42
    })
    undo()
    expect(listFilters()[0]).toMatchObject({ name: 'Antes', description: 'De fora', filterOrder: 42 })
  })

  it('corrige textos antigos e cores desconhecidas preservando a comparação integral (E125)', () => {
    const base = { name: 'B'.repeat(201), color: 'custom', isFavorite: false }
    const old = { ...base, query: 'A'.repeat(1025) }
    const filter = createFilter(old)
    const label = createLabel(base)
    const patch = { id: filter.id, name: 'Reparado', color: 'red', query: 'p1' }
    const mismatch = { ...old, query: old.query.slice(0, 1024) }
    expect(() => updateFilter(filterUpdateSchema.parse({ ...patch, expected: mismatch }))).toThrow('mudou')
    expect(updateFilter(filterUpdateSchema.parse({ ...patch, expected: old }))).toMatchObject(patch)
    const rename = { id: label.id, name: 'Atual', color: 'blue' }
    expect(updateLabel(labelUpdateSchema.parse({ ...rename, expected: base }))).toMatchObject(rename)
    expect(labelUpdateSchema.safeParse({ ...rename, name: base.name }).success).toBe(false)
    expect(filterUpdateSchema.safeParse({ ...patch, query: old.query }).success).toBe(false)
  })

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

describe('inserção e duplicação de filtros (E131)', () => {
  const anchor = (entry: ReturnType<typeof createFilter>, position: 'above' | 'below') =>
    ({ id: entry.id, position, expectedOrder: entry.filterOrder })
  const names = () => listFilters().map(item => item.name)
  const rows = () => listFilters().map(({ updatedAt: _, ...item }) => item)

  it('insere em ambas as pontas e entre dois filtros e restaura as mesmas posições', () => {
    const a = createFilter({ name: 'A', query: 'hoje' })
    const b = createFilter({ name: 'B', query: 'p1' })
    const before = rows()
    createFilter({ name: 'Primeiro', query: 'p1', placement: anchor(a, 'above') })
    createFilter({ name: 'Último', query: 'p2', placement: anchor(b, 'below') })
    createFilter({ name: 'Entre', query: 'p3', isFavorite: true, placement: anchor(b, 'above') })
    const after = rows()
    expect(names()).toEqual(['Primeiro', 'A', 'Entre', 'B', 'Último'])
    expect(after[2].isFavorite).toBe(true)
    for (let i = 0; i < 3; i++) expect(undo()).toMatchObject({ action: 'filter.create', performed: true })
    expect(rows()).toEqual(before)
    for (let i = 0; i < 3; i++) expect(redo().performed).toBe(true)
    expect(rows()).toEqual(after)
  })

  it.each([1, 1 + Number.EPSILON])('a criação e a cópia recompõem empates antes de %d em um passo', (value) => {
    const a = createFilter({ name: 'Z', query: 'hoje', isFavorite: true })
    const b = createFilter({ name: 'A', query: 'p1' })
    reorderFilters({ items: [{ id: a.id, filterOrder: 1 }, { id: b.id, filterOrder: value }] })
    const setCreated = getSqlite().prepare('UPDATE filters SET created_at = ? WHERE id = ?')
    setCreated.run('2020-03-01T00:00:00Z', a.id)
    setCreated.run('2020-03-02T00:00:00Z', b.id)
    const initial = rows()
    expect(names()).toEqual(['Z', 'A'])
    createFilter({ name: 'No meio', query: 'p3', placement: anchor(a, 'below') })
    expect(names()).toEqual(['Z', 'No meio', 'A'])
    expect(undo()).toMatchObject({ action: 'filter.create', performed: true })
    expect(rows()).toEqual(initial)
    const copy = duplicateFilter(a.id, createTranslator('pt-BR'))
    expect(names()).toEqual(['Z', 'Cópia de Z', 'A'])
    expect(copy).toMatchObject({ name: 'Cópia de Z', isFavorite: false, query: a.query })
    expect(copy.id).not.toBe(a.id)
    const after = rows()
    expect(undo()).toMatchObject({ action: 'filter.duplicate', actionArgs: { count: 1 }, performed: true })
    expect(rows()).toEqual(initial)
    expect(redo().performed).toBe(true)
    expect(rows()).toEqual(after)
  })

  it.each([['pt-BR', 'Cópia de '], ['en', 'Copy of ']] as const)(
    'preserva a descrição e a consulta integral, sem partir o nome em %s', (language, prefix) => {
      const short = 'a'.repeat(199 - prefix.length)
      const name = short + '🗂️' + ' fim'
      const query = 'buscar: ' + 'b'.repeat(1016)
      const source = createFilter({ name, color: 'blue', query, isFavorite: true })
      const description = 'Ler antes da reunião'
      updateFilter({ id: source.id, description })
      const copy = duplicateFilter(source.id, createTranslator(language))
      expect(copy).toMatchObject({ name: prefix + short, query, color: 'blue', description, isFavorite: false })
      expect(copy.id).not.toBe(source.id)
      expect(rows()[0]).toMatchObject({ name, description, isFavorite: true })
      expect(undo().performed).toBe(true)
      expect(names()).toEqual([name])
      expect(redo().performed).toBe(true)
      expect(names()).toEqual([name, prefix + short])
    }
  )

  it('não duplica uma consulta antiga que ultrapassa o limite atual', () => {
    const source = createFilter({ name: 'Antigo', query: 'a'.repeat(1025) })
    const history = getHistoryStatus()
    expect(() => duplicateFilter(source.id, createTranslator('pt-BR'))).toThrow(/consulta/i)
    expect(listFilters()).toEqual([source])
    expect(getHistoryStatus()).toEqual(history)
  })

  it('recusa uma posição perdida e não traz de volta uma origem excluída', () => {
    const a = createFilter({ name: 'Referência', query: 'hoje' })
    const send = () => createFilter({ name: 'Teste', query: 'p2', placement: anchor(a, 'above') })
    reorderFilters({ items: [{ id: a.id, filterOrder: 6 }] })
    expect(send).toThrow(/mudou/)
    deleteFilter(a.id)
    createFilter({ name: 'Restaurar', query: 'p3' })
    undo()
    const before = getHistoryStatus()
    expect(send).toThrow(/não encontrado/)
    expect(() => duplicateFilter(a.id, createTranslator('pt-BR'))).toThrow(/não encontrado/)
    expect(names()).toEqual([])
    expect(getHistoryStatus()).toEqual(before)
    expect(redo().performed).toBe(true)
    expect(names()).toEqual(['Restaurar'])
  })

  it('recusa o desempate que perderia o desfazer na poda do histórico', () => {
    const a = createFilter({ name: 'A', query: 'p1' })
    const b = createFilter({ name: 'B', query: 'p2' })
    reorderFilters({ items: [{ id: b.id, filterOrder: a.filterOrder }] })
    getSqlite().prepare('UPDATE filters SET description = ?').run('x'.repeat(4500))
    const first = listFilters()[0]
    createFilter({ name: 'Restaurar', query: 'p4' })
    undo()
    const before = listFilters()
    const history = getHistoryStatus()
    expect(() => createFilter({ name: 'Meio', query: 'hoje', placement: anchor(first, 'below') }))
      .toThrow('limite do histórico')
    expect(() => duplicateFilter(first.id, createTranslator('pt-BR'))).toThrow('limite do histórico')
    expect(listFilters()).toEqual(before)
    expect(getHistoryStatus()).toEqual(history)
    expect(redo().performed).toBe(true)
    expect(names()).toContain('Restaurar')
  })

  it('uma falha após reordenar restaura as linhas e o refazer', () => {
    const a = createFilter({ name: 'A', query: 'p1' })
    const b = createFilter({ name: 'B', query: 'p2' })
    reorderFilters({ items: [{ id: b.id, filterOrder: a.filterOrder }] })
    const first = listFilters()[0]
    createFilter({ name: 'Restaurar', query: 'p4' })
    undo()
    const before = listFilters()
    const history = getHistoryStatus()
    getSqlite().exec(`CREATE TRIGGER fail_insert BEFORE INSERT ON filters
      WHEN (SELECT COUNT(DISTINCT filter_order) FROM filters WHERE deleted_at IS NULL) > 1
      BEGIN SELECT RAISE(ABORT, 'falha após reordenar'); END`)
    expect(() => duplicateFilter(first.id, createTranslator('pt-BR'))).toThrow('falha após reordenar')
    expect(listFilters()).toEqual(before)
    expect(getHistoryStatus()).toEqual(history)
    expect(redo().performed).toBe(true)
    expect(names()).toContain('Restaurar')
  })
})
