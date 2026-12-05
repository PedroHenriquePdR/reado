import { describe, expect, it } from 'vitest'
import { createTranslator } from '@shared/i18n'
import { RELATIVE_REMINDER_MINUTES } from '@shared/reminders'
import { formatRelativeReminder } from './reminders'

describe('antecedência dos lembretes (E21a)', () => {
  it('as opções do original em pt e en', () => {
    const pt = createTranslator('pt-BR')
    const en = createTranslator('en')
    expect(RELATIVE_REMINDER_MINUTES.map((minutes) => formatRelativeReminder(minutes, pt))).toEqual([
      'Na hora da tarefa',
      '10 min antes',
      '30 min antes',
      '45 min antes',
      '1 hora antes',
      '2 horas antes',
      '3 horas antes',
      '1 dia antes',
      '2 dias antes',
      '3 dias antes',
      '1 semana antes'
    ])
    expect(formatRelativeReminder(120, en)).toBe('2 hours before')
    expect(formatRelativeReminder(90, en)).toBe('90 min before')
  })
})
