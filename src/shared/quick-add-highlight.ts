/**
 * Where the recognized parts are in what was typed, for the quick add's
 * highlight as the original's (plan E82). The parser removes them as it
 * goes, so the words left in the title are matched in order and the rest
 * are the parts; neighbours become one range. When the title does not match
 * word for word (a rewrite), nothing is highlighted.
 */
export function tokenRanges(input: string, content: string): Array<[number, number]> {
  const left = content.split(/\s+/).filter(Boolean)
  const ranges: Array<[number, number]> = []
  let next = 0
  for (const match of input.matchAll(/\S+/g)) {
    const start = match.index ?? 0
    const end = start + match[0].length
    if (next < left.length && match[0] === left[next]) {
      next += 1
      continue
    }
    const last = ranges[ranges.length - 1]
    if (last && /^\s*$/.test(input.slice(last[1], start))) last[1] = end
    else ranges.push([start, end])
  }
  return next === left.length ? ranges : []
}
