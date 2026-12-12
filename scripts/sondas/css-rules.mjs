// Read-only: CSS rules from the page's loaded stylesheets whose selector matches a word.
// Needs a Todoist already open by todoist-shot.mjs (DevTools port 9333).
//   node scripts/sondas/css-rules.mjs <word> <output file>
import { chromium } from '@playwright/test'
const [word, out] = process.argv.slice(2)
const browser = await chromium.connectOverCDP('http://127.0.0.1:9333')
const page = browser.contexts().flatMap((c) => c.pages()).find((p) => p.url().includes('todoist'))
const rules = await page.evaluate((w) => {
  const found = []
  const walk = (list) => {
    for (const r of list) {
      if (r.cssRules && !r.selectorText) walk(r.cssRules)
      else if (r.selectorText && r.selectorText.toLowerCase().includes(w)) found.push(r.cssText)
    }
  }
  for (const sheet of document.styleSheets) { try { walk(sheet.cssRules) } catch {} }
  return found
}, word)
const fs = await import('node:fs')
fs.writeFileSync(out, rules.join('\n'))
console.log(rules.length)
await browser.close()
