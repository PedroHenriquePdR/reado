import { addDays, formatDateKey, parseDateKey } from '@shared/date'
import type { ActivityEvent, ActivityKind, ActivityObjectType } from '@shared/types'

/**
 * The action filter of the Activity view (plan E25e), grouped as the
 * original's ("Tarefas", "Comentários"…), in its order.
 */
export const ACTIVITY_FILTER_GROUPS: ReadonlyArray<{ object: ActivityObjectType; kinds: ActivityKind[] }> = [
  {
    object: 'task',
    kinds: ['task:added', 'task:updated', 'task:completed', 'task:uncompleted', 'task:deleted', 'task:moved', 'task:archived', 'task:unarchived']
  },
  { object: 'comment', kinds: ['comment:added', 'comment:deleted'] },
  {
    object: 'project',
    kinds: ['project:added', 'project:updated', 'project:archived', 'project:unarchived', 'project:deleted', 'project:moved']
  },
  {
    object: 'section',
    kinds: ['section:added', 'section:updated', 'section:archived', 'section:unarchived', 'section:deleted', 'section:moved']
  }
]

export interface ActivityDay {
  /** Local day, AAAA-MM-DD. */
  day: string
  items: ActivityEvent[]
}

/** Events by local day, keeping the order they came in (newest first). */
export function groupActivityByDay(events: ActivityEvent[]): ActivityDay[] {
  const days = new Map<string, ActivityDay>()
  for (const item of events) {
    const day = formatDateKey(new Date(item.eventDate))
    const group = days.get(day)
    if (group) group.items.push(item)
    else days.set(day, { day, items: [item] })
  }
  return [...days.values()]
}

/** "Exportar" (plan E25e, doc): the filtered view as Markdown. */
export function activityMarkdown(
  days: ActivityDay[],
  text: {
    title: string
    dayTitle: (day: string) => string
    line: (item: ActivityEvent) => string
    time: (item: ActivityEvent) => string
    project: (id: string | null) => string
  }
): string {
  const lines = [`# ${text.title}`, '']
  for (const group of days) {
    lines.push(`## ${text.dayTitle(group.day)}`, '')
    for (const item of group.items) lines.push(`- ${text.time(item)} · ${text.line(item)} · ${text.project(item.projectId)}`)
    lines.push('')
  }
  return lines.join('\n')
}

export const REPORT_RANGES = ['any', 'today', 'yesterday', 'thisWeek', 'lastWeek', 'thisMonth', 'lastMonth', 'last7', 'last30'] as const
export type ActivityRange = (typeof REPORT_RANGES)[number] | `${number}-${number}-${number}`

/** Both reports use the same civil days. Preserve the local rolling ranges. */
export function activityRangeDays(
  range: ActivityRange, today: string, week: 'sunday' | 'monday'
): { from?: string; to?: string } {
  const date = parseDateKey(today)
  const capped = (value: Date) => value.getFullYear() < 1000 ? '1000-01-01' : formatDateKey(value)
  const back = (days: number) => capped(addDays(date, -days))
  const weekday = (date.getDay() + (week === 'monday' ? 6 : 0)) % 7
  switch (range) {
    case 'any': return {}
    case 'today': return { from: today, to: today }
    case 'yesterday': return { from: back(1), to: back(1) }
    case 'last7': return { from: back(6), to: today }
    case 'last30': return { from: back(29), to: today }
    case 'thisWeek': return { from: back(weekday), to: today }
    case 'lastWeek': return { from: back(weekday + 7), to: back(weekday + 1) }
    case 'thisMonth': return { from: back(date.getDate() - 1), to: today }
    case 'lastMonth': return {
      from: capped(new Date(date.getFullYear(), date.getMonth() - 1, 1)),
      to: back(date.getDate())
    }
    default: return { from: range, to: range }
  }
}

/**
 * The original's ready-made reports (the title's menu: "Relatórios: …").
 * With one person, "recentemente" is the last 7 days (a ReaDo rule).
 */
export const ACTIVITY_PRESETS: ReadonlyArray<{ id: 'all' | 'myCompleted' | 'recentlyAdded' | 'recentlyCompleted'; kinds: ActivityKind[]; range: ActivityRange }> = [
  { id: 'all', kinds: [], range: 'any' },
  { id: 'myCompleted', kinds: ['task:completed'], range: 'any' },
  { id: 'recentlyAdded', kinds: ['task:added'], range: 'last7' },
  { id: 'recentlyCompleted', kinds: ['task:completed'], range: 'last7' }
]

/** The preset the filters match, or null when they are the person's own. */
export function presetOf(kinds: ActivityKind[], range: ActivityRange): (typeof ACTIVITY_PRESETS)[number]['id'] | null {
  const key = [...kinds].sort().join(',')
  return ACTIVITY_PRESETS.find((preset) => [...preset.kinds].sort().join(',') === key && preset.range === range)?.id ?? null
}
