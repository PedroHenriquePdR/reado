import { formatDateKey } from '@shared/date'
import { formatDue } from './format'

/**
 * The deadline on screen (plan E42b, E42f): written like a due date ("Hoje",
 * "Amanhã", the weekday, the date) and red once the day has passed, as in
 * the original.
 */
export function deadlineText(deadline: string | null, now: Date, timeFormat: '12' | '24'): string {
  if (!deadline) return ''
  return formatDue({ dueDate: deadline, dueDatetime: null, isCompleted: false }, now, timeFormat) ?? deadline
}

export function deadlineTone(deadline: string, now: Date): 'overdue' | 'today' | 'future' {
  const today = formatDateKey(now)
  return deadline < today ? 'overdue' : deadline === today ? 'today' : 'future'
}
