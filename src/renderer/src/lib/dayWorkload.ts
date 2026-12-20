import { formatDateKey, parseDateKey } from '@shared/date'
import { taskDueDateKey } from '@shared/due'
import { effectiveDatetime, storedClock } from '@shared/floating-time'
import type { Task } from '@shared/types'
import { futureOccurrences, isCalendarDay } from './calendarGrid'

const MINUTE = 60_000
// The task editor and checkedDuration accept at most 23h59 in minutes.
const MAX_MINUTES = 1_439

type DayIndex = Map<string, Task[]>
export interface WorkloadBlock {
  task: Task
  date: string
  projected: boolean
  start: number
  end: number
}

function add(map: DayIndex, date: string, task: Task): void {
  const list = map.get(date)
  if (list) list.push(task)
  else map.set(date, [task])
}

/** Open tasks before collapsing branches or paginating. A due time earlier
 * today still belongs to today, just as it does in buildViewData. */
export function indexDayTasks(tasks: readonly Task[], today: string) {
  const byDay: DayIndex = new Map()
  const seen = new Set<string>()
  let overdue = 0
  for (const task of tasks) {
    if (task.isCompleted || seen.has(task.id)) continue
    const key = taskDueDateKey(task)
    if (!key || !isCalendarDay(key)) continue
    seen.add(task.id)
    add(byDay, key, task)
    if (key < today) overdue++
  }
  return { byDay, today, overdue }
}

/** A 23-hour day can let a block from two calendar dates ago reach the
 * current page. Walk backwards by local midnights, never by 24h ticks. */
function relevantDays(day: string): string[] {
  if (!isCalendarDay(day)) return []
  const keys = [day]
  let midnight = parseDateKey(day).getTime()
  const earliest = midnight - MAX_MINUTES * MINUTE
  while (midnight > earliest) {
    const previous = formatDateKey(new Date(midnight - 1))
    if (!isCalendarDay(previous) || previous >= keys[0]) break
    keys.unshift(previous)
    midnight = parseDateKey(previous).getTime()
  }
  return keys
}

/** One projection per series and day, shared with the calendar. Generate
 * preceding marks too, to know which timed blocks continue into the page. */
export function projectDays(tasks: readonly Task[], first: string, last: string): DayIndex {
  const result: DayIndex = new Map()
  const from = relevantDays(first)[0] ?? first
  const seen = new Set<string>()
  for (const task of tasks) {
    if (!task.isRecurring || task.isCompleted || seen.has(task.id)) continue
    seen.add(task.id)
    for (const date of futureOccurrences(task, from, last)) add(result, date, task)
  }
  return result
}

function instant(task: Task, date: string, projected: boolean): number | null {
  if (!task.dueDatetime || !Number.isFinite(Date.parse(task.dueDatetime))) return null
  const current = effectiveDatetime(task)
  if (!current) return null
  const point = projected ? new Date(date + 'T' + storedClock(task)) : new Date(current)
  return formatDateKey(point) === date ? point.getTime() : null
}

/** A sweep over half-open intervals gives both unions in O(n log n).
 * Mark the previous block only when entering an overlap. Above two,
 * everyone already present is known to participate. */
function occupancy(blocks: WorkloadBlock[]) {
  const events = blocks.flatMap(block => [
    { time: block.start, delta: 1, block }, { time: block.end, delta: -1, block }
  ])
  events.sort((a, b) => a.time - b.time || a.delta - b.delta)
  const active = new Set<WorkloadBlock>()
  const participants = new Set<WorkloadBlock>()
  let occupiedMs = 0
  let overlapMs = 0
  let previous = 0
  for (const { time, delta, block } of events) {
    if (active.size) occupiedMs += time - previous
    if (active.size > 1) overlapMs += time - previous
    previous = time
    if (delta < 0) active.delete(block)
    else {
      if (active.size === 1) for (const other of active) participants.add(other)
      if (active.size) participants.add(block)
      active.add(block)
    }
  }
  return { occupiedMs, overlapMs, conflicts: [...participants] }
}

/** Durations in days have no implied number of working hours. Minute
 * estimates without a time count once and never manufacture a conflict. */
export function dayWorkload(
  index: ReturnType<typeof indexDayTasks>,
  day: string,
  future?: ReadonlyMap<string, readonly Task[]>
) {
  const base = parseDateKey(day)
  const start = base.getTime()
  const end = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1).getTime()
  const blocks: WorkloadBlock[] = []
  const summary = {
    starts: 0, continued: 0, projected: 0, hourly: 0, estimateMs: 0,
    withoutTime: 0, withoutEstimate: 0, inDays: 0, days: 0,
    overdue: day === index.today ? index.overdue : 0
  }
  function include(task: Task, date: string, projected: boolean) {
    if (projected && /FREQ=HOURLY/i.test(task.recurrence ?? '')) {
      if (date === day) summary.hourly++
      return
    }
    const { durationAmount: amount, durationUnit: unit } = task
    const valid = amount !== null && Number.isInteger(amount) && amount > 0
    const minutes = valid && unit === 'minute' && amount <= MAX_MINUTES ? amount : 0
    const days = valid && unit === 'day' && amount <= 365 ? amount : 0
    const point = instant(task, date, projected)
    if (date === day) {
      summary.starts++
      if (point === null) summary.withoutTime++
      if (days) {
        summary.inDays++
        summary.days += days
      } else if (!minutes) summary.withoutEstimate++
      if (point === null) summary.estimateMs += minutes * MINUTE
    } else {
      if (point === null || point + minutes * MINUTE <= start) return
      summary.continued++
    }
    if (projected) summary.projected++
    if (point === null || !minutes) return
    const block = { task, date, projected, start: Math.max(start, point), end: Math.min(end, point + minutes * MINUTE) }
    summary.estimateMs += block.end - block.start
    blocks.push(block)
  }
  for (const date of relevantDays(day)) {
    for (const task of index.byDay.get(date) ?? []) include(task, date, false)
    for (const task of future?.get(date) ?? []) include(task, date, true)
  }
  return { ...summary, ...occupancy(blocks) }
}
