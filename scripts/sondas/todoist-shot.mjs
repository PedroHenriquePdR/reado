// Read-only look at the installed Todoist: it opens a COPY of the profile with
// the DevTools port 9333 and runs the steps in order. Usage (see README.md):
//   node scripts/sondas/todoist-shot.mjs <todoist binary> <profile copy> <output prefix> [steps...]
// Outputs (screenshots, dumps, CSS) carry account data: write them outside the
// repository and delete them after reading the numbers.
import { spawn } from 'node:child_process'
import { chromium } from '@playwright/test'
const [bin, profile, out, ...keys] = process.argv.slice(2)
const child = spawn(bin, [`--user-data-dir=${profile}`, '--remote-debugging-port=9333', '--no-sandbox'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let browser
for (let i = 0; i < 40 && !browser; i++) {
  await sleep(500)
  browser = await chromium.connectOverCDP('http://127.0.0.1:9333').catch(() => undefined)
}
if (!browser) { console.log('sem CDP'); child.kill(); process.exit(1) }
await sleep(6000)
const pages = browser.contexts().flatMap((c) => c.pages())
console.log('páginas', pages.map((p) => p.url()))
const page = pages.find((p) => p.url().includes('todoist')) ?? pages[0]
await page.setViewportSize({ width: 1440, height: 900 }).catch(() => {})
await sleep(1500)
await page.screenshot({ path: `${out}-0.png` })
let n = 1
// The copy is signed in to the real account: these keys create, complete,
// delete or undo there. Only opening, reading and closing is allowed.
const REFUSED = /^(Enter|Delete|Backspace|e|z|[1-4]|(Control|Shift|Alt|Meta)\+(?!F10$).+)$/
let current = ''
try {
for (const key of keys) {
  current = key
  if (key.startsWith('wait')) { await sleep(Number(key.slice(4))); continue }
  if (key.startsWith('css:')) {
    // css:<word> -> ${out}-css-N.txt (rules whose selector contains the word)
    const word = key.slice(4).toLowerCase()
    const fs = await import('node:fs')
    const rules = await page.evaluate((w) => {
      const found = []
      const walk = (list) => { for (const r of list) { if (r.cssRules && !r.selectorText) walk(r.cssRules); else if (r.selectorText && r.selectorText.toLowerCase().includes(w)) found.push(r.cssText) } }
      for (const sheet of document.styleSheets) { try { walk(sheet.cssRules) } catch {} }
      return found
    }, word)
    fs.writeFileSync(`${out}-css-${n++}.txt`, rules.join('\n'))
    continue
  }
  if (key.startsWith('dump:')) {
    // dump:<css selector>  -> ${out}-dump-N.json (structure and computed styles only)
    const selector = key.slice(5)
    const fs = await import('node:fs')
    const fn = fs.readFileSync(new URL('./dom-measure.js', import.meta.url), 'utf8')
    const data = await page.evaluate(`(${fn})(${JSON.stringify(selector)})`)
    fs.writeFileSync(`${out}-dump-${n++}.json`, JSON.stringify(data, null, 1))
    continue
  }
  if (key.startsWith('nth:')) {
    const [, text, index] = key.split(':')
    await page.getByText(text, { exact: true }).nth(Number(index)).click()
    await sleep(1000)
    await page.screenshot({ path: `${out}-${n++}.png` })
    continue
  }
  if (key.startsWith('type:')) {
    // Types text without pressing Enter (nothing is created).
    await page.keyboard.type(key.slice(5), { delay: 40 })
    await sleep(1200)
    await page.screenshot({ path: `${out}-${n++}.png` })
    continue
  }
  if (key.startsWith('field:')) {
    // A field by its placeholder or value (a combobox input).
    await page.locator(`input[value="${key.slice(6)}"], [placeholder="${key.slice(6)}"]`).first().click()
    await sleep(1000)
    await page.screenshot({ path: `${out}-${n++}.png` })
    continue
  }
  if (key.startsWith('click:')) {
    await page.getByText(key.slice(6), { exact: false }).first().click()
    await sleep(1200)
    await page.screenshot({ path: `${out}-${n++}.png` })
    continue
  }
  if (key.startsWith('hover:')) {
    await page.getByText(key.slice(6), { exact: true }).first().hover()
    await sleep(800)
    await page.screenshot({ path: `${out}-${n++}.png` })
    continue
  }
  if (key.startsWith('aria:')) {
    // A button by its aria-label (index after a second colon).
    const [, label, index = '0'] = key.split(':')
    await page.locator(`[aria-label="${label}"]`).nth(Number(index)).click()
    await sleep(1200)
    await page.screenshot({ path: `${out}-${n++}.png` })
    continue
  }
  if (key.startsWith('rclick:')) {
    // Right click on a text: opens a context menu, chooses nothing.
    await page.getByText(key.slice(7), { exact: true }).first().click({ button: 'right' })
    await sleep(1000)
    await page.screenshot({ path: `${out}-${n++}.png` })
    continue
  }
  if (key.startsWith('move:')) {
    // Only moves the pointer (hover), no click.
    const [, x, y] = key.split(':')
    await page.mouse.move(Number(x), Number(y))
    await sleep(900)
    await page.screenshot({ path: `${out}-${n++}.png` })
    continue
  }
  if (key.startsWith('xy:')) {
    const [, x, y] = key.split(':')
    await page.mouse.click(Number(x), Number(y))
    await sleep(1200)
    await page.screenshot({ path: `${out}-${n++}.png` })
    continue
  }
  if (key.startsWith('labels')) {
    const labels = await page.$$eval('[aria-label]', (els) => [...new Set(els.map((e) => e.getAttribute('aria-label')))])
    console.log('aria-labels:', labels.slice(0, 120).join(' | '))
    continue
  }
  if (key.startsWith('wheel')) {
    await page.mouse.move(1160, 500)
    await page.mouse.wheel(0, Number(key.slice(5)))
    await sleep(800)
    await page.screenshot({ path: `${out}-${n++}.png` })
    continue
  }
  if (REFUSED.test(key)) { console.log(`tecla recusada (muda a conta): ${key}`); process.exitCode = 1; break }
  await page.keyboard.press(key)
  await sleep(1200)
  await page.screenshot({ path: `${out}-${n++}.png` })
}
} catch (error) {
  console.log(`passo que falhou: ${current}: ${error.message}`)
  process.exitCode = 1
} finally {
  await browser.close().catch(() => {})
  child.kill()
}
