import type { DurationUnit } from '@shared/types'

/** The list of the duration field, as in the original (plan E43b). */
export const DURATION_CHOICES = [15, 30, 45, ...Array.from({ length: 46 }, (_, i) => 60 + 30 * i)]

/** "15m", "1h", "1h30m", "2d": the original's way of writing a duration. */
export function formatDuration(amount: number | null, unit: DurationUnit | null): string {
  if (!amount || !unit) return ''
  if (unit === 'day') return `${amount}d`
  const hours = Math.floor(amount / 60)
  const minutes = amount % 60
  if (hours === 0) return `${minutes}m`
  return minutes === 0 ? `${hours}h` : `${hours}h${minutes}m`
}

/** When a task with a time and a duration in minutes ends (for "15:00–16:30"). */
export function durationEnd(dueDatetime: string | null, amount: number | null, unit: DurationUnit | null): Date | null {
  if (!dueDatetime || !amount || unit !== 'minute') return null
  const start = new Date(dueDatetime)
  if (Number.isNaN(start.getTime())) return null
  return new Date(start.getTime() + amount * 60_000)
}

/** Height in px of a task block in the week (plan E43d): 1 px per minute, 22–240. */
export function weekBlockHeight(minutes: number | null): number {
  if (!minutes) return 22
  return Math.min(Math.max(minutes, 22), 240)
}

/** The duration after dragging the block's bottom edge by `deltaPx` (15-minute steps). */
export function resizedDuration(minutes: number, deltaPx: number): number {
  const stepped = Math.round((minutes + deltaPx) / 15) * 15
  return Math.min(Math.max(stepped, 15), 1_439)
}
