import { Schema, type Mark, type MarkSpec, type Node } from 'prosemirror-model'
import { parseInline, type InlineNode } from '@shared/markdown'

export const blockFormats = ['h1', 'h2', 'quote', 'bullet', 'ordered'] as const
export type BlockFormat = typeof blockFormats[number]
export type LineKind = BlockFormat | 'text' | 'literal'

/** Source boundaries keep adjacent marks separate and nested marks in their original order. */
function inlineMark(tag: string, extra: MarkSpec = {}): MarkSpec {
  return {
    attrs: { source: { default: -1 }, depth: { default: 0 } },
    toDOM: () => [tag, 0],
    parseDOM: [{ tag }],
    ...extra
  }
}

// One node per source line, even for an empty line. Rendering a link in
// the editor must never create a navigation or a request for its target.
export const richSchema = new Schema({
  nodes: {
    doc: { content: 'line+' },
    line: {
      content: 'text*',
      whitespace: 'pre',
      attrs: { kind: { default: 'text' }, prefix: { default: '' }, separator: { default: '\n' } },
      toDOM: node => ['div', {
        'data-line': node.attrs.kind,
        'data-counter': node.attrs.kind === 'ordered' ? node.attrs.prefix.trim() : null
      }, 0],
      parseDOM: [{ tag: 'div' }]
    },
    text: {}
  },
  marks: {
    link: inlineMark('span', {
      attrs: { source: { default: -1 }, depth: { default: 0 }, href: {}, kind: { default: 'link' } },
      inclusive: false,
      toDOM: () => ['span', { 'data-mark': 'link' }, 0],
      parseDOM: []
    }),
    bold: inlineMark('strong'),
    italic: inlineMark('em', {
      attrs: { source: { default: -1 }, depth: { default: 0 }, marker: { default: '_' } }
    }),
    strike: inlineMark('s'),
    code: inlineMark('code', { code: true, excludes: 'bold italic strike code' })
  }
})

function delimiters(mark: Mark): [string, string] {
  switch (mark.type.name) {
    case 'bold': return ['**', '**']
    case 'italic': return [mark.attrs.marker, mark.attrs.marker]
    case 'strike': return ['~~', '~~']
    case 'code': return ['`', '`']
    case 'link':
      if (mark.attrs.kind === 'auto') return ['', '']
      return [mark.attrs.kind === 'image' ? '![' : '[', '](' + mark.attrs.href + ')']
    default: throw new Error(mark.type.name)
  }
}

function readInline(line: string): Node[] {
  const content: Node[] = []
  let at = 0
  const append = (value: string, marks: Mark[]): void => {
    if (value) content.push(richSchema.text(value, marks))
    at += value.length
  }
  const visit = (nodes: InlineNode[], marks: Mark[]): void => {
    for (const node of nodes) {
      if (node.type === 'text') {
        append(node.text, marks)
        continue
      }
      if (node.type === 'break') continue
      const attrs = { source: at, depth: marks.length }
      const type = richSchema.marks[node.type]
      const mark = node.type === 'italic' ? type.create({ ...attrs, marker: line[at] })
        : node.type === 'link' ? type.create({
          ...attrs, href: node.href,
          kind: line[at] === '!' ? 'image' : line[at] === '[' ? 'link' : 'auto'
        }) : type.create(attrs)
      const [left, right] = delimiters(mark)
      at += left.length
      if (node.type === 'code') append(node.text, [...marks, mark])
      else visit(node.children, [...marks, mark])
      at += right.length
    }
  }
  visit(parseInline(line), [])
  return content
}

interface Segment {
  raw: number
  pos: number
  length: number
}

