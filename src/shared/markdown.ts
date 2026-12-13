/**
 * Markdown of task titles, descriptions and comments (plan E19d), parsed
 * into plain data: the renderer's RichText turns it into React elements, so
 * no HTML string is ever produced or inserted. What is not recognized stays
 * text, character for character.
 *
 * - inline (task title): bold, italic, strike, code and links;
 * - blocks (description, comments): the above plus headings (H1, H2),
 *   quotes, bulleted and numbered lists and code blocks.
 * Links only for http, https and mailto; an image becomes a link.
 */

export type InlineNode =
  | { type: 'text'; text: string }
  | { type: 'break' }
  | { type: 'bold' | 'italic' | 'strike'; children: InlineNode[] }
  | { type: 'code'; text: string }
  | { type: 'link'; href: string; children: InlineNode[] }

export type BlockNode =
  | { type: 'paragraph'; children: InlineNode[] }
  | { type: 'heading'; level: 1 | 2; children: InlineNode[] }
  | { type: 'quote'; children: InlineNode[] }
  | { type: 'list'; ordered: boolean; items: InlineNode[][] }
  | { type: 'codeBlock'; text: string }

/** The URL when its scheme is allowed (http, https, mailto), else null. */
export function safeUrl(raw: string): string | null {
  const url = raw.trim()
  return /^(https?:\/\/|mailto:)/i.test(url) && !/\s/.test(url) ? url : null
}

