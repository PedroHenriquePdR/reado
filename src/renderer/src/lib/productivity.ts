import { addDays, formatDateKey } from '@shared/date'
import type { Task } from '@shared/types'
import { completedDateKey } from './format'

const PRIORITY_POINTS: Record<number, number> = {
  1: 4,
  2: 3,
  3: 2,
  4: 1
}

export interface DailyCompletion {
  dateKey: string
  label: string
  count: number
}

export interface KarmaStats {
  totalCompleted: number
  completedToday: number
  completedWeek: number
  points: number
  streak: number
  daily: DailyCompletion[]
}

export interface CompletionGroup {
  dateKey: string
  tasks: Task[]
}

function sortCompleted(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
}

export function buildKarmaStats(tasks: Task[], now = new Date()): KarmaStats {
  const completed = tasks.filter((task) => task.isCompleted && task.completedAt)
  const todayKey = formatDateKey(now)
  const today = completed.filter((task) => completedDateKey(task) === todayKey)

  const points = completed.reduce(
    (total, task) => total + (PRIORITY_POINTS[task.priority] ?? 1),
    0
  )

  const streakDays = new Set(completed.map((task) => completedDateKey(task)).filter(Boolean))
  let streak = 0
  let cursor = now
  if (!streakDays.has(formatDateKey(cursor))) {
    cursor = addDays(cursor, -1)
  }
  while (streakDays.has(formatDateKey(cursor))) {
    streak += 1
    cursor = addDays(cursor, -1)
  }

  const daily = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(now, index - 6)
    const dateKey = formatDateKey(date)
    return {
      dateKey,
      label: new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })
        .format(date)
        .replace('.', ''),
      count: completed.filter((task) => completedDateKey(task) === dateKey).length
    }
  })

  const weekStart = formatDateKey(addDays(now, -6))
  return {
    totalCompleted: completed.length,
    completedToday: today.length,
    completedWeek: completed.filter((task) => {
      const key = completedDateKey(task)
      return key !== null && key >= weekStart && key <= todayKey
    }).length,
    points,
    streak,
    daily
  }
}

export function groupCompletedByDay(
  tasks: Task[],
  days = 30,
  now = new Date()
): CompletionGroup[] {
  const cutoff = formatDateKey(addDays(now, -(days - 1)))
  const completed = sortCompleted(
    tasks.filter((task) => {
      if (!task.isCompleted) return false
      const key = completedDateKey(task)
      return key !== null && key >= cutoff
    })
  )

  const groups = new Map<string, Task[]>()
  for (const task of completed) {
    const key = completedDateKey(task)
    if (!key) continue
    const list = groups.get(key) ?? []
    list.push(task)
    groups.set(key, list)
  }

  return [...groups.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([dateKey, groupTasks]) => ({ dateKey, tasks: groupTasks }))
}
