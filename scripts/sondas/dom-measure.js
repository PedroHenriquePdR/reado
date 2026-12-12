// Runs in the page: a subtree as data (roles, text, box, computed styles), no code copied.
(rootSelector) => {
  const roots = [...document.querySelectorAll(rootSelector)]
  const props = ['fontSize', 'fontWeight', 'lineHeight', 'color', 'backgroundColor', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'marginTop', 'marginBottom', 'borderRadius', 'borderTopWidth', 'borderTopColor', 'gap', 'boxShadow', 'width', 'height']
  const walk = (el, depth) => {
    if (depth > 30) return null
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden') return null
    const r = el.getBoundingClientRect()
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).filter(Boolean).join(' ')
    const node = {
      tag: el.tagName.toLowerCase(),
      role: el.getAttribute('role') || undefined,
      label: el.getAttribute('aria-label') || undefined,
      text: own.slice(0, 80) || undefined,
      box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
      style: Object.fromEntries(props.map((p) => [p, cs[p]]))
    }
    const kids = [...el.children].map((c) => walk(c, depth + 1)).filter(Boolean)
    if (kids.length) node.children = kids
    return node
  }
  return roots.map((r) => walk(r, 0))
}
