import { useCallback } from 'react'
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

export function useTaskCreation(): (
  parsed: ParsedQuickAdd,
  defaults?: QuickAddDefaults,
  options?: CreationOptions
) => Promise<Task | null> {
  const createTask = useAppStore((state) => state.createTask)
  const createProject = useAppStore((state) => state.createProject)
  const notify = useAppStore((state) => state.notify)
  const createSection = useAppStore((state) => state.createSection)

  return useCallback(
    async (parsed, defaults = {}, options = {}) => {
      if (!parsed.content.trim()) return null

      let projectId = parsed.projectId ?? defaults.projectId ?? null
      if (!parsed.projectId && parsed.projectName) {
        const project = await createProject({ name: parsed.projectName })
        if (project) projectId = project.id
      }

      // "/Seção" (plan E20a): found in the target project, or created there.
      let sectionId: string | null =
        projectId === (defaults.projectId ?? null) ? (defaults.sectionId ?? null) : null
      if (parsed.sectionId) {
        sectionId = parsed.sectionId
      } else if (parsed.sectionName && projectId) {
        const section = await createSection({ projectId, name: parsed.sectionName })
        if (section) sectionId = section.id
      }

      const task = await createTask({
        content: parsed.content,
        ...(options.description?.trim() ? { description: options.description.trim() } : {}),
        projectId,
        // "#Outro" sends the task elsewhere: the view's section stays behind (E32.2).
        sectionId,
        parentId: options.parentId ?? null,
        ...(options.childOrder !== undefined ? { childOrder: options.childOrder } : {}),
        priority: parsed.priority ?? defaults.priority ?? undefined,
        dueDate: parsed.dueDate ?? defaults.dueDate ?? null,
        dueDatetime: parsed.dueDatetime,
        dueString: parsed.dueString,
        recurrence: parsed.recurrence,
        recurrenceMode: parsed.recurrenceMode,
        labelNames: parsed.labelNames,
        labelIds: defaults.labelIds
      })
      // Reminders typed with "!" (plan E20c).
      if (task) {
        for (const reminder of parsed.reminders) {
          const result = await window.rea.reminders.create({ taskId: task.id, ...reminder })
          if (!result.ok) notify(result.error)
        }
      }
      return task
    },
    [createTask, createProject, createSection, notify]
  )
}
