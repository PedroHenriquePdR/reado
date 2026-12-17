import type { ParsedQuickAdd, QuickAddReminder } from '@shared/parser'
import { taskDisplayContent } from '@shared/postpone'
import { normalizeText } from '@shared/text'
import type { Task } from '@shared/types'

/**
 * "Copiar como texto" (plan E40e), as in the original: the title (as shown,
 * without the "* " of an uncompletable task) and the description below it;
 * no labels, dates or subtasks.
 */
export function taskAsText(task: Pick<Task, 'content' | 'description'>): string {
  const title = taskDisplayContent(task.content)
  const description = task.description.trim()
  return description ? `${title}\n\n${description}` : title
}

/** The lines of a pasted text (plan E40f): no empty ones, no "- "/"• " list markers. */
export function splitPastedLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[-•]\s+/, ''))
    .filter((line) => line.length > 0)
}

/**
 * One pasted line with what was already typed in the field: its date,
 * priority, labels, project and section apply to every line, unless the line
 * has its own (plan E40f).
 */
export function mergePastedLine(line: ParsedQuickAdd, base: ParsedQuickAdd): ParsedQuickAdd {
  const ownDate = line.dueDate !== null || line.recurrence !== null
  const labels = [...line.labelNames]
  for (const label of base.labelNames) {
    if (!labels.some((item) => normalizeText(item) === normalizeText(label))) labels.push(label)
  }
  const ownProject = line.projectId !== null || line.projectName !== null
  return {
    ...line,
    ...(!ownDate && base.dateCleared ? { dateCleared: true as const } : {}),
    dueDate: ownDate ? line.dueDate : base.dueDate,
    dueDatetime: ownDate ? line.dueDatetime : base.dueDatetime,
    dueString: ownDate ? line.dueString : base.dueString,
    recurrence: ownDate ? line.recurrence : base.recurrence,
    recurrenceMode: ownDate ? line.recurrenceMode : base.recurrenceMode,
    reminders: distinctReminders(line.reminders.length ? line.reminders : base.reminders),
    issues: !line.reminders.length && base.issues.includes('reminderNeedsTime') &&
      !line.issues.includes('reminderNeedsTime') ? [...line.issues, 'reminderNeedsTime'] : line.issues,
    durationAmount: line.durationCleared ? null : line.durationAmount ?? base.durationAmount,
    priority: line.priority ?? base.priority,
    labelNames: labels,
    ...(base.labelIds && { labelIds: base.labelIds }),
    ...(!ownProject && base.destinationSelected && { destinationSelected: true }),
    projectId: ownProject ? line.projectId : base.projectId,
    projectName: ownProject ? line.projectName : base.projectName,
    sectionId: ownProject || line.sectionName !== null ? line.sectionId : base.sectionId,
    sectionName: ownProject ? line.sectionName : line.sectionName ?? base.sectionName
  }
}

/** A fixed instant and a relative alarm stay distinct when their times coincide. */
export function distinctReminders(items: QuickAddReminder[]): QuickAddReminder[] {
  const seen = new Set<string | number>()
  return items.filter(item => {
    const key = 'relativeMinutes' in item ? item.relativeMinutes : item.remindAt
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
