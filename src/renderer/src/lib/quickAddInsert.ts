import type { DueChange } from '../components/DueDatePicker'

const pad = (value: number): string => String(value).padStart(2, '0')

/**
 * The date chosen from the quick add's "+" → Data, as text the parser reads
 * (plan E85): the text stays the one source of the task, as typing a date.
 */
export function dueChangeText(change: DueChange, dateFormat: 'dmy' | 'mdy'): string | null {
  const day = (year: number, month: number, date: number): string =>
    dateFormat === 'mdy' ? `${pad(month)}/${pad(date)}/${year}` : `${pad(date)}/${pad(month)}/${year}`
  if (change.dueDatetime) {
    const at = new Date(change.dueDatetime)
    return `${day(at.getFullYear(), at.getMonth() + 1, at.getDate())} ${pad(at.getHours())}:${pad(at.getMinutes())}`
  }
  if (change.dueDate) {
    const [year, month, date] = change.dueDate.split('-').map(Number)
    return day(year, month, date)
  }
  return null
}

/** `value` with `token` appended after a space, and where the caret goes (plan E85). */
export function appendToken(value: string, token: string, caretFromEnd = 0): { value: string; caret: number } {
  const next = `${value}${value && !value.endsWith(' ') ? ' ' : ''}${token}`
  return { value: next, caret: next.length - caretFromEnd }
}
