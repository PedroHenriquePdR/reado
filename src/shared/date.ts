export function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

/** YYYY-MM-DD in the local timezone (not UTC). */
export function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/** Parse a YYYY-MM-DD key as local midnight. */
export function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function addMonths(date: Date, months: number): Date {
  const next = new Date(date)
  next.setMonth(next.getMonth() + months)
  return next
}

export function isSameDateKey(a: string | null, b: string | null): boolean {
  return a !== null && b !== null && a === b
}

export function compareDateKeys(a: string, b: string): number {
  return a.localeCompare(b)
}

/** Local timezone name, safe in renderer and main process. */
export function localTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    return 'UTC'
  }
}

/** UTC offset at this instant, including daylight saving and half-hour zones. */
export function timeZoneOffset(timeZone: string, at: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' }).formatToParts(at)
  const offset = parts.find((part) => part.type === 'timeZoneName')?.value.replace(/^GMT/, '')
  return offset ? offset.replace('-', '−') : '+00:00'
}

/** Compact GMT offset as measured in Settings, with the city from the IANA id. */
export function timeZoneLabel(timeZone: string, at: Date): string {
  const compact = timeZoneOffset(timeZone, at).replace(':', '').replace('−', '-')
  const city = timeZone.slice(timeZone.lastIndexOf('/') + 1).replaceAll('_', ' ')
  return `(GMT${compact}) ${city}`
}
