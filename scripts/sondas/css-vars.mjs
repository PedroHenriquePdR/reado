// Read-only: values of CSS custom properties on the open Todoist (port 9333),
// and the width each one resolves to.
//   node scripts/sondas/css-vars.mjs --some-var --other-var
import { chromium } from '@playwright/test'
const names = process.argv.slice(2)
const browser = await chromium.connectOverCDP('http://127.0.0.1:9333')
const page = browser.contexts().flatMap((c) => c.pages()).find((p) => p.url().includes('todoist'))
const values = await page.evaluate((list) => {
  const probe = document.createElement('div'); document.body.appendChild(probe)
  const out = {}
  for (const n of list) { probe.style.width = `var(${n})`; out[n] = getComputedStyle(document.documentElement).getPropertyValue(n).trim() + '  => ' + getComputedStyle(probe).width }
  probe.remove(); return out
}, names)
console.log(JSON.stringify(values, null, 1))
await browser.close()
