import { useCallback, useMemo, useState } from 'react'
import type { NewReminder } from '@shared/api'
import { parseQuickAdd, type ParsedQuickAdd, type QuickDue } from '@shared/parser'
import type { DueChange } from '../components/DueDatePicker'
import { distinctReminders, mergePastedLine } from './taskText'
import { applyQuickDue } from './quickAddInsert'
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
  alarms: NewReminder[]
  setAlarms: (items: NewReminder[]) => void
  selectedDue?: QuickDue
  pickedDate: boolean
  fixedProject: boolean
  applyDue: (change: DueChange) => void
  parsed: ParsedQuickAdd
  /** Reads another text with the same context (pasted lines, plan E40f). */
  parseLine: (text: string, receivedAt: Date) => ParsedQuickAdd
  /** Where the task goes: the project typed, or the default of the view. */
  project: Project | undefined
  reset: () => void
}

/**
 * The state of one "Adicionar tarefa" field, shared by the quick add dialog,
 * the quick add window and the inline composer (they were three copies).
 */
export function useQuickAdd(defaults: QuickAddDefaults = {}, fixedProject = false): QuickAddState {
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
  // A relative instant such as !15m belongs to the title preview. Resolving
  // its expressions again after a paste confirmation must use the same clock.
  const reference = useMemo(() => new Date(), [value])
  const [description, setDescription] = useState<string | null>(defaults.description ?? null)
  const [datesOff, setDatesOff] = useState(false)
  const [alarms, setAlarms] = useState<NewReminder[]>([])
  const [selection, setSelection] = useState<{ due: QuickDue; replaces: string | null }>()

  const [duration, setDuration] = useState<{
    amount: number | null
    replaces: string | null
  }>()

  const parse = useCallback(
    (text: string, choice?: QuickDue, defaultDueDate?: string | null, reminderBase?: QuickDue, now = reference) =>
      parseQuickAdd(text, {
        now,
        selectedDue: choice,
        fixedProject,
        defaultDueDate,
        // Pasted lines without a schedule inherit the whole base through mergePastedLine.
        defaultDueDatetime: defaultDueDate ? defaults.dueDatetime : undefined,
        baseDate: reminderBase?.dueDate,
        reminderBase,
        projects,
        sections,
        defaultProjectId: defaults.projectId ?? null,
        parseDates: smartDates && !datesOff,
        dateFormat,
        nextWeekDay,
        weekendStartDay,
        startOfWeek
      }),
    [reference, projects, sections, defaults.projectId, defaults.dueDatetime, fixedProject, smartDates, datesOff, dateFormat, nextWeekDay, weekendStartDay, startOfWeek]
  )
  // A pasted line can carry its own schedule. Only the base title takes the picker choice.
  const detected = useMemo(() => parse(value, undefined, defaults.dueDate), [parse, value, defaults.dueDate])
  // An expression typed later takes precedence only while it is a date. For
  // example, the intermediate "2h" in "2h de leitura" must not erase a series.
  const selectedDue = !detected.dueString || detected.dueString === selection?.replaces ? selection?.due : undefined
  const scheduled = useMemo(
    () => selectedDue ? parse(value, selectedDue, defaults.dueDate) : detected,
    [detected, parse, value, selectedDue, defaults.dueDate]
  )
  // The picker can set minutes before a title or a date exists. A duration
  // subsequently typed into the title takes precedence on its own.
  const expression = detected.durationCleared ? 'clear' : detected.durationToken ?? null
  const timed = duration && (expression === null || expression === duration.replaces)
    ? { ...scheduled, durationAmount: duration.amount, durationCleared: duration.amount ? undefined : true as const }
    : scheduled
  const parsed = alarms.length || timed.reminders.length > 1
    ? { ...timed, reminders: distinctReminders([...timed.reminders, ...alarms]) } : timed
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
    keepDatesInTitle: () => {
      setSelection(undefined)
      setDatesOff(true)
    },
    alarms,
    setAlarms,
    selectedDue,
    fixedProject,
    pickedDate: Boolean(selectedDue || (parsed.dueDate && !parsed.dueString)),
    applyDue: (change) => {
      if (change.durationAmount !== undefined) {
        setDuration({ amount: change.durationAmount, replaces: expression })
      }
      if (change.dueDate !== undefined || change.dueDatetime !== undefined || change.recurrence !== undefined) {
        setSelection({ due: applyQuickDue(parsed, change), replaces: detected.dueString })
      }
    },
    parsed,
    parseLine: (text, receivedAt) => {
      const line = parse(text, undefined, undefined, parsed, receivedAt)
      // Re-evaluate the title's !09:15 or !30ma against this line's
      // date. A fixed instant selected from the picker stays fixed.
      if (line.dueDate && !line.reminders.length && (timed.reminders.length || timed.issues.includes('reminderNeedsTime'))) {
        const adjusted = parse(value, line)
        return mergePastedLine(line, {
          ...parsed, issues: adjusted.issues, reminders: [...adjusted.reminders, ...alarms]
        })
      }
      return mergePastedLine(line, parsed)
    },
    project,
    reset: () => {
      setRawValue('')
      setDescription(null)
      setAlarms([])
      setDuration(undefined)
      setSelection(undefined)
      setDatesOff(false)
    }
  }
}
