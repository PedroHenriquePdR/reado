import { describe, expect, it } from 'vitest'
import { parseQuickAdd } from '@shared/parser'
import { appendToken, dueChangeText } from './quickAddInsert'

describe('quick add "+" (E85)', () => {
  it('a data escolhida vira texto que o analisador lê, com e sem hora', () => {
    const now = new Date(2026, 11, 8, 10, 0)
    const withTime = dueChangeText({ dueDate: null, dueDatetime: new Date(2026, 11, 15, 14, 30).toISOString() }, 'dmy')
    expect(withTime).toBe('15/12/2026 14:30')
    const parsed = parseQuickAdd(`Ligar ${withTime}`, { now })
    expect(parsed.content).toBe('Ligar')
    expect(new Date(parsed.dueDatetime ?? '').getHours()).toBe(14)
    const dayOnly = dueChangeText({ dueDate: '2026-12-15', dueDatetime: null }, 'dmy')
    expect(parseQuickAdd(`Ligar ${dayOnly}`, { now }).dueDate).toBe('2026-12-15')
    expect(dueChangeText({ dueDate: '2026-12-15', dueDatetime: null }, 'mdy')).toBe('12/15/2026')
  })

  it('acrescenta o gatilho depois de um espaço e diz onde fica o cursor', () => {
    expect(appendToken('Ligar', '#')).toEqual({ value: 'Ligar #', caret: 7 })
    expect(appendToken('', '@')).toEqual({ value: '@', caret: 1 })
    expect(appendToken('Ligar ', '{}', 1)).toEqual({ value: 'Ligar {}', caret: 7 })
  })
})
