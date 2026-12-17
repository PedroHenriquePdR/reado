import type { DueFields } from '@shared/due'
import { effectiveDatetime, localClock } from '@shared/floating-time'
import { formatDateKey, pad2, parseDateKey } from '@shared/date'
import type { DurationUnit } from '@shared/types'
import { formatDuration } from './duration'

export type TimeFormat = '12' | '24'
export interface Schedule extends DueFields {
  dueLocalTime?: string | null
  durationAmount?: number | null
  durationUnit?: DurationUnit | null
}

export function clockMinute(time: Date): number {
  return time.getHours() * 60 + time.getMinutes()
}

/** Format civil minutes independently of the date on which the list opens (DST). */
export function minuteText(value: number, format: TimeFormat): string {
  const hours = Math.floor(value / 60)
  const suffix = format === '24' ? '' : hours < 12 ? ' AM' : ' PM'
  return pad2(format === '24' ? hours : hours % 12 || 12) + ':' + pad2(value % 60) + suffix
}

/** An empty field removes a value. Undefined is a syntax or range error. */
export function parseTime(input: string): number | null | undefined {
  const text = input.trim()
  if (!text) return null
  const match = /^(\d{1,2})(?:[:h]?(\d{2})|h)?(?:\s*([ap])\.?m\.?)?$/i.exec(text)
  if (!match) return undefined
  let hours = Number(match[1])
  const minutes = Number(match[2] ?? 0)
  if (hours > 23 || minutes > 59) return undefined
  if (match[3]) {
    if (hours < 1 || hours > 12) return undefined
    hours = hours % 12 + (match[3].toLowerCase() === 'p' ? 12 : 0)
  }
  return hours * 60 + minutes
}

export function parseDuration(input: string, empty: string): number | null | undefined {
  const text = input.trim().toLowerCase()
  if (!text || text === empty.toLowerCase()) return null
  const parts = /^(\d{1,2})(?:h(?:\s*(\d{1,2})(?:m|min)?)?|:(\d{2}))$/.exec(text)
  const minutes = parts ? Number(parts[2] ?? parts[3] ?? 0) : 0
  if (minutes >= 60) return undefined
  const scalar = /^(\d{1,4})\s*(?:m|min)?$/.exec(text)
  const total = parts ? Number(parts[1]) * 60 + minutes : Number(scalar?.[1])
  return total > 0 && total < 1440 ? total : undefined
}

export function quarterHours(now: Date): number[] {
  const next = Math.floor(clockMinute(now) / 15) + 1
  return Array.from({ length: 96 }, (_, offset) => (next + offset) % 96 * 15)
}

/** Reusing an instant preserves the seconds and the side of a repeated hour. */
export function startTime(base: Schedule, day: string, minute: number): Date {
  if (base.dueDatetime && clockMinute(new Date(base.dueDatetime)) === minute) {
    if (day === base.dueDate) return new Date(base.dueDatetime)
    const projected = effectiveDatetime({
      dueDate: day, dueDatetime: base.dueDatetime, dueLocalTime: base.dueLocalTime ?? localClock(base.dueDatetime)
    })
    if (projected) return new Date(projected)
  }
  const value = parseDateKey(day)
  value.setHours(Math.floor(minute / 60), minute % 60, 0, 0)
  return value
}

/** Durations are elapsed minutes. A civil end earlier than the start rolls over.
 * On a short day, reject a nonexistent end instead of displaying another time. */
export function durationUntil(start: Date, end: number): number | null | undefined {
  if (end === clockMinute(start)) return null
  const target = new Date(start)
  if (end < clockMinute(start)) target.setDate(target.getDate() + 1)
  target.setHours(Math.floor(end / 60), end % 60)
  if (clockMinute(target) !== end) return undefined
  // setHours selects the first occurrence when a clock repeats.
  if (target < start && target.getTimezoneOffset() !== start.getTimezoneOffset()) {
    target.setTime(target.getTime() + (start.getTimezoneOffset() - target.getTimezoneOffset()) * 60_000)
  }
  const minutes = (target.getTime() - start.getTime()) / 60_000
  return minutes > 0 && minutes < 1440 ? minutes : undefined
}

export function endText(start: Date, minutes: number, format: TimeFormat): string {
  return minuteText(clockMinute(new Date(start.getTime() + minutes * 60_000)), format)
}

export function durationText(base: Schedule, empty: string): string {
  return formatDuration(base.durationAmount ?? null, base.durationUnit ?? 'minute') || empty
}

/** Omit untouched fields. Sending even an unchanged date to the store would
 * rewrite the task's zone and resync its automatic reminders. */
export function timePatch(
  base: Schedule, start: Date | null, minutes: number | null | undefined, selectedDay?: string,
  requestedMinute = start && clockMinute(start)
) {
  // Compare before normalization. The displayed time can advance through
  // a DST gap while the task still needs its saved civil clock tomorrow.
  const timeChanged = start
    ? !base.dueDatetime || requestedMinute !== clockMinute(new Date(base.dueDatetime))
    : Boolean(base.dueDatetime)
  const durationChanged = minutes !== undefined &&
    (minutes !== (base.durationAmount ?? null) || base.durationUnit === 'day')
  return {
    ...(timeChanged && start ? { dueDate: formatDateKey(start), dueDatetime: start.toISOString() }
      : timeChanged ? { dueDatetime: null } : {}),
    ...(selectedDay && selectedDay !== base.dueDate ? { dueDate: selectedDay } : {}),
    ...(durationChanged ? { durationAmount: minutes, durationUnit: minutes ? 'minute' as const : null } : {})
  }
}
