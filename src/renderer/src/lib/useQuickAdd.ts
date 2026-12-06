import { useCallback, useMemo, useState } from 'react'
import { parseQuickAdd, type ParsedQuickAdd } from '@shared/parser'
import type { Project } from '@shared/types'
import { useAppStore, type QuickAddDefaults } from '../store/appStore'

export interface QuickAddState {
  value: string
  setValue: (value: string) => void
  /** Description typed in its own field (plan E20b); null = field closed. */
  description: string | null
  setDescription: (value: string | null) => void
  /** The date was given back to the title for this task (plan E20h). */
  datesOff: boolean
  keepDatesInTitle: () => void
  parsed: ParsedQuickAdd
  /** Reads another text with the same context (pasted lines, plan E40f). */
  parseText: (text: string) => ParsedQuickAdd
  /** Where the task goes: the project typed, or the default of the view. */
  project: Project | undefined
  reset: () => void
}

/**
 * The state of one "Adicionar tarefa" field, shared by the quick add dialog,
 * the quick add window and the inline composer (they were three copies).
 */
export function useQuickAdd(defaults: QuickAddDefaults = {}): QuickAddState {
  const projects = useAppStore((state) => state.projects)
  const sections = useAppStore((state) => state.sections)
  const smartDates = useAppStore((state) => state.settings.smartDateRecognition)
  // Date preferences (plan E50a/b).
  const dateFormat = useAppStore((state) => state.settings.dateFormat)
  const nextWeekDay = useAppStore((state) => state.settings.nextWeekDay)
  const weekendStartDay = useAppStore((state) => state.settings.weekendStartDay)
  const startOfWeek = useAppStore((state) => state.settings.startOfWeek)
  // A reado://quick-add link may come filled in (plan E28b).
  const [value, setRawValue] = useState(defaults.content ?? '')
  const [description, setDescription] = useState<string | null>(defaults.description ?? null)
  const [datesOff, setDatesOff] = useState(false)

  const parseText = useCallback(
    (text: string) =>
      parseQuickAdd(text, {
        projects,
        sections,
        defaultProjectId: defaults.projectId ?? null,
        parseDates: smartDates && !datesOff,
        dateFormat,
        nextWeekDay,
        weekendStartDay,
        startOfWeek
      }),
    [projects, sections, defaults.projectId, smartDates, datesOff, dateFormat, nextWeekDay, weekendStartDay, startOfWeek]
  )
  const parsed = useMemo(() => parseText(value), [parseText, value])
  const project = parsed.projectId
    ? projects.find((item) => item.id === parsed.projectId)
    : defaults.projectId
      ? projects.find((item) => item.id === defaults.projectId)
      : undefined

  return {
    value,
    setValue: (next) => {
      setRawValue(next)
      // An empty field starts over: dates are read again.
      if (!next.trim()) setDatesOff(false)
    },
    description,
    setDescription,
    datesOff,
    keepDatesInTitle: () => setDatesOff(true),
    parsed,
    parseText,
    project,
    reset: () => {
      setRawValue('')
      setDescription(null)
      setDatesOff(false)
    }
  }
}
