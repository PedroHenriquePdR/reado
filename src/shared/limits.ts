/**
 * Text limits (plan E47b, decision 23), in one place for zod, the UI and
 * the import. The ReaDo keeps its limits where they are larger than the
 * original's (nothing saved becomes invalid) and raises the smaller ones.
 */
export const LIMITS = {
  /** The original: 500; the ReaDo keeps 2,000. */
  taskContent: 2_000,
  /** The original: 16,383; the ReaDo keeps 20,000. */
  taskDescription: 20_000,
  projectDescription: 20_000,
  /** Project, section, label, filter and template names (the original: 60–120). */
  name: 200,
  filterQuery: 1_024,
  comment: 15_000,
  commentSearch: 200,
  /** The original: 100 (was 50 here). */
  labelsPerTask: 100,
  /** Maximum number of ids in one IPC mutation, including bulk actions. */
  bulkIds: 10_000,
  historyPayload: 64 * 1024 * 1024,
  attachments: 5,
  /** "Copiar como texto": a name and its description. */
  copyText: 25_000
} as const

/** The counter shows from this share of the limit on. */
const COUNTER_FROM = 0.9

/** "1800/2000" near the limit, null before it. */
export function limitCounter(length: number, limit: number): { text: string; over: boolean } | null {
  if (length < Math.ceil(limit * COUNTER_FROM)) return null
  return { text: `${length}/${limit}`, over: length > limit }
}

/**
 * A paste into a title, as the original: what goes past the limit leaves
 * the title for the description. The selection is replaced.
 */
export function splitPastedTitle(input: {
  value: string
  start: number
  end: number
  pasted: string
  limit: number
}): { title: string; overflow: string } {
  const result = input.value.slice(0, input.start) + input.pasted + input.value.slice(input.end)
  if (result.length <= input.limit) return { title: result, overflow: '' }
  // Keep a user-perceived character intact even at a UTF-16 boundary
  // inside a surrogate pair, an accent or a joined emoji.
  const segments = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(result)
  const cut = segments.containing(input.limit)?.index ?? input.limit
  return { title: result.slice(0, cut), overflow: result.slice(cut) }
}
