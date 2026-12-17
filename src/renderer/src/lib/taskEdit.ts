import type { ReminderEdits, TaskEditBase, UpdateTaskInput } from '@shared/api'
import { normalizeDuePatch } from '@shared/due'
import { effectiveDatetime, localClock } from '@shared/floating-time'
import type { Task } from '@shared/types'
import type { DueChange } from '../components/DueDatePicker'

/** The original clock survives a day-only edit (including a DST gap).
 * A time typed into the draft replaces the original immediately. */
function draftDue(task: Task, change: DueChange) {
  const due = normalizeDuePatch(change, task)
  const dueLocalTime = change.dueDatetime === undefined && due.dueDatetime
    ? task.dueLocalTime ?? localClock(task.dueDatetime)
    : localClock(due.dueDatetime)
  return { ...due, dueLocalTime, dueDatetime: effectiveDatetime({ ...due, dueLocalTime }) }
}

/** Update a draft without touching the database until the user saves. */
export function applySchedule(task: Task, change: DueChange): Task {
  const due = draftDue(task, change)
  const recurrence = change.recurrence !== undefined ? change.recurrence : change.dueDate === null ? null : task.recurrence
  return {
    ...task, ...due, recurrence,
    isRecurring: Boolean(recurrence),
    recurrenceMode: change.recurrenceMode ?? (recurrence ? task.recurrenceMode : 'due'),
    durationAmount: change.durationAmount === undefined ? task.durationAmount : change.durationAmount,
    durationUnit: change.durationAmount === null ? null : change.durationUnit ?? task.durationUnit
  }
}

/**
 * Keep literal text out of the creation parser. Send a patch and the
 * corresponding original values, not the stale copy of the whole task.
 */
export function taskEdit(
  base: Task,
  draft: Task,
  newLabels: string[] = [],
  reminders: ReminderEdits = { add: [], remove: [] }
): UpdateTaskInput | null {
  const expected: TaskEditBase = {}
  const edit: UpdateTaskInput = { id: base.id, expected }
  const content = draft.content.trim()
  if (content !== base.content.trim()) {
    edit.content = content
    expected.content = base.content
  }
  if (draft.description !== base.description) {
    edit.description = draft.description
    expected.description = base.description
  }
  if (draft.priority !== base.priority) {
    edit.priority = draft.priority
    expected.priority = base.priority
  }
  if (draft.deadline !== base.deadline) {
    edit.deadline = draft.deadline
    expected.deadline = base.deadline
  }
  if (draft.projectId !== base.projectId || draft.sectionId !== base.sectionId) {
    edit.projectId = draft.projectId
    edit.sectionId = draft.sectionId
    expected.projectId = base.projectId
    expected.sectionId = base.sectionId
    expected.parentId = base.parentId
  }
  if (draft.durationAmount !== base.durationAmount || draft.durationUnit !== base.durationUnit) {
    edit.durationAmount = draft.durationAmount
    edit.durationUnit = draft.durationUnit
    expected.durationAmount = base.durationAmount
    expected.durationUnit = base.durationUnit
    // The end shown in the picker depends on the original start.
    if (draft.dueDatetime && draft.durationUnit === 'minute' && draft.durationAmount) {
      expected.dueDate = base.dueDate
      expected.dueDatetime = base.dueDatetime
    }
  }
  const dateChanged = draft.dueDate !== base.dueDate || draft.dueDatetime !== base.dueDatetime ||
    draft.dueString !== base.dueString || draft.recurrence !== base.recurrence || draft.recurrenceMode !== base.recurrenceMode
  if (dateChanged || reminders.add.some(item => 'relativeMinutes' in item)) {
    expected.dueDate = base.dueDate
    expected.dueDatetime = base.dueDatetime
  }
  if (dateChanged) {
    expected.dueString = base.dueString
    expected.recurrence = base.recurrence
    expected.recurrenceMode = base.recurrenceMode
    if (draft.dueDate !== base.dueDate) edit.dueDate = draft.dueDate
    // The main process preserves the original civil clock, even in DST gaps.
    if (draft.dueDatetime !== draftDue(base, { dueDate: edit.dueDate }).dueDatetime) {
      edit.dueDatetime = draft.dueDatetime
      if (draft.dueDatetime && base.durationUnit === 'minute') {
        expected.durationAmount = base.durationAmount
        expected.durationUnit = base.durationUnit
      }
    }
    // A new day/time clears the typed expression in the main process
    // unless we explicitly keep it (even if it still reads "tomorrow").
    if (draft.dueString !== base.dueString || edit.dueDate !== undefined || edit.dueDatetime !== undefined) {
      edit.dueString = draft.dueString
    }
    if (draft.recurrence !== base.recurrence) edit.recurrence = draft.recurrence
    if (draft.recurrenceMode !== base.recurrenceMode) edit.recurrenceMode = draft.recurrenceMode
  }
  const ids = new Set(draft.labelIds)
  if (newLabels.length || ids.size !== base.labelIds.length || base.labelIds.some(id => !ids.has(id))) {
    edit.labelIds = [...ids]
    if (newLabels.length) edit.labelNames = newLabels
    expected.labelIds = base.labelIds
  }
  if (reminders.add.length || reminders.remove.length) edit.reminderEdits = reminders
  return Object.keys(expected).length || edit.reminderEdits ? edit : null
}
