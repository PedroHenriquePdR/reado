import { closeHistory } from 'prosemirror-history'
import { TextSelection, type EditorState, type Transaction } from 'prosemirror-state'
import { parseInline, safeUrl } from '@shared/markdown'
import { isUncompletable, UNCOMPLETABLE_PREFIX } from '@shared/postpone'
import { blockFormats, markdownSource, richDocument, type BlockFormat } from './richMarkdown'

export { markdownSource, richDocument } from './richMarkdown'

export type FormatAction = 'bold' | 'italic' | 'strike' | 'code' | BlockFormat | 'link'
const isBlock = (action: FormatAction): action is BlockFormat => blockFormats.some(value => value === action)

type FormatKey = Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey' | 'isComposing'>
export function formatKey(event: FormatKey, blocks: boolean): FormatAction | null {
  if (event.isComposing || (!event.ctrlKey && !event.metaKey) || (event.altKey && event.shiftKey)) return null
  if (event.altKey) {
    return !blocks ? null : event.code === 'Digit1' ? 'h1' : event.code === 'Digit2' ? 'h2' : null
  }
  if (event.shiftKey) {
    if (event.code === 'KeyX') return 'strike'
    if (!blocks) return null
    if (event.code === 'KeyB') return 'quote'
    if (event.code === 'Digit7') return 'ordered'
    if (event.code === 'Digit8') return 'bullet'
    return null
  }
  switch (event.code) {
    case 'KeyB': return 'bold'
    case 'KeyI': return 'italic'
    case 'KeyE': return 'code'
    case 'KeyK': return 'link'
    default: return null
  }
}

const prefixes = { h1: '# ', h2: '## ', quote: '> ', bullet: '- ', ordered: '1. ' }

export function formatActive(state: EditorState, action: FormatAction): boolean {
  const { $from, from, to, empty } = state.selection
  if (isBlock(action)) return $from.parent.attrs.kind === action
  const type = state.schema.marks[action]
  if (empty) return Boolean(type.isInSet(state.storedMarks ?? $from.marks()))
  let found = false
  let mixed = false
  const title = state.doc.firstChild
  const protectedStart = title && title.attrs.kind === 'text' && isUncompletable(title.textContent)
    ? 1 + UNCOMPLETABLE_PREFIX.length : 1
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText || mixed) return
    const start = Math.max(pos, from, protectedStart) - pos
    if (!node.text?.slice(start, to - pos).trim()) return
    found = true
    if (!type.isInSet(node.marks)) mixed = true
  })
  return found && !mixed
}

function editBlocks(state: EditorState, action: BlockFormat): Transaction | null {
  const { from, to, $from, empty } = state.selection
  const lines: number[] = []
  if (empty) lines.push($from.before())
  else state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.isTextblock && pos + 1 < to) lines.push(pos)
    return false
  })
  if (!lines.length || lines.some(pos => state.doc.nodeAt(pos)?.attrs.kind === 'literal')) return null
  const clear = lines.every(pos => state.doc.nodeAt(pos)?.attrs.kind === action)
  const tr = closeHistory(state.tr)
  lines.forEach((pos, index) => {
    const attrs = state.doc.nodeAt(pos)?.attrs
    const prefix = action === 'ordered' ? (index + 1) + '. ' : prefixes[action]
    tr.setNodeMarkup(pos, undefined, {
      ...attrs, kind: clear ? 'text' : action, prefix: clear ? '' : prefix
    })
  })
  return tr
}

/** A format command is one local undo step. Leave whitespace and the
 * task's "* " prefix outside the marks, even on Select All. */
export function editFormat(state: EditorState, action: FormatAction, blocks: boolean): Transaction | null {
  if (action === 'link') return null
  if (isBlock(action)) return blocks ? editBlocks(state, action) : null
  const { from, to, empty, $from } = state.selection
  const type = state.schema.marks[action]
  const tr = closeHistory(state.tr)
  const remove = formatActive(state, action)
  if (empty) {
    if ($from.parent.attrs.kind === 'literal') return null
    if (remove) return tr.removeStoredMark(type)
    return tr.removeStoredMark(state.schema.marks.code).addStoredMark(type.create())
  }
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isTextblock || node.attrs.kind === 'literal') return false
    const start = pos + 1
    const value = node.textContent
    const skip = !blocks && !pos && isUncompletable(value) ? UNCOMPLETABLE_PREFIX.length : 0
    const left = Math.max(from - start, skip)
    const selected = value.slice(left, Math.min(to - start, value.length))
    const trimmed = selected.trim()
    if (!trimmed) return false
    const a = start + left + selected.indexOf(trimmed)
    const b = a + trimmed.length
    if (remove) tr.removeMark(a, b, type)
    else {
      if (action === 'code' && trimmed.includes('`')) return false
      // A URL may not have a link mark yet when it has just been typed.
      // Protect its target before emphasis can introduce delimiters in it.
      if (/https?:\/\//i.test(value)) {
        const { link, code } = state.schema.marks
        parseInline(value, undefined, (left, right) => {
          const begin = start + left
          const end = start + right
          if (begin >= b || end <= a || state.doc.rangeHasMark(begin, end, link) ||
              state.doc.rangeHasMark(begin, end, code)) return
          tr.addMark(begin, end, link.create({ href: value.slice(left, right), depth: -1 }))
        })
      }
      tr.removeMark(a, b, state.schema.marks.code)
      tr.removeMark(a, b, type)
      tr.addMark(a, b, type.create())
    }
    return false
  })
  return tr.docChanged ? tr : null
}

