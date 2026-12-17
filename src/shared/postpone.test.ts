import { describe, expect, it } from 'vitest'
import { localDate, localIso } from './testing/clock'
import { makeTask } from './testing/factories'
import { isUncompletable, postponeDue, taskDisplayContent } from './postpone'

/** Plan E40a and E40c. "Now" is Friday 2026-12-04, 10:00 local. */
const NOW = localDate(2026, 12, 4, 10, 0)

describe('Adiar (E40a)', () => {
  it.each([
    ['atrasada vai para amanhã', { dueDate: '2026-11-30' }, '2026-12-05'],
    ['de hoje vai para amanhã', { dueDate: '2026-12-04' }, '2026-12-05'],
    ['futura anda um dia', { dueDate: '2026-12-10' }, '2026-12-11'],
    ['sem data vai para amanhã', { dueDate: null }, '2026-12-05'],
    ['recorrente atrasada vai para a próxima ocorrência futura', { dueDate: '2026-11-30', recurrence: 'FREQ=WEEKLY;BYDAY=MO', isRecurring: true }, '2026-12-07'],
    ['recorrente de hoje vai para a seguinte', { dueDate: '2026-12-04', recurrence: 'FREQ=DAILY', isRecurring: true }, '2026-12-05']
  ])('%s', (_label, patch, expected) => {
    expect(postponeDue(makeTask({ id: 't', content: 'T', ...patch }), NOW).dueDate).toBe(expected)
  })

  it('com hora, conta o dia local da tarefa', () => {
    const task = makeTask({ id: 't', content: 'T', dueDate: '2026-12-03', dueDatetime: localIso(2026, 12, 3, 23, 30) })
    expect(postponeDue(task, NOW).dueDate).toBe('2026-12-05')
  })
})

describe('tarefa não concluível (E40c)', () => {
  it('"* " no começo do título', () => {
    expect(isUncompletable('* Ideias para o ano')).toBe(true)
    expect(isUncompletable('*Ideias')).toBe(false)
    expect(isUncompletable('Ideias * soltas')).toBe(false)
    expect(taskDisplayContent('* Ideias para o ano')).toBe('Ideias para o ano')
    expect(taskDisplayContent('Comprar pão')).toBe('Comprar pão')
  })
})

describe('E151: limite do adiamento', () => {
  it('não devolve o ano 10000 ao adiar a última data editável', () => {
    const last = makeTask({ id: 'a', content: 'Fim', dueDate: '9999-12-31' })
    expect(() => postponeDue(last, NOW)).toThrow(/limite/)
    expect(postponeDue({ ...last, dueDate: '9999-12-30' }, NOW)).toEqual({ dueDate: '9999-12-31' })
  })

  it('recusa amanhã fora do intervalo mesmo para uma tarefa sem data', () => {
    const today = localDate(9999, 12, 31, 9, 0)
    expect(() => postponeDue(makeTask({ id: 'a', content: 'Sem data' }), today)).toThrow(/limite/)
  })
})
