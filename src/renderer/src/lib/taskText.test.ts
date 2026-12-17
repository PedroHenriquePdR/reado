import { describe, expect, it } from 'vitest'
import { parseQuickAdd } from '@shared/parser'
import { localDate } from '@shared/testing/clock'
import { makeTask } from '@shared/testing/factories'
import { mergePastedLine, splitPastedLines, taskAsText } from './taskText'

const NOW = localDate(2026, 12, 4, 10, 0)

describe('Copiar como texto (E40e)', () => {
  it('título e, abaixo, a descrição; sem etiquetas, datas nem o "* "', () => {
    expect(taskAsText(makeTask({ id: 't', content: 'Pagar conta', description: 'Boleto no e-mail', dueDate: '2026-12-05' }))).toBe(
      'Pagar conta\n\nBoleto no e-mail'
    )
    expect(taskAsText(makeTask({ id: 't', content: '* Ideias' }))).toBe('Ideias')
  })
})

describe('Colar várias linhas (E40f)', () => {
  it('separa as linhas, sem vazias e sem marcadores de lista', () => {
    expect(splitPastedLines('Pão\n\n- Leite\r\n• Café\n  Ovos  \n')).toEqual(['Pão', 'Leite', 'Café', 'Ovos'])
    expect(splitPastedLines('Uma linha só')).toEqual(['Uma linha só'])
  })

  it('o que já estava no campo vale para todas; o da linha prevalece', () => {
    const base = parseQuickAdd('amanhã p2 @mercado', { now: NOW })
    const plain = mergePastedLine(parseQuickAdd('Leite', { now: NOW }), base)
    expect(plain).toMatchObject({ content: 'Leite', dueDate: '2026-12-05', priority: 2, labelNames: ['mercado'] })
    const own = mergePastedLine(parseQuickAdd('Café hoje p1 @padaria', { now: NOW }), base)
    expect(own).toMatchObject({ content: 'Café', dueDate: '2026-12-04', priority: 1, labelNames: ['padaria', 'mercado'] })
  })
})

describe('E147: os lembretes de uma linha colada', () => {
  const base = parseQuickAdd('amanhã 10h !30ma', { now: NOW })
  const line = (text: string) => mergePastedLine(
    parseQuickAdd(text, { now: NOW, baseDate: base.dueDate, reminderBase: base }), base
  )
  it('herda a antecedência, mas aceita a especificada na linha', () => {
    expect(line('Primeira').reminders).toEqual([{ relativeMinutes: 30 }])
    expect(line('Outra !1ha')).toMatchObject({ content: 'Outra', reminders: [{ relativeMinutes: 60 }], issues: [] })
  })
  it('usa o dia da tarefa para a hora marcada sem inventar um horário para o dia inteiro', () => {
    expect(line('Primeira !09:15').reminders).toEqual([{ remindAt: localDate(2026, 12, 5, 9, 15).toISOString() }])
    expect(line('Outra hoje !20ma').issues).toContain('reminderNeedsTime')
  })
  it('antecedência fora do limite do IPC fica no título', () => {
    expect(parseQuickAdd('Outra 10h !8da', { now: NOW })).toMatchObject({ content: 'Outra !8da', reminders: [] })
  })
})

it('não leva a seção do rascunho para um projeto indicado na linha colada (E149)', () => {
  const context = {
    now: NOW,
    projects: [{ id: 'a', name: 'Aula' }, { id: 'b', name: 'Casa' }],
    sections: [{ id: 'c', projectId: 'a', name: 'Planos' }]
  }
  const base = { ...parseQuickAdd('Ler #Aula /Planos', context), labelIds: ['x'], destinationSelected: true }
  const inherit = mergePastedLine(parseQuickAdd('Ler', context), base)
  expect(inherit).toMatchObject({ projectId: 'a', sectionId: 'c', destinationSelected: true, labelIds: ['x'] })
  const own = mergePastedLine(parseQuickAdd('Ler #Casa', context), base)
  expect(own).toMatchObject({ projectId: 'b', sectionName: null, sectionId: null, labelIds: ['x'] })
  expect(own.destinationSelected).toBeFalsy()
})