function writeLine(line: Node, add: (text: string, pos?: number) => void): void {
  add(line.attrs.prefix)
  if (!line.childCount) add('', 0)
  let previous: Mark[] = []
  const transition = (next: Mark[]): void => {
    let same = 0
    while (same < previous.length && same < next.length && previous[same].eq(next[same])) same++
    for (let j = previous.length - 1; j >= same; j--) add(delimiters(previous[j])[1])
    for (let j = same; j < next.length; j++) add(delimiters(next[j])[0])
    previous = next
  }
  line.forEach((node, offset, index) => {
    const marks = [...node.marks].sort((a, b) => a.attrs.depth - b.attrs.depth)
    const before = line.maybeChild(index - 1)
    const after = line.maybeChild(index + 1)
    for (const [i, mark] of marks.entries()) {
      if (mark.attrs.kind === 'auto' &&
          (mark.isInSet(before?.marks ?? []) || mark.isInSet(after?.marks ?? []))) {
        // Emphasis on part of a URL must never become part of its target.
        marks[i] = mark.type.create({ ...mark.attrs, kind: 'link' })
      }
      if (mark.type.name === 'italic' && !mark.isInSet(before?.marks ?? []) && !mark.isInSet(after?.marks ?? [])) {
        const midWord = /\p{L}$/u.test(before?.text ?? '') || /^\p{L}/u.test(after?.text ?? '')
        const nested = marks.slice(0, i).some(outer =>
          !outer.isInSet(before?.marks ?? []) && !outer.isInSet(after?.marks ?? []))
        // Use * within a word, but avoid *** when nested inside bold.
        if (midWord && !nested) marks[i] = mark.type.create({ ...mark.attrs, marker: '*' })
        else if (nested && marks[i - 1]?.type.name === 'bold' && mark.attrs.source === -1) {
          marks[i] = mark.type.create({ ...mark.attrs, marker: '_' })
        }
      }
    }
    const text = node.text ?? ''
    const leading = text.length - text.trimStart().length
    const end = Math.max(leading, text.trimEnd().length)
    // Markdown emphasis cannot start or end with a space. The editor
    // retains the mark so typing the next word can continue the style.
    const keep = (mark: Mark, sibling: number): boolean =>
      mark.type.name === 'link' || mark.type.name === 'code' ||
      Boolean(mark.isInSet(line.maybeChild(sibling)?.marks ?? []))
    if (leading) {
      transition(marks.filter(mark => keep(mark, index - 1) && (leading < text.length || keep(mark, index + 1))))
      add(text.slice(0, leading), offset)
    }
    if (end > leading) {
      transition(marks)
      add(text.slice(leading, end), offset + leading)
    }
    if (end < text.length) {
      transition(marks.filter(mark => keep(mark, index + 1)))
      add(text.slice(end), offset + end)
    }
  })
  transition([])
}

/** Block markers belong to the line, not to the first word. */
function lineStart(value: string): { kind: LineKind; prefix: string } {
  const match = /^(#{1,2}\s+|>\s?|\s*[-*+]\s+|\s*\d+[.)]\s+)/.exec(value)
  const prefix = match?.[0] ?? ''
  const kind = !prefix ? 'text' : prefix.startsWith('##') ? 'h2'
    : prefix.startsWith('#') ? 'h1' : prefix.startsWith('>') ? 'quote'
    : /\d/.test(prefix) ? 'ordered' : 'bullet'
  return { kind, prefix }
}

export function richDocument(source: string, blocks: boolean): Node {
  const parts = source.split(/(\r\n?|\n)/)
  const lines: Node[] = []
  let fenced = false
  for (let i = 0; i < parts.length; i += 2) {
    const value = parts[i]
    const boundary = blocks && value.trimStart().startsWith('```')
    const literal = boundary || fenced
    if (boundary) fenced = !fenced
    const { kind, prefix } = blocks && !literal ? lineStart(value) : { kind: literal ? 'literal' : 'text', prefix: '' }
    const attrs = { kind, prefix, separator: parts[i - 1] ?? '\n' }
    const body = value.slice(prefix.length)
    const plain = (): Node => richSchema.node('line', attrs, body ? richSchema.text(body) : undefined)
    if (literal || !body) {
      lines.push(plain())
      continue
    }
    // Do not normalize syntax the reader can display but cannot reconstruct
    // exactly (e.g. a Markdown image with no alternate text).
    const line = richSchema.node('line', attrs, readInline(body))
    let check = ''
    writeLine(line, value => { check += value })
    lines.push(check === value ? line : plain())
  }
  return richSchema.node('doc', null, lines)
}

export interface MarkdownSource {
  text: string
  toEditor: (offset: number) => number
  toMarkdown: (position: number, side?: -1 | 1) => number
}

/** Both offsets count UTF-16 units. Positions skip line boundaries in the
 * document and markup (including URLs) in the source. */
export function markdownSource(doc: Node): MarkdownSource {
  let text = ''
  const segments: Segment[] = []
  doc.forEach((line, offset, index) => {
    if (index) text += line.attrs.separator
    writeLine(line, (value, pos) => {
      if (pos !== undefined) segments.push({ raw: text.length, pos: offset + 1 + pos, length: value.length })
      text += value
    })
  })
  const last = segments[segments.length - 1]
  return {
    text,
    toEditor(offset) {
      for (const item of segments) {
        if (offset <= item.raw + item.length) return item.pos + Math.max(0, offset - item.raw)
      }
      return last.pos + last.length
    },
    toMarkdown(position, side = 1) {
      for (const item of segments) {
        if (position <= item.pos) return item.raw
        if (position < item.pos + item.length || (side < 0 && position === item.pos + item.length)) {
          return item.raw + position - item.pos
        }
      }
      return last.raw + last.length
    }
  }
}
