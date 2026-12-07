import { LIMITS } from './limits'
import type { NavigationTarget } from './types'

/**
 * The reado:// links (plan E28b), as the original's todoist:// ones: views,
 * items by id, search, preferences and a quick add that may come filled in,
 * as its "openquickadd" (content, description, date and priority). Pure:
 * the main process acts on the result; anything else is null.
 */
export type DeepLink =
  | { kind: 'navigate'; target: DeepLinkTarget }
  | { kind: 'search'; query: string }
  | { kind: 'preferences' }
  | { kind: 'quickAdd'; prefill: QuickAddPrefill | null }

/** Navigation, plus a section (shown inside its project). */
export type DeepLinkTarget = NavigationTarget | { type: 'section'; id: string }

export interface QuickAddPrefill {
  content?: string
  description?: string
  priority?: 1 | 2 | 3 | 4
}

const VIEWS = ['inbox', 'today', 'upcoming', 'productivity', 'completed', 'archive', 'activity'] as const
const BY_ID = ['task', 'project', 'section', 'label', 'filter'] as const
/** Ids are UUIDs or the original's numbers: letters, digits, - and _. */
const ID = /^[\w-]{1,100}$/

export function parseDeepLink(url: string): DeepLink | null {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  if (parsed.protocol !== 'reado:') return null
  const host = parsed.hostname
  const rest = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''))
  const query = parsed.searchParams

  // A URL's host is lowercase, so "Filtros e Etiquetas" is filters-labels (E59).
  if (host === 'filters-labels') return rest ? null : { kind: 'navigate', target: { type: 'filtersLabels' } }
  if ((VIEWS as readonly string[]).includes(host)) {
    if (host === 'activity' && rest) return ID.test(rest) ? { kind: 'navigate', target: { type: 'activity', projectId: rest } } : null
    return rest ? null : { kind: 'navigate', target: { type: host as (typeof VIEWS)[number] } }
  }
  if ((BY_ID as readonly string[]).includes(host)) {
    return ID.test(rest) ? { kind: 'navigate', target: { type: host as (typeof BY_ID)[number], id: rest } } : null
  }
  if (host === 'search') {
    const text = query.get('query')?.trim()
    return text ? { kind: 'search', query: text.slice(0, LIMITS.name) } : null
  }
  if (host === 'preferences') return { kind: 'preferences' }
  if (host === 'quick-add' || host === 'add') {
    const prefill: QuickAddPrefill = {}
    // The date goes into the text, so the quick add reads it as typed.
    const content = [query.get('content'), query.get('date')].map((part) => part?.trim()).filter(Boolean).join(' ')
    if (content) prefill.content = content.slice(0, LIMITS.taskContent)
    const description = query.get('description')?.trim()
    if (description) prefill.description = description.slice(0, LIMITS.taskDescription)
    const priority = Number(query.get('priority'))
    if (priority === 1 || priority === 2 || priority === 3 || priority === 4) prefill.priority = priority
    return { kind: 'quickAdd', prefill: Object.keys(prefill).length > 0 ? prefill : null }
  }
  return null
}
