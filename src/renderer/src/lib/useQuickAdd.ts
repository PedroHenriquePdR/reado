import { useCallback, useLayoutEffect, useMemo, useState } from 'react'
import type { NewReminder } from '@shared/api'
import { parseQuickAdd, type ParsedQuickAdd, type QuickDue } from '@shared/parser'
import type { DueChange } from '../components/DueDatePicker'
import { distinctReminders, mergePastedLine } from './taskText'
import { applyQuickDue } from './quickAddInsert'
import { normalizeText } from '@shared/text'
import type { Priority, Project, Section } from '@shared/types'
import { useAppStore, type QuickAddDefaults } from '../store/appStore'

interface Destination {
  projectId: string | null
  sectionId: string | null
  projectName?: string
}

/** The parser resolves identical names in array order. Keep the chosen ID
 * first for as long as its token remains, even during a store refresh. */
function preferred<T extends { id: string }>(items: T[], chosen: T | undefined): T[] {
  return chosen ? [chosen, ...items.filter(item => item.id !== chosen.id)] : items
}

export interface QuickAddState {
  hasChoices: boolean
  chooseProject: (destination: Destination) => void
  choosePriority: (priority: Priority) => void
  chooseToken: (kind: '#' | '/', id: string) => void
  chooseLabelToken: (id: string | null, name: string) => void
  toggleLabel: (id: string | null, name: string, selected: boolean) => void
  labelIds: string[]
  missingLabels: { id: string; name: string }[]
  labelNames: string[]
  destination: { projectId: string | null; sectionId: string | null }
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

  const labels = useAppStore(state => state.labels)
  const [typedProject, setTypedProject] = useState<Project>()
  const [typedSection, setTypedSection] = useState<Section>()
  const [destination, setDestination] = useState<Destination & { replaces: string | null; section: string | null }>()
  const [priority, setPriority] = useState<{ value: Priority; replaces: Priority | null }>()
  const [labelChoices, setLabelChoices] = useState<Map<string, {
    id: string | null; name: string; selected: boolean; token?: boolean
  }>>(new Map())
  const orderedProjects = useMemo(() => preferred(projects, typedProject), [projects, typedProject])
  const orderedSections = useMemo(() => preferred(sections, typedSection), [sections, typedSection])
  const [duration, setDuration] = useState<{
    amount: number | null
    replaces: string | null
  }>()

