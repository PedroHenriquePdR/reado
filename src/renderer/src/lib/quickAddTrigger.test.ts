import { describe, expect, it } from 'vitest'
import { parseQuickAdd } from '@shared/parser'
import { makeLabel, makeProject, makeSection } from '@shared/testing/factories'
import { activeTrigger, applyTriggerChoice, triggerOptions } from './quickAddTrigger'

const projects = [
  makeProject({ id: 'work', name: 'Trabalho' }),
  makeProject({ id: 'home', name: 'Casa' }),
  makeProject({ id: 'travel', name: 'Viagem de férias' })
]
const sections = [
  makeSection({ id: 's-meet', projectId: 'work', name: 'Reuniões' }),
  makeSection({ id: 's-rep', projectId: 'work', name: 'Relatórios' }),
  makeSection({ id: 's-home', projectId: 'home', name: 'Reformas' })
]
const labels = [makeLabel({ id: 'l1', name: 'urgente' }), makeLabel({ id: 'l2', name: 'rua' })]
const context = { projects, sections, labels }

describe('gatilhos do Adicionar tarefa (E20a)', () => {
  it('não abre sugestões dentro do Markdown do título (E120)', () => {
    for (const token of ['**Exemplo #Tra**', '`dado @rua`', '[Chamada %ur](https://example.org)']) {
      expect(activeTrigger(token, token.length)).toBeNull()
    }
    const outside = '**Exemplo** #Tra'
    expect(activeTrigger(outside, outside.length)).toMatchObject({ sigil: '#', query: 'Tra' })
  })

  it('acha o gatilho sob o cursor, só no início de uma palavra', () => {
    expect(activeTrigger('Pagar #Tra', 10)).toEqual({ sigil: '#', query: 'Tra', start: 6, end: 10 })
    expect(activeTrigger('Pagar @', 7)).toEqual({ sigil: '@', query: '', start: 6, end: 7 })
    expect(activeTrigger('Pagar %ur', 9)).toEqual({ sigil: '%', query: 'ur', start: 6, end: 9 })
    expect(activeTrigger('Pagar /Reu amanhã', 10)).toEqual({ sigil: '/', query: 'Reu', start: 6, end: 10 })
    // Not at the start of a word, or the cursor elsewhere.
    expect(activeTrigger('Desconto 50%', 12)).toBeNull()
    expect(activeTrigger('a/b', 3)).toBeNull()
    expect(activeTrigger('Pagar #Trabalho amanhã', 22)).toBeNull()
    expect(activeTrigger('Pagar #42', 9)).toEqual({ sigil: '#', query: '42', start: 6, end: 9 })
  })

  it('projetos: busca sem acentos e "Criar" quando não há um igual', () => {
    expect(triggerOptions({ sigil: '#', query: 'tra', start: 0, end: 4 }, '', context)).toEqual([
      expect.objectContaining({ kind: 'existing', name: 'Trabalho', id: 'work' }),
      { kind: 'create', name: 'tra' }
    ])
    expect(triggerOptions({ sigil: '#', query: 'ferias', start: 0, end: 7 }, '', context)).toEqual([
      expect.objectContaining({ kind: 'existing', name: 'Viagem de férias', id: 'travel' }),
      { kind: 'create', name: 'ferias' }
    ])
    expect(triggerOptions({ sigil: '#', query: 'casa', start: 0, end: 5 }, '', context)).toEqual([
      expect.objectContaining({ kind: 'existing', name: 'Casa', id: 'home' })
    ])
    // Empty query: everything, nothing to create.
    expect(triggerOptions({ sigil: '#', query: '', start: 0, end: 1 }, '', context)).toHaveLength(3)
  })

  it('seções: do projeto digitado antes, ou do padrão da visão', () => {
    expect(
      triggerOptions({ sigil: '/', query: 'Re', start: 20, end: 23 }, 'Pagar #Trabalho ', context).map((option) => option.name)
    ).toEqual(['Reuniões', 'Relatórios', 'Re'])
    expect(
      triggerOptions({ sigil: '/', query: 'Re', start: 7, end: 10 }, 'Pagar ', context, 'home').map((option) => option.name)
    ).toEqual(['Reformas', 'Re'])
    // No project at all: no section to choose (the Inbox has none).
    expect(triggerOptions({ sigil: '/', query: 'Re', start: 7, end: 10 }, 'Pagar ', context)).toEqual([])
  })

  it('etiquetas por @ e %', () => {
    expect(triggerOptions({ sigil: '%', query: 'ur', start: 0, end: 3 }, '', context)).toEqual([
      { kind: 'existing', name: 'urgente', id: 'l1' },
      { kind: 'create', name: 'ur' }
    ])
  })

  it('aplicar a escolha troca o trecho e põe aspas em nome com espaço', () => {
    expect(applyTriggerChoice('Pagar #Tra amanhã', { sigil: '#', query: 'Tra', start: 6, end: 10 }, 'Trabalho')).toEqual({
      value: 'Pagar #"Trabalho" amanhã',
      caret: 18
    })
    expect(applyTriggerChoice('Ir #fer', { sigil: '#', query: 'fer', start: 3, end: 7 }, 'Viagem de férias')).toEqual({
      value: 'Ir #"Viagem de férias" ',
      caret: 23
    })
    expect(applyTriggerChoice('Pagar %ur', { sigil: '%', query: 'ur', start: 6, end: 9 }, 'urgente')).toEqual({
      value: 'Pagar @urgente ',
      caret: 15
    })
  })
})

