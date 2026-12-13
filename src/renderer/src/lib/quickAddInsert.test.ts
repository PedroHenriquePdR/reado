import { describe, expect, it } from 'vitest'
import { parseQuickAdd } from '@shared/parser'
import { appendToken, applyQuickDue } from './quickAddInsert'
import { mergePastedLine } from './taskText'

describe('quick add "+" (E85)', () => {
  it('a data escolhida independe do formato e do reconhecimento de texto', () => {
    const now = new Date(2026, 11, 8, 10)
    const current = parseQuickAdd('Ligar', { now })
    const withTime = applyQuickDue(current, { dueDatetime: new Date(2026, 11, 15, 14, 30).toISOString() })
    expect(withTime.dueDate).toBe('2026-12-15')
    expect(new Date(withTime.dueDatetime ?? '').getHours()).toBe(14)
    const selectedDue = applyQuickDue(withTime, { dueDatetime: null })
    expect(parseQuickAdd('Ligar', { selectedDue, dateFormat: 'mdy' })).toMatchObject({
      content: 'Ligar', dueDate: '2026-12-15', dueDatetime: null
    })
  })

  it('acrescenta o gatilho depois de um espaço e diz onde fica o cursor', () => {
    expect(appendToken('Ligar', '#')).toEqual({ value: 'Ligar #', caret: 7 })
    expect(appendToken('', '@')).toEqual({ value: '@', caret: 1 })
    expect(appendToken('Ligar ', '{}', 1)).toEqual({ value: 'Ligar {}', caret: 7 })
  })
})

describe('escolha estruturada de data (E109)', () => {
  const now = new Date(2026, 11, 7, 9)
  const selectedDue = {
    dueDate: '2026-12-15', dueDatetime: new Date(2026, 11, 15, 14, 30).toISOString(),
    dueString: 'every! 2 weeks 14:30', recurrence: 'FREQ=WEEKLY;INTERVAL=2', recurrenceMode: 'completion' as const
  }

  it('usa a série antes de resolver os lembretes, mesmo com o reconhecimento desligado', () => {
    const parsed = parseQuickAdd('Ligar !30ma !12:00', { now, selectedDue, parseDates: false })
    expect(parsed).toMatchObject({
      ...selectedDue, content: 'Ligar', issues: [],
      reminders: [{ relativeMinutes: 30 }, { remindAt: new Date(2026, 11, 15, 12).toISOString() }]
    })
  })

  it('a escolha substitui a data detectada e preserva o título limpo', () => {
    expect(parseQuickAdd('Ligar amanhã', { now, selectedDue })).toMatchObject({ ...selectedDue, content: 'Ligar' })
  })

  it('leva a hora, a série e o modo para outro dia e limpa explicitamente os três', () => {
    const moved = applyQuickDue(selectedDue, { dueDate: '2026-12-16' })
    expect(moved).toEqual({ ...selectedDue, dueString: null, dueDate: '2026-12-16', dueDatetime: new Date(2026, 11, 16, 14, 30).toISOString() })
    const removed = applyQuickDue(moved, { dueDate: null })
    expect(removed).toEqual({ dueDate: null, dueDatetime: null, dueString: null, recurrence: null, recurrenceMode: 'due' })
    expect(parseQuickAdd('Ligar amanhã', { now, selectedDue: removed })).toMatchObject({ dateCleared: true, dueDate: null })
  })

  it('na colagem, uma data da linha prevalece sobre a da barra', () => {
    const base = parseQuickAdd('', { now, selectedDue })
    expect(mergePastedLine(parseQuickAdd('Outra amanhã', { now }), base)).toMatchObject({ dueDate: '2026-12-08', recurrence: null })
    expect(mergePastedLine(parseQuickAdd('Outra', { now }), base)).toMatchObject(selectedDue)
    const clear = parseQuickAdd('', { now, selectedDue: applyQuickDue(selectedDue, { dueDate: null }) })
    expect(mergePastedLine(parseQuickAdd('Outra', { now }), clear).dateCleared).toBe(true)
  })
})

it('resolve hora avulsa e lembrete com o dia padrão da visão (E109)', () => {
  const context = { now: new Date(2026, 11, 7, 9), defaultDueDate: '2026-12-15' }
  expect(parseQuickAdd('Ligar !15:00', context)).toMatchObject({
    dueDate: '2026-12-15', reminders: [{ remindAt: new Date(2026, 11, 15, 15).toISOString() }]
  })
  expect(parseQuickAdd('Ligar 12h', context).dueDatetime).toBe(new Date(2026, 11, 15, 12).toISOString())
  expect(parseQuickAdd('Ligar amanhã', context).dueDate).toBe('2026-12-08')
})
