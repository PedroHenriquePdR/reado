import { destinationNames, projectPaths } from './moveTargets'
import { parseInline } from '@shared/markdown'
import { extractProjects, omitDestination } from '@shared/parser'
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

export interface TriggerOption {
  kind: 'existing' | 'create'
  name: string
  id?: string
  inbox?: boolean
  display?: string
  context?: string | null
  depth?: number
}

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
  inbox?: string
  selectedProjectId?: string | null
  /** The actual choice in the editor overrides any earlier project token. */
  explicitProject?: boolean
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
  const query = normalizeText(trigger.query)
  const matches = (name: string) => normalizeText(name).includes(query)
  let options: TriggerOption[]
  if (trigger.sigil === '#') {
    options = projectPaths(context.projects).filter(item => matches(item.path)).map(({ node, depth, name, parent }) => ({
      kind: 'existing', name: node.name, id: node.id, depth, display: name, context: parent
    }))
    if (context.inbox && matches(context.inbox)) {
      const inbox: TriggerOption = { kind: 'existing', name: context.inbox, inbox: true }
      // A match in the middle of the Inbox label must not take the
      // highlight from a project starting with the query.
      if (normalizeText(context.inbox).startsWith(query) || !options.some(item => normalizeText(item.name).startsWith(query))) {
        options.unshift(inbox)
      } else options.push(inbox)
    }
  } else if (trigger.sigil === '/') {
    const typed = projectBefore(before, context.projects)
    const preferred = context.projects.find(item => item.id === context.selectedProjectId)
    const project = typed && preferred && normalizeText(typed.name) === normalizeText(preferred.name)
      ? preferred : typed
    const projectId = context.explicitProject ? context.selectedProjectId : project?.id ?? defaultProjectId
    if (!projectId) return []
    const sections = context.sections.filter(item => item.projectId === projectId)
    const names = destinationNames(sections)
    options = sections.filter(item => matches(item.name)).map(item => ({
      kind: 'existing', id: item.id, name: item.name, display: names.get(item.id)
    }))
  } else {
    options = context.labels.filter(label => matches(label.name)).map(({ name, id }) => ({ kind: 'existing', name, id }))
  }
  if (query && !options.some(item => normalizeText(item.name) === query)) {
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
  // A longer project name may appear in another window after the choice.
  const protect = sigil === '#'
  const bare = /^[\p{L}\p{N}-]+$/u.test(name) && (sigil === '@' || /\p{L}/u.test(name))
  const token = protect || !bare ? sigil + '"' + name.replaceAll('"', '""') + '"' : sigil + name
  const clean = (part: string) => sigil === '@' ? part : omitDestination(part, sigil, projects)
  const prefix = clean(value.slice(0, trigger.start))
  const before = prefix.trimEnd() ? prefix.trimEnd() + ' ' : ''
  const after = clean(value.slice(trigger.end)).trimStart()
  return { value: before + token + ' ' + after, caret: before.length + token.length + 1 }
}
