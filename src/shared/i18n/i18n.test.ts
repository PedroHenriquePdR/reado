import { describe, expect, it } from 'vitest'
import { en } from './en'
import { createTranslator, createTranslatorFrom, resolveLanguage } from './index'
import { ptBR } from './pt-BR'

describe('i18n', () => {
  const pt = createTranslator('pt-BR')
  const en = createTranslator('en')

  it('traduz chaves e interpola parâmetros', () => {
    expect(pt('common.undo')).toBe('Desfazer')
    expect(en('common.undo')).toBe('Undo')
    expect(pt('history.undone', { action: 'Criar tarefa' })).toBe('Desfeito: Criar tarefa')
  })

  it('escolhe o plural só para quantidades diferentes de 1', () => {
    expect(pt('history.actions.task.complete', { count: 1 })).toBe('Concluir tarefa')
    expect(pt('history.actions.task.complete', { count: 3 })).toBe('Concluir tarefas')
    expect(pt('history.actions.task.complete', { count: 0 })).toBe('Concluir tarefas')
    expect(en('history.actions.task.complete', { count: 2 })).toBe('Complete tasks')
  })

  it('cai para pt-BR quando a chave falta no inglês', () => {
    // The English catalog is complete (E27c2): a partial one shows the fallback.
    const partial = createTranslatorFrom('en', { 'pt-BR': ptBR, en: { common: { cancel: 'Cancel' } } })
    expect(partial('common.cancel')).toBe('Cancel')
    expect(partial('history.actions.template.apply', { count: 1 })).toBe('Criar projeto a partir de template')
  })

  it('chaves dinâmicas usam o texto de reserva quando não existem', () => {
    expect(pt.dynamic('errors.task.notFound')).toBe('Tarefa não encontrada')
    expect(pt.dynamic('errors.nao.existe', undefined, 'Mensagem do servidor')).toBe(
      'Mensagem do servidor'
    )
  })

  it('"system" segue o idioma do sistema', () => {
    expect(resolveLanguage('system', 'pt-BR')).toBe('pt-BR')
    expect(resolveLanguage('system', 'pt-PT')).toBe('pt-BR')
    expect(resolveLanguage('system', 'en-US')).toBe('en')
    expect(resolveLanguage('system', 'de-DE')).toBe('en')
    expect(resolveLanguage('en', 'pt-BR')).toBe('en')
  })
})

/** Plan E27c2: English is complete; pt-BR stays only the fallback. */
describe('catálogo em inglês (E27c2)', () => {
  const leaves = (node: unknown, prefix = ''): string[] =>
    typeof node === 'string' ||
    (node !== null && typeof node === 'object' && 'one' in (node as object) && 'other' in (node as object))
      ? [prefix.slice(0, -1)]
      : Object.entries(node as Record<string, unknown>).flatMap(([key, value]) => leaves(value, `${prefix}${key}.`))

  it('tem todas as chaves do pt-BR, com os mesmos parâmetros', () => {
    const english = new Map<string, string>()
    const collect = (node: unknown, prefix = ''): void => {
      if (typeof node === 'string') english.set(prefix.slice(0, -1), node)
      else if (node && typeof node === 'object') for (const [key, value] of Object.entries(node)) collect(value, `${prefix}${key}.`)
    }
    collect(en)
    // A set, computed once: a list scanned per key took 1.5 s on the Windows runner.
    const englishKeys = new Set(leaves(en))
    const missing = leaves(ptBR).filter((key) => !englishKeys.has(key))
    expect(missing).toEqual([])
    const params = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort()
    const portuguese = new Map<string, string>()
    const collectPt = (node: unknown, prefix = ''): void => {
      if (typeof node === 'string') portuguese.set(prefix.slice(0, -1), node)
      else if (node && typeof node === 'object') for (const [key, value] of Object.entries(node)) collectPt(value, `${prefix}${key}.`)
    }
    collectPt(ptBR)
    const different = [...portuguese].filter(([key, text]) => english.has(key) && params(text).join() !== params(english.get(key)!).join())
    expect(different.map(([key]) => key)).toEqual([])
  })
})
