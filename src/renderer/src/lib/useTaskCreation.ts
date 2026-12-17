import { useCallback } from 'react'
import type { CreateTaskInput } from '@shared/api'
import type { ParsedQuickAdd } from '@shared/parser'
import type { Task } from '@shared/types'
import { useAppStore, type QuickAddDefaults } from '../store/appStore'

interface CreationOptions {
  parentId?: string | null
  /** Position among the siblings ("Adicionar acima/abaixo"). */
  childOrder?: number
  /** From the description field of quick add (plan E20b). */
  description?: string
}

/** Leave creation of missing projects and sections to the task transaction. */
function buildInput(parsed: ParsedQuickAdd, defaults: QuickAddDefaults, options: CreationOptions): CreateTaskInput {
  const newProjectName = parsed.projectId ? undefined : parsed.projectName ?? undefined
  const projectId = parsed.destinationSelected || newProjectName ? parsed.projectId : parsed.projectId ?? defaults.projectId ?? null
  const newSectionName = !parsed.sectionId && parsed.sectionName && (newProjectName || projectId)
    ? parsed.sectionName : undefined
  const sameProject = !newProjectName && projectId === (defaults.projectId ?? null)
  const sectionId = parsed.sectionId ?? (sameProject && !newSectionName && !parsed.destinationSelected
    ? defaults.sectionId ?? null : null)
  const sameColumn = sameProject && !newSectionName && sectionId === (defaults.sectionId ?? null)
  const childOrder = defaults.childOrder === undefined || sameColumn ? options.childOrder : undefined

  return {
    ...(newProjectName && { newProjectName }),
    ...(newSectionName && { newSectionName }),
    content: parsed.content,
    ...(options.description?.trim() ? { description: options.description.trim() } : {}),
    projectId,
    sectionId,
    parentId: options.parentId ?? null,
    ...(childOrder !== undefined ? { childOrder } : {}),
    priority: parsed.priority ?? defaults.priority ?? undefined,
    dueDate: parsed.dateCleared ? null : parsed.dueDate ?? defaults.dueDate ?? null,
    ...(parsed.deadline ? { deadline: parsed.deadline } : {}),
    ...(parsed.durationAmount ? { durationAmount: parsed.durationAmount, durationUnit: 'minute' as const } : {}),
    dueDatetime: parsed.dueDatetime,
    dueString: parsed.dueString,
    recurrence: parsed.recurrence,
    recurrenceMode: parsed.recurrenceMode,
    ...(parsed.reminders.length ? { reminders: parsed.reminders } : {}),
    labelNames: parsed.labelNames,
    labelIds: parsed.labelIds ?? defaults.labelIds
  }
}

export function useTaskCreation(): (
  parsed: ParsedQuickAdd,
  defaults?: QuickAddDefaults,
  options?: CreationOptions
) => Promise<Task | null> {
  const createTask = useAppStore((state) => state.createTask)

  return useCallback(
    async (parsed, defaults = {}, options = {}) => {
      if (!parsed.content.trim()) return null
      return createTask(buildInput(parsed, defaults, options), defaults.attachments)
    },
    [createTask]
  )
}

/** Several tasks from pasted lines, in one undo step (plan E40f). */
export function useTasksCreation(): (
  parsedList: ParsedQuickAdd[],
  defaults?: QuickAddDefaults,
  options?: CreationOptions
) => Promise<Task[] | null> {
  const createTasks = useAppStore((state) => state.createTasks)

  return useCallback(
    async (parsedList, defaults = {}, options = {}) => {
      const inputs: CreateTaskInput[] = []
      for (const parsed of parsedList) {
        if (!parsed.content.trim()) continue
        inputs.push(buildInput(parsed, defaults, options))
      }
      // "One per line" beside a card: share the gap up to the next sibling.
      // Inputs redirected to another project or section keep their normal order.
      const first = defaults.childOrder
      if (first !== undefined) {
        const positioned = inputs.filter((input) => input.childOrder !== undefined)
        let end = first + positioned.length
        for (const task of useAppStore.getState().tasks) {
          if (task.isCompleted || task.parentId !== (options.parentId ?? null)) continue
          if (task.projectId !== (defaults.projectId ?? null) || task.sectionId !== (defaults.sectionId ?? null)) continue
          if (task.childOrder > first && task.childOrder < end) end = task.childOrder
        }
        positioned.forEach((input, i) => {
          input.childOrder = first + (end - first) * i / positioned.length
        })
      }
      return inputs.length > 0 ? createTasks(inputs) : null
    },
    [createTasks]
  )
}
