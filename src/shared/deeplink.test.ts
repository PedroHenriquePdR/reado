import { describe, expect, it } from 'vitest'
import { parseDeepLink } from './deeplink'

/** Plan E28b: every reado:// destination, as the original's todoist:// ones. */
describe('deep links reado:// (E28b)', () => {
  it('visões fixas', () => {
    for (const view of ['inbox', 'today', 'upcoming', 'productivity', 'completed', 'archive', 'activity'] as const) {
      expect(parseDeepLink(`reado://${view}`)).toEqual({ kind: 'navigate', target: { type: view } })
    }
  })

  it('itens por id: tarefa, projeto, seção, etiqueta e filtro', () => {
    expect(parseDeepLink('reado://filters-labels')).toEqual({ kind: 'navigate', target: { type: 'filtersLabels' } })
    expect(parseDeepLink('reado://filters-labels/x')).toBeNull()
    expect(parseDeepLink('reado://task/abc-1')).toEqual({ kind: 'navigate', target: { type: 'task', id: 'abc-1' } })
    expect(parseDeepLink('reado://project/p1')).toEqual({ kind: 'navigate', target: { type: 'project', id: 'p1' } })
    expect(parseDeepLink('reado://section/s1')).toEqual({ kind: 'navigate', target: { type: 'section', id: 's1' } })
    expect(parseDeepLink('reado://label/l1')).toEqual({ kind: 'navigate', target: { type: 'label', id: 'l1' } })
    expect(parseDeepLink('reado://filter/f1')).toEqual({ kind: 'navigate', target: { type: 'filter', id: 'f1' } })
    expect(parseDeepLink('reado://activity/p1')).toEqual({ kind: 'navigate', target: { type: 'activity', projectId: 'p1' } })
  })

  it('busca e preferências', () => {
    expect(parseDeepLink('reado://search?query=conta%20de%20luz')).toEqual({ kind: 'search', query: 'conta de luz' })
    expect(parseDeepLink('reado://preferences')).toEqual({ kind: 'preferences' })
  })

  it('quick add, como o openquickadd do original: texto, descrição, data e prioridade', () => {
    expect(parseDeepLink('reado://quick-add')).toEqual({ kind: 'quickAdd', prefill: null })
    expect(parseDeepLink('reado://add')).toEqual({ kind: 'quickAdd', prefill: null })
    expect(
      parseDeepLink('reado://quick-add?content=Pagar%20boleto&description=Banco&date=amanh%C3%A3&priority=1')
    ).toEqual({ kind: 'quickAdd', prefill: { content: 'Pagar boleto amanhã', description: 'Banco', priority: 1 } })
    expect(parseDeepLink('reado://quick-add?priority=9&content=X')).toEqual({ kind: 'quickAdd', prefill: { content: 'X' } })
  })

  it('o resto é inválido: outro esquema, destino desconhecido, id faltando ou estranho', () => {
    expect(parseDeepLink('https://today')).toBeNull()
    expect(parseDeepLink('reado://nada')).toBeNull()
    expect(parseDeepLink('reado://project')).toBeNull()
    expect(parseDeepLink('reado://project/a%3Cb%3E')).toBeNull()
    expect(parseDeepLink('reado://task/a/b')).toBeNull()
    expect(parseDeepLink('reado://search')).toBeNull()
    expect(parseDeepLink(`reado://quick-add?content=${'a'.repeat(30_000)}`)).toEqual({
      kind: 'quickAdd',
      prefill: { content: 'a'.repeat(2_000) }
    })
  })
})
