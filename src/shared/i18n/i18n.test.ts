import { describe, expect, it } from 'vitest'
import { createTranslator, resolveLanguage } from './index'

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
    expect(en('history.actions.template.apply')).toBe('Criar projeto a partir de template')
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
