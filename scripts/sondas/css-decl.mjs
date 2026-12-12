// Read-only: CSS rules on the open Todoist (port 9333) that declare a property.
//   node scripts/sondas/css-decl.mjs <property name>
import { chromium } from '@playwright/test'
const [needle] = process.argv.slice(2)
const browser = await chromium.connectOverCDP('http://127.0.0.1:9333')
const page = browser.contexts().flatMap((c) => c.pages()).find((p) => p.url().includes('todoist'))
const found = await page.evaluate((w) => {
  const out = []
  const walk = (list) => { for (const r of list) { if (r.cssRules && !r.selectorText) walk(r.cssRules); else if (r.cssText && r.cssText.includes(w)) out.push(r.cssText) } }
  for (const s of document.styleSheets) { try { walk(s.cssRules) } catch {} }
  return out
}, needle)
console.log(found.filter((t) => t.includes(needle + ':')).map((t) => t.slice(0, 400)).join('\n'))
await browser.close()
