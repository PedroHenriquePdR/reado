import type { DurationUnit, Task } from './types'

type FocusTarget = Pick<Task, 'updatedAt' | 'dueDate' | 'dueDatetime' | 'durationAmount' | 'durationUnit'>

export type FocusCommand =
  | { action: 'start'; taskId: string; revision: number; expected: FocusTarget }
  | { action: 'pause' | 'resume' | 'finish'; id: string; revision: number }

export interface ActiveFocus {
  id: string
  taskId: string
  state: 'running' | 'paused'
  revision: number
  elapsedMs: number
  savePending: boolean
  estimateAmount: number | null
  estimateUnit: DurationUnit | null
}

/** The sequence also orders a transition to an empty slot across windows. */
export interface FocusStatus {
  serial: number
  /** Stable across reads. Changes when a new session occupies the slot. */
  slot: number
  active: ActiveFocus | null
}

export function startFocusCommand(task: FocusTarget & { id: string }, revision: number): FocusCommand {
  const { updatedAt, dueDate, dueDatetime, durationAmount, durationUnit } = task
  return { action: 'start', taskId: task.id, revision, expected: { updatedAt, dueDate, dueDatetime, durationAmount, durationUnit } }
}

export interface FocusPeriod {
  since: string | null
  until: string | null
}

export interface FocusEntry {
  taskId: string
  occurrence: string
  content: string
  dueDate: string | null
  firstDay: string
  lastDay: string
  estimateAmount: number | null
  estimateUnit: DurationUnit | null
  elapsedMs: number
  completedDay: string | null
  /** Time actually linked to that completion, excluding work after undo. */
  linkedMs: number
}

export interface FocusReport {
  entries: FocusEntry[]
  elapsedMs: number
  minutes: number
  days: number
  unestimated: number
  unestimatedMs: number
}
