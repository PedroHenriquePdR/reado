import { describe, expect, it } from 'vitest'
import { makeTask } from '@shared/testing/factories'
import { applySchedule, taskEdit } from './taskEdit'

const original = makeTask({
  id: 't', content: '* Uma tarefa hoje p1 #Oficina @nome', description: 'Nota',
  labelIds: ['b', 'a'], priority: 2, parentId: 'p', projectId: 'x', sectionId: 's',
  dueDate: '2040-04-19', dueDatetime: new Date(2040, 3, 19, 9, 20).toISOString(),
  dueString: 'diária', recurrence: 'FREQ=DAILY', isRecurring: true, recurrenceMode: 'completion'
})

describe('diferenças de uma edição (E120)', () => {
  it('não grava se só mudou a ordem das etiquetas ou havia espaços nas bordas', () => {
    expect(taskEdit(original, { ...original, labelIds: ['a', 'b'], content: original.content + ' ' })).toBeNull()
  })

  it('preserva o título literal e envia somente o campo diferente', () => {
    const content = '* Ligar amanhã às 10h p3 @outro'
    expect(taskEdit(original, { ...original, content })).toEqual({
      id: 't', content, expected: { content: original.content }
    })
  })

  it('remarcar só o dia mantém a hora e não envia de novo a regra', () => {
    const next = applySchedule(original, { dueDate: '2040-04-20' })
    expect(next.dueDatetime).toBe(new Date(2040, 3, 20, 9, 20).toISOString())
    expect(next.recurrence).toBe(original.recurrence)
    const edit = taskEdit(original, next)
    expect(edit).toMatchObject({
      dueDate: '2040-04-20', dueString: null,
      expected: { dueDate: original.dueDate, dueDatetime: original.dueDatetime, dueString: 'diária', recurrence: original.recurrence }
    })
    expect(edit).not.toHaveProperty('recurrence')
    expect(edit).not.toHaveProperty('dueDatetime')
  })

  it('mantém a expressão repetida ao aplicá-la a outra data ou hora', () => {
    const dueString = 'amanhã'
    const first = { ...original, dueString }
    for (const patch of [{ dueDate: '2040-04-20' }, { dueDatetime: null }]) {
      const edited = applySchedule(first, { ...patch, dueString })
      expect(taskEdit(first, edited)).toMatchObject({ ...patch, dueString })
    }
  })

  it('sem data apaga a hora e a série', () => {
    const next = applySchedule(original, { dueDate: null })
    expect(next).toMatchObject({ dueDate: null, dueDatetime: null, dueString: null, isRecurring: false, recurrence: null })
    expect(taskEdit(original, next)).toMatchObject({ dueDate: null, recurrence: null, recurrenceMode: 'due' })
  })

  it('mover verifica o local anterior e explicita uma seção vazia', () => {
    expect(taskEdit(original, { ...original, projectId: null, sectionId: null })).toEqual({
      id: 't', projectId: null, sectionId: null, expected: { projectId: 'x', sectionId: 's', parentId: 'p' }
    })
  })

  it('um lembrete relativo depende da hora original mesmo sem alterar a data', () => {
    const changes = { add: [{ relativeMinutes: 15 }], remove: [] }
    expect(taskEdit(original, original, [], changes)).toMatchObject({
      reminderEdits: changes, expected: { dueDate: original.dueDate, dueDatetime: original.dueDatetime }
    })
  })

  it('remover duração limpa também a unidade', () => {
    const old = { ...original, durationAmount: 30, durationUnit: 'minute' as const }
    expect(taskEdit(old, applySchedule(old, { durationAmount: null }))).toEqual({
      id: 't', durationAmount: null, durationUnit: null, expected: { durationAmount: 30, durationUnit: 'minute' }
    })
  })
})