it('aceita № no seletor de projetos e na seção seguinte (E108)', () => {
  const trigger = activeTrigger('Ler №Tra', 8)
  expect(trigger).toEqual({ sigil: '#', query: 'Tra', start: 4, end: 8 })
  const section = { sigil: '/' as const, query: 'Re', start: 0, end: 3 }
  expect(triggerOptions(section, 'Ler №Trabalho ', context)).toEqual(triggerOptions(section, 'Ler #Trabalho ', context))
})

it('procura a seção no mesmo projeto composto que o parser escolheu (E108)', () => {
  const projects = [makeProject({ id: 'a', name: 'Casa' }), makeProject({ id: 'b', name: 'Casa Nova' })]
  const sections = [makeSection({ id: 'r', projectId: 'b', name: 'Reforma' })]
  const token = { sigil: '/' as const, query: '', start: 0, end: 1 }
  expect(triggerOptions(token, 'Ler #Casa Nova ', { projects, sections, labels: [] })).toEqual([
    expect.objectContaining({ kind: 'existing', name: 'Reforma', id: 'r' })
  ])
})

it('respeita a escolha antes de um nome que pode ser continuação de projeto (E108)', () => {
  const trigger = activeTrigger('#Ca Nova tarefa', 3)!
  const names = [{ name: 'Casa' }, { name: 'Casa Nova' }]
  expect(applyTriggerChoice('#Ca Nova tarefa', trigger, 'Casa', names)).toEqual({ value: '#"Casa" Nova tarefa', caret: 8 })
  expect(activeTrigger('Lote №42', 8)).toBeNull()
})

it('encontra os dois caminhos homônimos e usa o ID escolhido para sugerir seções (E149)', () => {
  const tree = [...projects,
    makeProject({ id: 'a', name: 'Aulas', parentId: 'work' }),
    makeProject({ id: 'b', name: 'Aulas', parentId: 'home' })
  ]
  const list = [
    makeSection({ id: 'c', projectId: 'a', name: 'Resumo' }),
    makeSection({ id: 'd', projectId: 'b', name: 'Resumo' })
  ]
  const input = { projects: tree, sections: list, labels: [], selectedProjectId: 'b', inbox: 'Entrada' }
  const options = triggerOptions(activeTrigger('#Aul', 4)!, '', input)
  expect(options.filter(o => o.id).map(o => [o.id, o.context])).toEqual([['a', 'Trabalho'], ['b', 'Casa']])
  const token = activeTrigger('/R', 2)!
  expect(triggerOptions(token, '#Aulas ', input).map(o => o.id)).toEqual(['d', undefined])
  expect(triggerOptions(token, '#Casa ', input).map(o => o.id)).toEqual([undefined])
  expect(triggerOptions(activeTrigger('#', 1)!, '', input)[0]).toMatchObject({ inbox: true })
})

it.each(['2027', 'A.B', 'Salão (2)', 'A "B"', 'A/B', 'A @B', 'A #B', 'A /B', 'A !30m B', 'por 2 horas', 'uma   pausa', '_A_', 'A_B_C'] as const)(
  'E149: a escolha de %s preserva nome, projeto, seção e etiqueta',
  name => {
    let value = 'Ler'
    for (const sigil of ['#', '/', '@'] as const) {
      const input = value.trimEnd() + ' ' + sigil
      value = applyTriggerChoice(input, activeTrigger(input, input.length)!, name).value
    }
    const result = parseQuickAdd(value, {
      projects: [{ id: 'p', name }],
      sections: [{ id: 's', name, projectId: 'p' }]
    })
    expect(result).toMatchObject({ content: 'Ler', projectId: 'p', sectionId: 's', labelNames: [name] })
    expect(parseQuickAdd('Item #42').content).toBe('Item #42')
  }
)

it('E149: distingue a sugestão escolhida antes da criação de um nome composto', () => {
  const text = '#Ca Nova tarefa'
  const result = applyTriggerChoice(text, activeTrigger(text, 3)!, 'Casa', projects)
  expect(parseQuickAdd(result.value, {
    projects: [...projects, { id: 'new', name: 'Casa Nova' }]
  })).toMatchObject({ content: 'Nova tarefa', projectId: 'home' })
})

it('E149: prefere o início do projeto à ocorrência no meio de Entrada', () => {
  const options = triggerOptions(activeTrigger('#Tra', 4)!, '', { ...context, inbox: 'Entrada' })
  expect(options[0]).toMatchObject({ id: 'work' })
  expect(options.some(item => item.inbox)).toBe(true)
})

it('E149: protege uma sugestão de criação contra o nome composto de outra janela', () => {
  const text = '#Pátio'
  const target = applyTriggerChoice(text, activeTrigger(text, text.length)!, 'Pátio', projects)
  expect(parseQuickAdd(target.value + 'Novo assunto', {
    projects: [...projects, { id: 'new', name: 'Pátio Novo' }]
  })).toMatchObject({ content: 'Novo assunto', projectName: 'Pátio', projectId: null })
})

it('E149: trocar o destino mantém Markdown, etiqueta com # e número de referência', () => {
  const text = 'Ler #42 **Nota #A** @"Vida #B" #Casa #Tra'
  const choice = applyTriggerChoice(text, activeTrigger(text, text.length)!, 'Trabalho', projects)
  expect(parseQuickAdd(choice.value, { projects })).toMatchObject({
    content: 'Ler #42 **Nota #A**', projectId: 'work', labelNames: ['Vida #B']
  })
})
