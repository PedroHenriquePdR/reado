import { addDays, addMonths, formatDateKey, parseDateKey } from '@shared/date'
import { localClock } from '@shared/floating-time'
import { nextOccurrence } from '@shared/recurrence'
import type { Task } from '@shared/types'

/** The calendar has four 17 px slots per hour. The last one starts at 23:45. */
export const HOUR_HEIGHT = 68
const SLOT = 15

export function gridMinute(offsetY: number): number {
  const quarters = Math.round(offsetY / (HOUR_HEIGHT / 4))
  return Math.max(0, Math.min(24 * 60 - SLOT, quarters * SLOT))
}

export function calendarInstant(dayKey: string, minute: number): string {
  const date = parseDateKey(dayKey)
  // Set the civil clock, not the elapsed time since midnight (DST).
  date.setHours(Math.floor(minute / 60), minute % 60, 0, 0)
  return date.toISOString()
}

/** The outer cells remain in the row, but cannot be scheduled outside
 * the range accepted by the date editor and the IPC. */
export function isCalendarDay(key: string): boolean {
  // Legacy backups can contain a date-shaped string that rolls into the
  // following month. No grid can ever reveal a cell for that key.
  return key.length === 10 && key >= '1000-01-01' && key <= '9999-12-31' &&
    formatDateKey(parseDateKey(key)) === key
}

/** The date picker uses six weeks starting at the week of the first day
 * of the month. The calendar scrolls by whole weeks and needs a seventh
 * row when only part of the first one fits. */
export function monthGrid(
  year: number, month: number, weekStartsOn: 0 | 1, offset = 0, count = 6
): string[][] {
  const first = new Date(year, month, 1)
  const start = addDays(first, offset * 7 - (first.getDay() - weekStartsOn + 7) % 7)
  return Array.from({ length: count }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => formatDateKey(addDays(start, week * 7 + day)))
  )
}

/** The day `days` away (arrow keys move by 1 and 7). */
export function shiftDay(dayKey: string, days: number): string {
  return formatDateKey(addDays(parseDateKey(dayKey), days))
}

/** The same day `months` away, clamped to the end of shorter months. */
export function shiftMonth(dayKey: string, months: number): string {
  const date = parseDateKey(dayKey)
  const target = addMonths(new Date(date.getFullYear(), date.getMonth(), 1), months)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(date.getDate(), lastDay))
  return formatDateKey(target)
}

/** Short weekday names in grid order (e.g. "seg" … "dom"). */
export function weekdayNames(weekStartsOn: 0 | 1, locale: string): string[] {
  const format = new Intl.DateTimeFormat(locale, { weekday: 'short' })
  // 4 Jan 2026 is a Sunday.
  return Array.from({ length: 7 }, (_, index) =>
    format.format(new Date(2026, 0, 4 + ((weekStartsOn + index) % 7))).replace('.', '')
  )
}

/** The 7 days of the week `dayKey` falls in (plan E23a). */
export function weekDays(dayKey: string, weekStartsOn: 0 | 1): string[] {
  const date = parseDateKey(dayKey)
  const start = addDays(date, -((date.getDay() - weekStartsOn + 7) % 7))
  return Array.from({ length: 7 }, (_, day) => formatDateKey(addDays(start, day)))
}

/**
 * The next occurrences of a recurring task after its current date, within
 * [from, to] (plan E23h: "Ocorrências futuras", shown without actions). It
 * walks the same engine that advances the task, so COUNT and UNTIL hold.
 */
export function futureOccurrences(
  task: Pick<Task, 'dueDate' | 'dueDatetime' | 'dueLocalTime' | 'isRecurring' | 'recurrence'>,
  from: string,
  to: string,
  limit = 62
): string[] {
  if (!task.isRecurring || !task.recurrence || !task.dueDate || !isCalendarDay(task.dueDate)) return []
  if (parseDateKey(from).getFullYear() < 1000) from = '1000-01-01'
  if (parseDateKey(to).getFullYear() > 9999) to = '9999-12-31'
  if (task.dueDate >= to || from > to) return []
  // No stable clock to project until the user sets a time or completes
  // the first occurrence. The month being viewed must never be the anchor.
  if (/FREQ=HOURLY/i.test(task.recurrence) &&
    (!task.dueDatetime || !Number.isFinite(Date.parse(task.dueDatetime)))) return []
  const result: string[] = []
  let rrule = task.recurrence
  let dueDate = task.dueDate
  let dueDatetime = task.dueDatetime
  const dueLocalTime = task.dueLocalTime ?? localClock(dueDatetime)
  // Project at most one mark per day. Skip the invisible dates with the
  // same engine that accounts for missed occurrences and the series end.
  const before = from === '1000-01-01' ? from : shiftDay(from, -1)
  for (let step = 0; step < limit; step += 1) {
    const now = parseDateKey(dueDate < before ? before : dueDate)
    now.setHours(23, 59, 59, 999)
    const next = nextOccurrence({ rrule, mode: 'due', dueDate, dueDatetime, dueLocalTime, now })
    if (!next?.dueDate || !isCalendarDay(next.dueDate) || next.dueDate <= dueDate || next.dueDate > to) break
    if (next.dueDate >= from) result.push(next.dueDate)
    rrule = next.rrule
    dueDate = next.dueDate
    dueDatetime = next.dueDatetime
  }
  return result
}

interface TimedSlot {
  task: Task
  minute: number
  lane: number
  lanes: number
}

/** Equal widths for each connected set of overlapping blocks. Each
 * ending minute returns its lanes to the pool before new starts. The
 * day has at most 1,440 distinct starts, even in a large import. */
export function timedSlots(tasks: readonly Task[]): TimedSlot[] {
  const slots = tasks.filter(task => task.dueDatetime).map(task => {
    const date = new Date(task.dueDatetime!)
    return { task, minute: date.getHours() * 60 + date.getMinutes(), lane: 0, lanes: 1 }
  }).sort((a, b) => a.minute - b.minute)
  const endings: number[][] = []
  const free: number[] = []
  let minute = 0
  let lanes = 0
  let first = 0
  const finish = (limit: number) => {
    for (; first < limit; first++) slots[first].lanes = lanes
    lanes = 0
    free.length = 0
  }
  slots.forEach((slot, index) => {
    for (; minute <= slot.minute; minute++) {
      for (const lane of endings[minute] ?? []) free.push(lane)
    }
    if (lanes === free.length) finish(index)
    slot.lane = free.pop() ?? lanes++
    const { durationUnit, durationAmount } = slot.task
    const end = slot.minute + Math.max(30, durationUnit === 'minute' ? durationAmount ?? 30 : 30)
    if (end < 1440) (endings[end] ??= []).push(slot.lane)
  })
  finish(slots.length)
  return slots
}
