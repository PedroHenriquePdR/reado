import { formatDateKey, pad2 } from './date'

export interface FloatingDue {
  dueDate: string | null
  dueDatetime: string | null
  dueLocalTime?: string | null
}

const CLOCK = /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d\.\d{3}$/

function milliseconds(date: Date): string {
  return String(date.getMilliseconds()).padStart(3, '0')
}

function clock(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}.${milliseconds(date)}`
}

/** New writes, including imports, already give a local day and the matching instant. */
export function localClock(instant: string | null): string | null {
  if (!instant) return null
  const date = new Date(instant)
  return Number.isFinite(date.getTime()) ? clock(date) : null
}

// Consecutive legacy rows usually share the same zone. Keep the cache bounded.
let last: { zone: string; format: Intl.DateTimeFormat } | undefined

/**
 * v22 and older have no explicit wall time. Use the recorded zone as a hint
 * only if it agrees with the stored day. Without it, keep the time displayed
 * at migration. This also covers pre-v23 undo entries and partial backups.
 */
export function storedClock(row: FloatingDue & { dueTimezone?: string | null }): string | null {
  if (!row.dueDatetime || typeof row.dueDatetime !== 'string') return null
  if (typeof row.dueLocalTime === 'string' && CLOCK.test(row.dueLocalTime)) return row.dueLocalTime
  const date = new Date(row.dueDatetime)
  if (!Number.isFinite(date.getTime())) return null
  const zone = row.dueTimezone
  if (typeof zone === 'string' && zone && row.dueDate) {
    try {
      if (last?.zone !== zone) {
        const format = new Intl.DateTimeFormat('en-CA', {
          timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', second: '2-digit'
        })
        last = { zone, format }
      }
      const parts = Object.fromEntries(last.format.formatToParts(date).map((part) => [part.type, part.value]))
      if (`${parts.year}-${parts.month}-${parts.day}` === row.dueDate) {
        return `${parts.hour}:${parts.minute}:${parts.second}.${milliseconds(date)}`
      }
    } catch {
      // An old or unknown zone must not block the migration.
    }
  }
  return clock(date)
}

/** Project the saved clock onto the system zone without rewriting the stored instant. */
export function effectiveDatetime({ dueDate, dueDatetime, dueLocalTime }: FloatingDue): string | null {
  if (!dueDatetime || !dueDate || !dueLocalTime || !CLOCK.test(dueLocalTime)) return dueDatetime
  const raw = new Date(dueDatetime)
  // Keep the second occurrence of a repeated hour when it was explicitly chosen.
  if (formatDateKey(raw) === dueDate && clock(raw) === dueLocalTime) return dueDatetime
  // Local Date advances a nonexistent spring time by the length of the gap.
  const local = new Date(`${dueDate}T${dueLocalTime}`)
  return Number.isFinite(local.getTime()) ? local.toISOString() : dueDatetime
}
