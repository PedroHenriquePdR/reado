import { useCallback } from 'react'
import type { CreateTaskInput } from '@shared/api'
import type { ParsedQuickAdd } from '@shared/parser'
import { normalizeText } from '@shared/text'
import type { Task } from '@shared/types'
import { useAppStore, type QuickAddDefaults } from '../store/appStore'

interface CreationOptions {
  parentId?: string | null
  /** Position among the siblings ("Adicionar acima/abaixo"). */
  childOrder?: number
  /** From the description field of quick add (plan E20b). */
  description?: string
}


/** Projects and sections created while building several inputs, by name. */
type Created = Map<string, string>

/**
 * Turns what quick add understood into the input of a new task, creating a
 * project typed with "#Novo" and a section typed with "/Nova" when needed
 * (each once, when several lines share it).
 */
function useInputBuilder(): (
  parsed: ParsedQuickAdd,
  defaults: QuickAddDefaults,
  options: CreationOptions,
  created?: Created
) => Promise<CreateTaskInput> {
  const createProject = useAppStore((state) => state.createProject)
  const createSection = useAppStore((state) => state.createSection)

  return useCallback(
    async (parsed, defaults, options, created = new Map()) => {
      let projectId = parsed.projectId ?? defaults.projectId ?? null
      if (!parsed.projectId && parsed.projectName) {
        const key = `project:${normalizeText(parsed.projectName)}`
        let id = created.get(key)
        if (!id) {
          const project = await createProject({ name: parsed.projectName })
          if (project) created.set(key, (id = project.id))
        }
        if (id) projectId = id
      }

      // "/Seção" (plan E20a): found in the target project, or created there.
      // "#Outro" sends the task elsewhere: the view's section stays behind (E32.2).
      let sectionId: string | null =
        projectId === (defaults.projectId ?? null) ? (defaults.sectionId ?? null) : null
      if (parsed.sectionId) {
        sectionId = parsed.sectionId
      } else if (parsed.sectionName && projectId) {
        const key = `section:${projectId}:${normalizeText(parsed.sectionName)}`
        let id = created.get(key)
        if (!id) {
          const section = await createSection({ projectId, name: parsed.sectionName })
          if (section) created.set(key, (id = section.id))
        }
        if (id) sectionId = id
      }

      // An explicit #project or /section can move this line out of the card's column.
      const sameColumn = projectId === (defaults.projectId ?? null) && sectionId === (defaults.sectionId ?? null)
      const childOrder = defaults.childOrder === undefined || sameColumn ? options.childOrder : undefined

      return {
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
        labelNames: parsed.labelNames,
        labelIds: defaults.labelIds
      }
    },
    [createProject, createSection]
  )
}

export function useTaskCreation(): (
  parsed: ParsedQuickAdd,
  defaults?: QuickAddDefaults,
  options?: CreationOptions
) => Promise<Task | null> {
  const createTask = useAppStore((state) => state.createTask)
  const notify = useAppStore((state) => state.notify)
  const buildInput = useInputBuilder()

  return useCallback(
    async (parsed, defaults = {}, options = {}) => {
      if (!parsed.content.trim()) return null
      const task = await createTask(await buildInput(parsed, defaults, options), defaults.attachments)
      // Reminders typed with "!" (plan E20c).
      if (task) {
        for (const reminder of parsed.reminders) {
          const result = await window.rea.reminders.create({ taskId: task.id, ...reminder })
          if (!result.ok) notify(result.error)
        }
      }
      return task
    },
    [createTask, buildInput, notify]
  )
}

/** Several tasks from pasted lines, in one undo step (plan E40f). */
export function useTasksCreation(): (
  parsedList: ParsedQuickAdd[],
  defaults?: QuickAddDefaults,
  options?: CreationOptions
) => Promise<Task[] | null> {
  const createTasks = useAppStore((state) => state.createTasks)
  const buildInput = useInputBuilder()

  return useCallback(
    async (parsedList, defaults = {}, options = {}) => {
      const created: Created = new Map()
      const inputs: CreateTaskInput[] = []
      for (const parsed of parsedList) {
        if (parsed.content.trim()) inputs.push(await buildInput(parsed, defaults, options, created))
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
    [createTasks, buildInput]
  )
}
