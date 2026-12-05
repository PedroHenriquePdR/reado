/**
 * Time helpers for tests. Tests describe moments in local wall-clock time
 * ("Friday 4 Dec 2026, 10:00") and must pass in any time zone; writing UTC
 * literals such as '2026-12-04T12:00:00Z' silently moves the local day in
 * zones far from UTC (e.g. Pacific/Kiritimati, UTC+14).
 */

/** Local wall-clock date (month is 1-based). */
export function localDate(year: number, month: number, day: number, hour = 0, minute = 0): Date {
  return new Date(year, month - 1, day, hour, minute, 0, 0)
}

/** ISO (UTC) string for a local wall-clock moment, as the app stores timestamps. */
export function localIso(year: number, month: number, day: number, hour = 12, minute = 0): string {
  return localDate(year, month, day, hour, minute).toISOString()
}

/** Friday, 4 Dec 2026, 10:00 local — the reference "now" of the unit tests. */
export const TEST_NOW = localDate(2026, 12, 4, 10, 0)