  const parse = useCallback(
    (text: string, choice?: QuickDue, defaultDueDate?: string | null, reminderBase?: ParsedQuickAdd, now = reference) =>
      parseQuickAdd(text, {
        now,
        selectedDue: choice,
        fixedProject,
        defaultDueDate,
        // Pasted lines without a schedule inherit the whole base through mergePastedLine.
        defaultDueDatetime: defaultDueDate ? defaults.dueDatetime : undefined,
        baseDate: reminderBase?.dueDate,
        reminderBase,
        projects: orderedProjects,
        sections: orderedSections,
        defaultProjectName: reminderBase?.projectName,
        chosenProject: !reminderBase && destination ? {
          id: destination.projectId, name: destination.projectName, replaces: destination.replaces
        } : undefined,
        defaultProjectId: reminderBase ? (reminderBase.projectId ?? (reminderBase.projectName ||
          reminderBase.destinationSelected ? null : defaults.projectId ?? null))
          : destination ? destination.projectId : defaults.projectId ?? null,
        parseDates: smartDates && !datesOff,
        dateFormat,
        nextWeekDay,
        weekendStartDay,
        startOfWeek
      }),
    [reference, orderedProjects, orderedSections, destination, defaults.projectId, defaults.dueDatetime, fixedProject, smartDates, datesOff, dateFormat, nextWeekDay, weekendStartDay, startOfWeek]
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
  const base = alarms.length || timed.reminders.length > 1
    ? { ...timed, reminders: distinctReminders([...timed.reminders, ...alarms]) } : timed
  useLayoutEffect(() => {
    if (typedProject && detected.projectId !== typedProject.id) setTypedProject(undefined)
    if (typedSection && detected.sectionId !== typedSection.id) setTypedSection(undefined)
  }, [typedProject, typedSection, detected.projectId, detected.sectionId])

  const useChoice = destination && (destination.replaces === base.projectName || !base.projectName)
  const ownSection = useChoice && base.sectionName && (destination.section !== base.sectionName || typedSection)
  const projectId = useChoice ? destination.projectId : base.projectId
  const sectionId = useChoice && !ownSection ? destination.sectionId : base.sectionId
  const projectName = useChoice
    ? destination.projectName ?? projects.find(p => p.id === projectId)?.name ?? null : base.projectName
  const sectionName = useChoice && !ownSection
    ? sections.find(item => item.id === sectionId)?.name ?? null : base.sectionName

  // An explicit @ suggestion follows the label ID while its token remains.
  // Editing away the token also clears any override tied to that text.
  useLayoutEffect(() => {
    const current = new Set(base.labelNames.map(normalizeText))
    const stale = [...labelChoices].filter(([key, item]) => item.token && !current.has(key))
    if (!stale.length) return
    const next = new Map(labelChoices)
    for (const [key] of stale) next.delete(key)
    setLabelChoices(next)
  }, [base.labelNames, labelChoices])

  const ids = new Set(defaults.labelIds)
  const names = new Map(base.labelNames.map(name => [normalizeText(name), name]))
  for (const [key, item] of labelChoices) {
    names.delete(key)
    if (item.id) {
      if (item.selected) ids.add(item.id)
      else ids.delete(item.id)
    } else if (item.selected) names.set(key, item.name)
  }
  const selectedLabels = labels.filter(item => ids.has(item.id) || names.has(normalizeText(item.name)))
  const known = new Set(selectedLabels.map(item => normalizeText(item.name)))
  const missingLabels = [...ids].filter(id => !labels.some(item => item.id === id)).map(id => ({
    id, name: [...labelChoices.values()].find(item => item.id === id)?.name ?? ''
  }))
  const parsed: ParsedQuickAdd = {
    ...base, projectId, projectName, sectionId, sectionName,
    ...(useChoice && { destinationSelected: true }),
    priority: priority && (!base.priority || base.priority === priority.replaces) ? priority.value : base.priority,
    labelNames: [...names.values()],
    ...(labelChoices.size > 0 && { labelIds: [...ids] })
  }
  const target = useChoice || projectName ? projectId : defaults.projectId ?? null
  const section = useChoice || sectionName || target !== defaults.projectId ? sectionId : defaults.sectionId ?? null
  const project = target ? projects.find(item => item.id === target) : undefined

  return {
    hasChoices: Boolean(destination || priority || labelChoices.size),
    chooseProject: item => {
      setTypedSection(undefined)
      setDestination({ ...item, replaces: base.projectName, section: base.sectionName })
    },
    choosePriority: value => setPriority({ value, replaces: base.priority }),
    chooseToken: (kind, id) => {
      if (kind === '#') {
        setTypedProject(projects.find(item => item.id === id))
        setDestination(undefined)
        setTypedSection(undefined)
      } else setTypedSection(sections.find(item => item.id === id))
    },
    destination: { projectId: target, sectionId: section },
    labelIds: [...selectedLabels.map(item => item.id), ...missingLabels.map(item => item.id)],
    missingLabels,
    labelNames: parsed.labelNames.filter(name => !known.has(normalizeText(name))),
    chooseLabelToken: (id, name) => {
      setLabelChoices(old => new Map(old).set(normalizeText(name), { id, name, selected: true, token: true }))
    },
    toggleLabel: (id, name, selected) => {
      setLabelChoices(old => {
        const next = new Map(old)
        const key = name ? normalizeText(name) : 'missing:' + id
        let token = false
        for (const [alias, choice] of old) {
          if (alias !== key && (!id || choice.id !== id)) continue
          if (choice.token) {
            next.set(alias, { ...choice, selected })
            token = true
          } else next.delete(alias)
        }
        if (!token) next.set(key, {
          id, name, selected,
          token: !selected && !defaults.labelIds?.includes(id ?? '') && base.labelNames.some(text => normalizeText(text) === key)
        })
        return next
      })
    },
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
      setTypedProject(undefined)
      setTypedSection(undefined)
      setPriority(undefined)
      setDestination(undefined)
      setLabelChoices(new Map())
      setDescription(null)
      setAlarms([])
      setDuration(undefined)
      setSelection(undefined)
      setDatesOff(false)
    }
  }
}
