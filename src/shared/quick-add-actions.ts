export type QuickAddAction = 'project' | 'date' | 'attachment' | 'priority' | 'reminders' | 'labels' | 'deadline'

/** All the local actions, in the order of the "+" menu. */
export const QUICK_ADD_ACTIONS: readonly QuickAddAction[] = [
  'project', 'date', 'attachment', 'priority', 'reminders', 'labels', 'deadline'
]

/** Factory order of the original's visible local actions (E101). */
export const DEFAULT_QUICK_ADD_BAR: QuickAddAction[] = ['project', 'date', 'priority', 'attachment']

/** Missing/invalid preferences use the default. An explicitly empty bar stays empty. */
export function normalizeQuickAddBar(value: unknown): QuickAddAction[] {
  if (!Array.isArray(value)) return [...DEFAULT_QUICK_ADD_BAR]
  const bar = new Set<QuickAddAction>()
  for (const id of value) {
    if (QUICK_ADD_ACTIONS.includes(id)) bar.add(id)
  }
  return [...bar]
}

export function moreQuickAddActions(bar: QuickAddAction[]): QuickAddAction[] {
  return QUICK_ADD_ACTIONS.filter((id) => !bar.includes(id))
}
