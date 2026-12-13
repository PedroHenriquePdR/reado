import { parseInline } from '@shared/markdown'
import { extractProjects } from '@shared/parser'
import { normalizeText } from '@shared/text'
import type { Label, Project, Section } from '@shared/types'

/**
 * Pickers of "Adicionar tarefa" (plan E20a): typing `#`, `/`, `@` or `%` at
 * the start of a word opens a list to search and choose, with "Criar …"
 * when nothing has that name, as in the original.
 */
export type TriggerSigil = '#' | '/' | '@' | '%'

export interface Trigger {
  sigil: TriggerSigil
  /** What was typed after the sigil. */
  query: string
  /** Where the token starts (the sigil) and ends (the cursor). */
  start: number
  end: number
}

export type TriggerOption = { kind: 'existing'; name: string } | { kind: 'create'; name: string }

/** The trigger the cursor is in, when it is at the start of a word and has no space. */
export function activeTrigger(value: string, caret: number): Trigger | null {
  let start = caret
  while (start > 0 && !/\s/.test(value[start - 1])) start -= 1
  const token = value.slice(start, caret)
  const sigil = token[0] === '№' ? '#' : token[0]
  if (sigil !== '#' && sigil !== '/' && sigil !== '@' && sigil !== '%') return null
  // The cursor must be at the end of the token (typing it).
  if (caret < value.length && !/\s/.test(value[caret])) return null
  const query = token.slice(1)
  if (token[0] === '№' && /^\p{N}+$/u.test(query)) return null
  if (/["#№@%/]/.test(query)) return null
  let formatted = false
  parseInline(value, (from, to) => {
    if (start >= from && start < to) formatted = true
  })
  return formatted ? null : { sigil, query, start, end: caret }
}

interface TriggerContext {
  projects: Project[]
  sections: Section[]
  labels: Label[]
}

/** The project typed before the trigger ("#Trabalho /Re…"), by name. */
function projectBefore(before: string, projects: Project[]): Project | undefined {
  const { projectName } = extractProjects(before, projects)
  if (!projectName) return undefined
  const name = normalizeText(projectName)
  return projects.find((project) => normalizeText(project.name) === name)
}

/**
 * What the picker lists: names containing the query (no accents, any case),
 * then "Criar <query>" when nothing has exactly that name. Sections come from
 * the project typed before them or, without one, the view's project.
 */
export function triggerOptions(
  trigger: Trigger,
  before: string,
  context: TriggerContext,
  defaultProjectId: string | null = null
): TriggerOption[] {
  let names: string[]
  if (trigger.sigil === '#') {
    names = context.projects.map((project) => project.name)
  } else if (trigger.sigil === '/') {
    const projectId = projectBefore(before, context.projects)?.id ?? defaultProjectId
    if (!projectId) return []
    names = context.sections.filter((section) => section.projectId === projectId).map((section) => section.name)
  } else {
    names = context.labels.map((label) => label.name)
  }
  const query = normalizeText(trigger.query)
  const options: TriggerOption[] = names
    .filter((name) => normalizeText(name).includes(query))
    .map((name) => ({ kind: 'existing', name }))
  if (query && !names.some((name) => normalizeText(name) === query)) {
    options.push({ kind: 'create', name: trigger.query })
  }
  return options
}

/** The text with the chosen name in place of the token, and where the cursor goes. */
export function applyTriggerChoice(
  value: string,
  trigger: Trigger,
  name: string,
  projects: readonly Pick<Project, 'name'>[] = []
): { value: string; caret: number } {
  // "%" is "@" for the parser too; write the usual form.
  const sigil = trigger.sigil === '%' ? '@' : trigger.sigil
  const prefix = normalizeText(name) + ' '
  const ambiguous = sigil === '#' && projects.some((project) => normalizeText(project.name).startsWith(prefix))
  const token = ambiguous || /\s/.test(name) ? `${sigil}"${name}"` : `${sigil}${name}`
  const after = value.slice(trigger.end)
  const spacer = after.startsWith(' ') ? '' : ' '
  const next = `${value.slice(0, trigger.start)}${token}${spacer}${after}`
  return { value: next, caret: trigger.start + token.length + 1 }
}