/** Turn only the just-completed syntax into a visual mark. Existing
 * marks and the rest of the document retain their source delimiters. */
export function typedFormat(
  state: EditorState, from: number, to: number, input: string, blocks: boolean
): Transaction | null {
  if (!input || !/[*_~` )]$/.test(input)) return null
  const start = state.doc.resolve(from)
  if (!start.sameParent(state.doc.resolve(to)) || !start.parent.isTextblock || start.parent.attrs.kind === 'literal') return null
  // Already rendered marks carry hidden syntax, especially the URL of a
  // link. Parse that syntax when an outer pair of delimiters is closed.
  const prefix = start.parent.cut(0, start.parentOffset)
  const source = markdownSource(state.schema.node('doc', null, prefix))
  const skip = prefix.attrs.prefix.length
  const before = source.text.slice(skip) + input
  if (blocks && start.parent.attrs.kind === 'text' && /^(?:#{1,2}|[-+*>]|\d+[.)]) $/.test(before)) {
    const line = richDocument(before, true).firstChild!
    const tr = closeHistory(state.tr).delete(start.start(), to)
    tr.setNodeMarkup(start.before(), undefined, { ...line.attrs, separator: start.parent.attrs.separator })
    return tr.setSelection(TextSelection.create(tr.doc, start.start()))
  }
  if (input.endsWith(' ')) return null
  let left = -1
  parseInline(before, (a, b) => {
    if (b === before.length) left = a
  })
  if (left < 0 || left > before.length - input.length) return null
  const parsed = richDocument(before.slice(left), false).firstChild!
  if (!parsed.firstChild?.marks.length) return null
  const pos = start.start() + source.toEditor(skip + left) - 1
  if (pos > from) return null
  const tr = closeHistory(state.tr).replaceWith(pos, to, parsed.content)
  tr.setSelection(TextSelection.create(tr.doc, pos + parsed.content.size))
  return tr.setStoredMarks([])
}

export interface LinkSelection {
  from: number
  to: number
  text: string
  href: string
}

/** If the selection is inside one link, edit that link as a whole. */
export function linkAtSelection(state: EditorState): LinkSelection {
  const { from, to, $from } = state.selection
  const type = state.schema.marks.link
  const protect = from === 1 && to > 1 && $from.parent.attrs.kind === 'text' &&
    isUncompletable($from.parent.textContent)
  const begin = protect ? Math.min(to, from + UNCOMPLETABLE_PREFIX.length) : from
  const plain = { from: begin, to, text: state.doc.textBetween(begin, to, '\n'), href: '' }
  if (!$from.parent.isTextblock) return plain
  const parent = $from.parent
  const offset = begin - $from.start()
  const { node, index, offset: at } = offset === parent.content.size
    ? parent.childBefore(offset) : parent.childAfter(offset)
  const mark = node && type.isInSet(node.marks)
  if (!node || !mark) return plain
  let a = $from.start() + at
  let b = a + node.nodeSize
  for (let i = index - 1; i >= 0 && mark.isInSet(parent.child(i).marks); i--) a -= parent.child(i).nodeSize
  for (let i = index + 1; i < parent.childCount && mark.isInSet(parent.child(i).marks); i++) b += parent.child(i).nodeSize
  if (begin < a || to > b) return plain
  return { from: a, to: b, text: state.doc.textBetween(a, b), href: mark.attrs.href }
}

/** Require a link the Markdown reader can consume as one unit. */
export function validLink(text: string, address: string): boolean {
  const href = safeUrl(address)
  if (!href || !text.trim() || /[\]\r\n]/.test(text) || /\p{Cc}/u.test(address)) return false
  try {
    const url = new URL(href)
    if (url.protocol === 'mailto:' ? !url.pathname : !url.hostname) return false
  } catch {
    return false
  }
  const nodes = parseInline('[' + text + '](' + href + ')')
  return nodes.length === 1 && nodes[0].type === 'link' && nodes[0].href === href
}

export function applyLink(state: EditorState, text: string, address: string): Transaction | null {
  const target = linkAtSelection(state)
  const href = address.trim()
  if (!href && !target.href) return null
  if (href && !validLink(text, address)) return null
  const { from, to } = target
  const tr = closeHistory(state.tr)
  const type = state.schema.marks.link
  if (href && target.text !== text) tr.insertText(text, from, to)
  const end = href ? from + text.length : to
  tr.removeMark(from, end, type)
  if (href) {
    tr.addMark(from, end, type.create({ href, depth: -1 }))
  }
  return tr.setSelection(TextSelection.create(tr.doc, from, end))
}
