import { z } from 'zod'

const key = z.string().min(1)
const millis = z.number().int().nonnegative()
const instant = z.iso.datetime({ offset: true })
const day = z.iso.date()
const slices = z.array(z.tuple([day, millis.positive()]))

const session = z.object({
  id: key,
  task_id: key,
  occurrence: z.string(),
  completion_id: key.nullable(),
  due_date: day.nullable(),
  due_datetime: instant.nullable(),
  estimate_amount: z.number().int().positive().nullable(),
  estimate_unit: z.enum(['minute', 'day']).nullable(),
  started_at: instant,
  started_day: day,
  measured_at: instant,
  elapsed_ms: millis,
  elapsed_by_day: z.string(),
  state: z.enum(['running', 'paused', 'finished']),
  ended_at: instant.nullable(),
  revision: z.number().int().positive()
})

export type FocusRow = z.infer<typeof session>

/** Imported data must be safe to total by local day, even in a partial merge. */
export function validFocusRow(raw: unknown): raw is FocusRow {
  const result = session.safeParse(raw)
  if (!result.success) return false
  const row = result.data
  if ((row.ended_at !== null) !== (row.state === 'finished')) return false
  if (row.completion_id !== null && (row.state !== 'finished' || row.completion_id === row.occurrence)) return false
  if ((row.estimate_amount === null) !== (row.estimate_unit === null)) return false
  if (row.estimate_amount !== null && row.estimate_amount > (row.estimate_unit === 'minute' ? 1439 : 365)) return false
  try {
    const parsed = slices.safeParse(JSON.parse(row.elapsed_by_day))
    return parsed.success &&
      new Set(parsed.data.map(([date]) => date)).size === parsed.data.length &&
      parsed.data.reduce((sum, [, ms]) => sum + ms, 0) === row.elapsed_ms
  } catch {
    return false
  }
}

export function validFocusDay(value: unknown): value is string {
  return day.safeParse(value).success
}

export function sessionDays(row: FocusRow): Map<string, number> {
  return new Map(JSON.parse(row.elapsed_by_day))
}

/** Backups preserve only measured time. They cannot start or resume a timer. */
export function finishImported(row: FocusRow): FocusRow {
  return row.ended_at !== null ? row : { ...row, state: 'finished', ended_at: row.measured_at }
}