const WORD = /[\p{L}\p{N}]/u
const LINK = /^\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))*)\)/
const IMAGE = /^!\[([^\]]*)\]\(((?:[^()\s]|\([^()\s]*\))*)\)/
const AUTOLINK = /^https?:\/\/[^\s<>()]*[^\s<>().,;:!?'"]/

function push(nodes: InlineNode[], node: InlineNode): void {
  const last = nodes[nodes.length - 1]
  if (node.type === 'text' && last?.type === 'text') last.text += node.text
  else nodes.push(node)
}

/** Where a `marker` closing a span starting at `from` is, or -1. */
function closing(text: string, marker: string, from: number, single: boolean): number {
  let index = text.indexOf(marker, from)
  while (index !== -1) {
    const before = text[index - 1]
    const after = text[index + marker.length]
    const ok = index > from && before !== ' ' && (!single || !after || !WORD.test(after))
    if (ok) return index
    index = text.indexOf(marker, index + 1)
  }
  return -1
}

/** Optionally report top-level source ranges so the quick-add parser can
 * leave explicit formatting intact. Inner marks stay inside their parent. */
export function parseInline(
  text: string, onFormat?: (from: number, to: number) => void,
  autolink: boolean | ((from: number, to: number) => void) = true
): InlineNode[] {
  const nodes: InlineNode[] = []
  let index = 0
  while (index < text.length) {
    const rest = text.slice(index)
    const previous = text[index - 1]
    const atWordStart = !previous || !WORD.test(previous)
    const char = text[index]

    if (char === '`') {
      const end = text.indexOf('`', index + 1)
      if (end > index + 1) {
        nodes.push({ type: 'code', text: text.slice(index + 1, end) })
        onFormat?.(index, end + 1)
        index = end + 1
        continue
      }
    }

    const image = IMAGE.exec(rest)
    if (image) {
      const href = safeUrl(image[2])
      push(nodes, href ? { type: 'link', href, children: [{ type: 'text', text: image[1] || href }] } : { type: 'text', text: image[0] })
      if (href) onFormat?.(index, index + image[0].length)
      index += image[0].length
      continue
    }

    const link = LINK.exec(rest)
    if (link) {
      const href = safeUrl(link[2])
      push(nodes, href ? { type: 'link', href, children: parseInline(link[1], undefined, false) } : { type: 'text', text: link[0] })
      if (href) onFormat?.(index, index + link[0].length)
      index += link[0].length
      continue
    }

    const double = rest.startsWith('**') ? '**' : rest.startsWith('~~') ? '~~' : null
    if (double && text[index + 2] && text[index + 2] !== ' ') {
      const end = closing(text, double, index + 2, false)
      if (end !== -1) {
        nodes.push({ type: double === '**' ? 'bold' : 'strike', children: parseInline(text.slice(index + 2, end), undefined, Boolean(autolink)) })
        onFormat?.(index, end + 2)
        index = end + 2
        continue
      }
    }

    // An asterisk can mark part of a word. Keep snake_case and arithmetic intact.
    const insideWord = char === '*' && /\p{L}/u.test(previous ?? '')
    if ((char === '*' || char === '_') && previous !== char && (atWordStart || insideWord) &&
        text[index + 1] && text[index + 1] !== ' ' && text[index + 1] !== char) {
      const end = closing(text, char, index + 1, char === '_')
      if (end !== -1) {
        nodes.push({ type: 'italic', children: parseInline(text.slice(index + 1, end), undefined, Boolean(autolink)) })
        onFormat?.(index, end + 1)
        index = end + 1
        continue
      }
    }

    if (autolink && atWordStart) {
      const auto = AUTOLINK.exec(rest)
      if (auto) {
        nodes.push({ type: 'link', href: auto[0], children: [{ type: 'text', text: auto[0] }] })
        if (typeof autolink === 'function') autolink(index, index + auto[0].length)
        index += auto[0].length
        continue
      }
    }

    push(nodes, { type: 'text', text: char })
    index += 1
  }
  return nodes
}

/** Inline nodes of several lines, joined by line breaks. */
function lines(texts: string[]): InlineNode[] {
  const nodes: InlineNode[] = []
  texts.forEach((line, position) => {
    if (position > 0) nodes.push({ type: 'break' })
    for (const node of parseInline(line)) push(nodes, node)
  })
  return nodes
}

export function parseBlocks(text: string): BlockNode[] {
  const blocks: BlockNode[] = []
  const all = text.replace(/\r\n?/g, '\n').split('\n')
  let paragraph: string[] = []
  const flush = (): void => {
    if (paragraph.length > 0) blocks.push({ type: 'paragraph', children: lines(paragraph) })
    paragraph = []
  }

  for (let index = 0; index < all.length; index += 1) {
    const line = all[index]
    if (line.trim().startsWith('```')) {
      flush()
      const code: string[] = []
      index += 1
      while (index < all.length && !all[index].trim().startsWith('```')) {
        code.push(all[index])
        index += 1
      }
      blocks.push({ type: 'codeBlock', text: code.join('\n') })
      continue
    }
    const heading = /^(#{1,2})\s+(.*)$/.exec(line)
    if (heading) {
      flush()
      blocks.push({ type: 'heading', level: heading[1].length as 1 | 2, children: parseInline(heading[2]) })
      continue
    }
    if (/^>\s?/.test(line)) {
      flush()
      const quoted: string[] = []
      while (index < all.length && /^>\s?/.test(all[index])) {
        quoted.push(all[index].replace(/^>\s?/, ''))
        index += 1
      }
      index -= 1
      blocks.push({ type: 'quote', children: lines(quoted) })
      continue
    }
    const bullet = /^\s*[-*+]\s+/
    const numbered = /^\s*\d+[.)]\s+/
    if (bullet.test(line) || numbered.test(line)) {
      flush()
      const ordered = numbered.test(line)
      const marker = ordered ? numbered : bullet
      const items: InlineNode[][] = []
      while (index < all.length && marker.test(all[index])) {
        items.push(parseInline(all[index].replace(marker, '')))
        index += 1
      }
      index -= 1
      blocks.push({ type: 'list', ordered, items })
      continue
    }
    if (line.trim() === '') {
      flush()
      continue
    }
    paragraph.push(line)
  }
  flush()
  return blocks
}
