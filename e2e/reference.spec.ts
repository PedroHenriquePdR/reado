import { expect, test, type Locator, type Page } from '@playwright/test'
import { closeApp, launchApp, renderedFonts } from './helpers'

// Anonymous CSS measurements from D3. E145 covers the empty Inbox and Q.
// Exercise Search from the day summary, which stays visible across 750px.
const screens = [
  [600, 480, 536, 355], [680, 480, 616, 355], [751, 550, 650, 407],
  [1024, 768, 650, 450], [1440, 900, 650, 450], [1920, 1080, 650, 450]
] as const

async function font(page: Page, control: Locator, sample: string) {
  // The actual fallback depends on the system. Measure real glyphs in an
  // independent span that uses the shell's font stack and the title size.
  await page.evaluate(async text => {
    const el = document.createElement('span')
    el.dataset.referenceGlyphs = ''
    el.ariaHidden = 'true'
    el.textContent = text
    el.style.cssText = 'position:fixed;top:0;left:0;pointer-events:none;opacity:0'
    el.style.font = '700 26px/35px ' + getComputedStyle(document.body).fontFamily
    document.body.append(el)
    await document.fonts.ready
  }, sample)
  const reference = page.locator('[data-reference-glyphs]')
  try {
    const expected = await renderedFonts(page, reference)
    expect(expected.length).toBeGreaterThan(0)
    expect(await renderedFonts(page, control)).toEqual(expected)
    test.info().annotations.push({ type: 'Fonte efetiva', description: expected.join(', ') })
  } finally {
    await reference.evaluate(el => el.remove())
  }
}

for (const language of ['pt-BR', 'en'] as const) for (const theme of ['light', 'dark'] as const) {
  test('E166: Busca vazia e retorno à carga, seis janelas e quatro escalas em ' + language + ' ' + theme, async () => {
    const h = await launchApp(undefined, { language, keepStartPage: true })
    try {
      const { page } = h
      const pt = language === 'pt-BR'
      const dark = theme === 'dark'
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      await page.setViewportSize({ width: 1440, height: 900 })
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      const today = pt ? 'Hoje' : 'Today'
      const title = page.getByRole('heading', { level: 1 }).getByText(today, { exact: true })
      await expect(title).toHaveCSS('font-size', '26px')
      await expect(title).toHaveCSS('line-height', '35px')
      await expect(title).toHaveCSS('font-weight', '700')
      await font(page, title, today)

      const origin = page.getByRole('button', { name: /^(Carga do dia|Day workload)/ })
      const search = page.getByRole('dialog', { name: pt ? 'Buscar' : 'Search', exact: true })
      const input = search.getByRole('combobox')
      const cdp = await page.context().newCDPSession(page)
      try {
        for (const scale of [1, 1.25, 1.5, 2]) {
          await origin.focus()
          await page.keyboard.press('f')
          await expect(input).toBeFocused()
          await expect(input).toHaveValue('')
          await expect(input).toHaveCSS('font-size', '16px')
          await expect(search).toHaveCSS('border-radius', '10px')
          await expect(search.getByRole('option').first()).toBeVisible()
          for (const [width, height, w, lightHeight] of screens) {
            await cdp.send('Emulation.setDeviceMetricsOverride', {
              mobile: false, width, height, deviceScaleFactor: scale, screenWidth: width, screenHeight: height
            })
            const rect = await search.evaluate(async el => {
              await document.fonts.ready
              await new Promise<void>(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok())))
              const { x, y, width, height } = el.getBoundingClientRect()
              return { w: innerWidth, h: innerHeight, ratio: devicePixelRatio, x, y, width, height }
            })
            expect([rect.w, rect.h, rect.ratio]).toEqual([width, height, scale])
            // D3 rounded CSS sizes and device-pixel alignment can differ by one pixel.
            const target = [Math.round((width - w) / 2), Math.round(0.26 * height - 32), w,
              dark && lightHeight === 450 ? 452 : lightHeight]
            for (const [i, value] of [rect.x, rect.y, rect.width, rect.height].entries()) {
              expect(Math.abs(value - target[i])).toBeLessThanOrEqual(1)
            }
            await expect(input).toBeFocused()
            await expect(input).toBeInViewport({ ratio: 1 })
          }
          await page.keyboard.press('Tab')
          await expect(input).toBeFocused()
          await page.keyboard.press('Escape')
          await expect(search).toBeHidden()
          await expect(origin).toBeFocused()
        }
      } finally {
        await cdp.detach()
      }
      // Q has an intentional, keyboard-reachable disabled submit control.
      const add = pt ? 'Adicionar tarefa' : 'Add task'
      const quick = page.getByRole('dialog', { name: add, exact: true })
      await page.keyboard.press('q')
      const field = quick.getByRole('textbox', { name: add, exact: true })
      const button = (name: string) => quick.getByRole('button', { name, exact: true })
      await expect(field).toBeFocused()
      await expect(button(add)).toBeDisabled()
      for (const item of [button(pt ? 'Cancelar' : 'Cancel'), button(add), button(pt ? 'Ações da tarefa' : 'Task actions'), field]) {
        await page.keyboard.press('Tab')
        await expect(item).toBeFocused()
      }
      await page.keyboard.press('Escape')
      await expect(origin).toBeFocused()
    } finally {
      await closeApp(h)
    }
  })
}
