import { formatDateKey, parseDateKey } from './date'
import type { Task } from './types'

/** Local day (YYYY-MM-DD) a task is due, or null when it has no date. */
export function taskDueDateKey(task: Pick<Task, 'dueDate' | 'dueDatetime'>): string | null {
  if (task.dueDate) return task.dueDate
  if (task.dueDatetime) {
    const date = new Date(task.dueDatetime)
    if (!Number.isNaN(date.getTime())) return formatDateKey(date)
  }
  return null
}

/**
 * Overdue considers the time (plan E6d): a task due today at 09:00 is
 * overdue at 10:00; one without a time only from the next day on. Completed
 * tasks are never overdue. Used by filters and by the due date color.
 */
export function isOverdue(
  task: Pick<Task, 'dueDate' | 'dueDatetime' | 'isCompleted'>,
  now: Date
): boolean {
  if (task.isCompleted) return false
  if (task.dueDatetime) {
    const due = new Date(task.dueDatetime).getTime()
    if (!Number.isNaN(due)) return due < now.getTime()
  }
  const key = taskDueDateKey(task)
  return key !== null && key < formatDateKey(now)
}

export interface DueFields {
  dueDate: string | null
  dueDatetime: string | null
  dueString: string | null
}

export type DuePatch = Partial<DueFields>

/** `dayKey` at the wall-clock time of `instant` (local), as an ISO instant. */
export function atSameTime(dayKey: string, instant: string): string {
  const time = new Date(instant)
  const day = parseDateKey(dayKey)
  day.setHours(time.getHours(), time.getMinutes(), time.getSeconds(), time.getMilliseconds())
  return day.toISOString()
}

/**
 * The due fields after a partial change (plans E11a, E12a, E32.13):
 * - only `dueDate`: the task moves to that day and keeps its time, if any;
 * - `dueDate: null`: no date, no time, no text;
 * - `dueDatetime`: the day comes from it unless `dueDate` is given too;
 * - the typed text (`dueString`, e.g. "toda segunda") stays only while the
 *   date does not change, or when the same change sends a new one.
 */
export function normalizeDuePatch(patch: DuePatch, current: DueFields): DueFields {
  const touchesDate = patch.dueDate !== undefined || patch.dueDatetime !== undefined
  if (!touchesDate) {
    return {
      ...current,
      dueString: patch.dueString !== undefined ? patch.dueString : current.dueString
    }
  }
  if (patch.dueDate === null) {
    return { dueDate: null, dueDatetime: null, dueString: null }
  }

  let dueDatetime: string | null
  let dueDate: string | null
  if (patch.dueDatetime !== undefined) {
    dueDatetime = patch.dueDatetime
    dueDate =
      patch.dueDate !== undefined
        ? patch.dueDate
        : dueDatetime
          ? formatDateKey(new Date(dueDatetime))
          : current.dueDate
  } else {
    dueDate = patch.dueDate ?? current.dueDate
    dueDatetime =
      dueDate && current.dueDatetime && dueDate !== current.dueDate
        ? atSameTime(dueDate, current.dueDatetime)
        : current.dueDatetime
  }
  if (!dueDate) return { dueDate: null, dueDatetime: null, dueString: null }

  const unchanged = dueDate === current.dueDate && dueDatetime === current.dueDatetime
  const dueString =
    patch.dueString !== undefined ? patch.dueString : unchanged ? current.dueString : null
  return { dueDate, dueDatetime, dueString }
}
