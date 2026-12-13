import { normalizeDuePatch } from '@shared/due'
import type { QuickDue } from '@shared/parser'
import type { DueChange } from '../components/DueDatePicker'

/** The picker owns all scheduling fields together. A day or time patch retains the series. */
export function applyQuickDue(current: QuickDue, change: DueChange): QuickDue {
  const { dueDate, dueDatetime, dueString } = normalizeDuePatch(change, current)
  const recurrence = dueDate === null ? null : change.recurrence !== undefined ? change.recurrence : current.recurrence
  return {
    dueDate,
    dueDatetime,
    dueString,
    recurrence,
    recurrenceMode: recurrence ? (change.recurrenceMode ?? current.recurrenceMode) : 'due'
  }
}

/** `value` with `token` appended after a space, and where the caret goes (plan E85). */
export function appendToken(value: string, token: string, caretFromEnd = 0): { value: string; caret: number } {
  const next = `${value}${value && !value.endsWith(' ') ? ' ' : ''}${token}`
  return { value: next, caret: next.length - caretFromEnd }
}
