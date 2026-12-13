import { describe, expect, it } from 'vitest'
import { localIso } from '@shared/testing/clock'
import { planReminderShift } from '@shared/reminders'

/** Plan E21a: what a new due date does to the task's reminders. "Now" is 04/12 08:00. */
const NOW = new Date(localIso(2026, 12, 4, 8, 0)).getTime()
const at = (day: number, hour: number, minute = 0): string => localIso(2026, 12, day, hour, minute)
const due = (day: number | null, hour?: number): { dueDate: string | null; dueDatetime: string | null } =>
  day === null
    ? { dueDate: null, dueDatetime: null }
    : { dueDate: `2026-12-${String(day).padStart(2, '0')}`, dueDatetime: hour === undefined ? null : at(day, hour) }

describe('lembretes quando o vencimento muda (E21a)', () => {
  it('absoluto anda junto com a data, como antes', () => {
    const rows = [{ id: 'abs', remindAt: at(5, 9, 30), firedAt: null, relativeMinutes: null }]
    expect(planReminderShift(rows, due(5, 10), due(6, 10), NOW)).toEqual([
      { id: 'abs', remindAt: at(6, 9, 30), firedAt: null, relativeMinutes: null }
    ])
  })

  it('relativo é recalculado a partir da hora nova, e volta a valer', () => {
    // Stored time out of step with "30 min before": moving by the delta would give 13:00.
    const rows = [{ id: 'rel', remindAt: at(5, 9, 0), firedAt: at(4, 7, 0), relativeMinutes: 30 }]
    expect(planReminderShift(rows, due(5, 10), due(5, 14), NOW)).toEqual([
      { id: 'rel', remindAt: at(5, 13, 30), firedAt: null, relativeMinutes: 30 }
    ])
  })

  it('relativo que cai no passado conta como disparado', () => {
    // The delta would give 06:30; "60 min before 08:00" is 07:00.
    const rows = [{ id: 'rel', remindAt: at(5, 8, 30), firedAt: null, relativeMinutes: 60 }]
    expect(planReminderShift(rows, due(5, 10), due(4, 8), NOW)).toEqual([
      { id: 'rel', remindAt: at(4, 7, 0), firedAt: new Date(NOW).toISOString(), relativeMinutes: 60 }
    ])
  })

  it('sem hora, o relativo fica suspenso (não muda); com a hora de volta, é recalculado', () => {
    const rows = [{ id: 'rel', remindAt: at(5, 9, 30), firedAt: null, relativeMinutes: 30 }]
    expect(planReminderShift(rows, due(5, 10), due(6), NOW)).toBeNull()
    expect(planReminderShift(rows, due(null), due(7, 18), NOW)).toEqual([
      { id: 'rel', remindAt: at(7, 17, 30), firedAt: null, relativeMinutes: 30 }
    ])
  })

  it('sem data antes, o absoluto não tem de onde andar e fica', () => {
    const rows = [{ id: 'abs', remindAt: at(5, 9, 30), firedAt: null, relativeMinutes: null }]
    expect(planReminderShift(rows, due(null), due(7, 18), NOW)).toBeNull()
  })

  it('nada muda: sem passo de desfazer', () => {
    const rows = [{ id: 'rel', remindAt: at(5, 9, 30), firedAt: null, relativeMinutes: 30 }]
    expect(planReminderShift(rows, due(5, 10), due(5, 10), NOW)).toBeNull()
    expect(planReminderShift([], due(5, 10), due(6, 10), NOW)).toBeNull()
  })
})
