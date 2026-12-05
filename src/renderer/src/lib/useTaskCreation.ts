import { useCallback } from 'react'
import type { ParsedQuickAdd } from '@shared/parser'
import type { Task } from '@shared/types'
import { useAppStore, type QuickAddDefaults } from '../store/appStore'

interface CreationOptions {
  parentId?: string | null
  /** Position among the siblings ("Adicionar acima/abaixo"). */
  childOrder?: number
}

export function useTaskCreation(): (
  parsed: ParsedQuickAdd,
  defaults?: QuickAddDefaults,
  options?: CreationOptions
) => Promise<Task | null> {
  const createTask = useAppStore((state) => state.createTask)
  const createProject = useAppStore((state) => state.createProject)

  return useCallback(
    async (parsed, defaults = {}, options = {}) => {
      if (!parsed.content.trim()) return null

      let projectId = parsed.projectId ?? defaults.projectId ?? null
      if (!parsed.projectId && parsed.projectName) {
        const project = await createProject({ name: parsed.projectName })
        if (project) projectId = project.id
      }

      return createTask({
        content: parsed.content,
        projectId,
        // "#Outro" sends the task elsewhere: the view's section stays behind (E32.2).
        sectionId: projectId === (defaults.projectId ?? null) ? (defaults.sectionId ?? null) : null,
        parentId: options.parentId ?? null,
        ...(options.childOrder !== undefined ? { childOrder: options.childOrder } : {}),
        priority: parsed.priority ?? defaults.priority ?? undefined,
        dueDate: parsed.dueDate ?? defaults.dueDate ?? null,
        dueDatetime: parsed.dueDatetime,
        dueString: parsed.dueString,
        recurrence: parsed.recurrence,
        labelNames: parsed.labelNames,
        labelIds: defaults.labelIds
      })
    },
    [createTask, createProject]
  )
}
