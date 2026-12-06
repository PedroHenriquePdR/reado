/**
 * Reminders "N min before the task" (plan E21a). The antecedences are the
 * original app's: at the time, 10, 30 and 45 min, 1, 2 and 3 h, 1, 2 and 3
 * days, 1 week.
 */
export const RELATIVE_REMINDER_MINUTES = [0, 10, 30, 45, 60, 120, 180, 1_440, 2_880, 4_320, 10_080] as const

/** When a relative reminder goes off for a task due at `dueDatetime`. */
export function relativeRemindAt(dueDatetime: string, minutes: number): string {
  return new Date(new Date(dueDatetime).getTime() - minutes * 60_000).toISOString()
}
