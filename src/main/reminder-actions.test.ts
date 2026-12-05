import { describe, expect, it } from 'vitest'
import { localDate } from '@shared/testing/clock'
import {
  createActionTokens,
  parseReminderActionUrl,
  REMINDER_ACTIONS,
  snoozeUntil,
  windowsToastXml
} from './reminder-actions'

describe('ações do lembrete na notificação (E21c)', () => {
  it('adiar: 30 min, 3 h e amanhã às 9h no horário local', () => {
    const now = localDate(2026, 12, 4, 22, 40)
    expect(snoozeUntil('snooze30', now)).toEqual(localDate(2026, 12, 4, 23, 10))
    expect(snoozeUntil('snooze3h', now)).toEqual(localDate(2026, 12, 5, 1, 40))
    expect(snoozeUntil('tomorrow9', now)).toEqual(localDate(2026, 12, 5, 9, 0))
    // Last day of the month and of the year.
    expect(snoozeUntil('tomorrow9', localDate(2026, 12, 31, 8, 0))).toEqual(localDate(2027, 1, 1, 9, 0))
  })

  it('token de uso único, que vence em 24 h', () => {
    let counter = 0
    const tokens = createActionTokens(() => `token-${(counter += 1)}`)
    const now = localDate(2026, 12, 4, 10, 0)
    const first = tokens.issue({ reminderId: 'r1', taskId: 't1' }, now)
    expect(tokens.consume(first, now)).toEqual({ reminderId: 'r1', taskId: 't1' })
    expect(tokens.consume(first, now)).toBeNull()

    const late = tokens.issue({ reminderId: 'r2', taskId: 't2' }, now)
    expect(tokens.consume(late, new Date(now.getTime() + 24 * 3_600_000 + 1))).toBeNull()
    expect(tokens.consume('inventado', now)).toBeNull()
  })

  it('lê só reado://reminder-action/<token>/<ação> com uma ação conhecida', () => {
    expect(parseReminderActionUrl('reado://reminder-action/abc123/complete')).toEqual({
      token: 'abc123',
      action: 'complete'
    })
    expect(parseReminderActionUrl('reado://reminder-action/abc123/tomorrow9')).toEqual({
      token: 'abc123',
      action: 'tomorrow9'
    })
    expect(parseReminderActionUrl('reado://reminder-action/abc123/apagar-tudo')).toBeNull()
    expect(parseReminderActionUrl('reado://reminder-action/abc123')).toBeNull()
    expect(parseReminderActionUrl('reado://task/abc123')).toBeNull()
    expect(parseReminderActionUrl('https://reminder-action/abc123/complete')).toBeNull()
  })

  it('XML do Windows: título e texto escapados, um botão por ação com o link do token', () => {
    const xml = windowsToastXml({
      title: 'Pagar <conta> & "luz"',
      body: 'Lembrete · Casa',
      token: 'tok',
      taskId: 't1',
      labels: { complete: 'Concluir', snooze30: 'Adiar 30 min', snooze3h: 'Adiar 3 h', tomorrow9: 'Amanhã às 9h' }
    })
    expect(xml).toContain('<text>Pagar &lt;conta&gt; &amp; &quot;luz&quot;</text>')
    for (const action of REMINDER_ACTIONS) {
      expect(xml).toContain(`arguments="reado://reminder-action/tok/${action}" activationType="protocol"`)
    }
    // A click on the toast itself opens the task, as on the other systems.
    expect(xml).toContain('launch="reado://task/t1" activationType="protocol"')
    expect(xml.match(/<action /g)).toHaveLength(4)
  })
})
