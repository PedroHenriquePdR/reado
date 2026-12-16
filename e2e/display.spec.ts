import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, launchApp, renderedFonts, runBackupImport } from './helpers'

const windows = [[600, 480], [680, 480], [751, 550], [1024, 768], [1440, 900], [1920, 1080]]
const projects = { list: 'Leituras', board: 'Notas', table: 'Roteiro', calendar: 'Encontros' }
const scales = [1, 1.25, 1.5, 2]
const rect = (target: Locator) => target.evaluate(el => {
  const { x, y, width, height } = el.getBoundingClientRect()
  return { x, y, width, height }
})

function fixture() {
  const profile = createProfile()
  const file = join(profile, 'escala.json')
  const data = new BackupBuilder().setting('language', 'pt-BR')
  for (const style of ['list', 'board', 'table', 'calendar'] as const) {
    data.project(style, projects[style], { view_style: style })
      .task('a-' + style, 'Revisar orçamento', { project_id: style, due_date: '2026-12-16' })
  }
  writeFileSync(file, data.toJSON())
  runBackupImport(profile, file)
  return launchApp(profile)
}

async function screen(
  page: Page,
  cdp: CDPSession,
  width: number,
  height: number,
  scale: number,
  theme: 'light' | 'dark'
) {
  // setViewportSize on its own resets the pixel ratio to one.
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    mobile: false, width, height, deviceScaleFactor: scale, screenWidth: width, screenHeight: height
  })
  await page.evaluate(() => new Promise<void>(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
  expect(await page.evaluate(() => [
    window.innerWidth, window.innerHeight, window.devicePixelRatio,
    document.documentElement.scrollWidth,
    document.querySelector('main[data-region="view"]')!.getBoundingClientRect().x
  ])).toEqual([width, height, scale, width, width > 750 ? 280 : 0])
}

async function pixels(cdp: CDPSession, scale: number, x: number, y: number) {
  // Measure one actual screen region. A CSS measurement alone cannot
  // tell a 125% screenshot from a resampled image. No file is written.
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png', clip: { x: Math.floor(x), y: Math.floor(y), width: 128, height: 32, scale: 1 }
  })
  const png = Buffer.from(data, 'base64')
  expect(png.toString('ascii', 12, 16)).toBe('IHDR')
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([128 * scale, 32 * scale])
}

for (const scheme of ['light', 'dark'] as const) {
  for (const family of ['Noto Sans', 'Liberation Sans', 'DejaVu Sans']) {
    test('E145: Entrada e Adição rápida em seis janelas e quatro escalas, ' + scheme + ', ' + family, async () => {
      const h = await fixture()
      try {
        const { page } = h
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
        const cdp = await page.context().newCDPSession(page)
        const main = page.getByRole('main')
        const heading = main.getByRole('heading', { name: 'Sua caixa de entrada está vazia' })
        const paragraph = heading.locator('..').locator('p')
        const add = main.getByRole('button', { name: 'Adicionar tarefa', exact: true })
        const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
        const title = dialog.getByRole('textbox', { name: 'Adicionar tarefa', exact: true })
        await page.evaluate(font => {
          document.body.style.fontFamily = '"' + font + '", sans-serif'
          const sample = document.createElement('span')
          sample.textContent = 'Orçamento'
          sample.dataset.fontReference = ''
          sample.style.cssText = 'position:fixed;top:0;left:0;pointer-events:none;font-weight:400;opacity:0'
          sample.style.fontFamily = '"' + font + '", sans-serif'
          document.body.append(sample)
        }, family)
        await expect(heading).toBeVisible()
        const reference = await renderedFonts(page, page.locator('[data-font-reference]'))
        expect(reference.length).toBeGreaterThan(0)
        // A missing local face must be reported as its actual fallback.
        test.info().annotations.push({ type: 'Fonte efetiva', description: reference.join(', ') })
        for (const scale of scales) {
          for (const [width, height] of windows) {
            await test.step(width + ' × ' + height + ' a ' + scale * 100 + '%', async () => {
              await screen(page, cdp, width, height, scale, scheme)
              await expect(paragraph).toHaveCSS('color', scheme === 'dark' ? 'rgb(204, 204, 204)' : 'rgb(102, 102, 102)')
              await expect(paragraph).toHaveCSS('line-height', '21px')
              expect((await rect(heading)).height).toBe(23)
              expect((await rect(paragraph)).width).toBe(280)
              if (width === 1440) expect(await renderedFonts(page, paragraph)).toEqual(reference)
              await add.blur()
              await add.focus()
              await expect(add).toBeInViewport({ ratio: 1 })
              const control = await rect(add)
              expect(control.height).toBe(32)
              await pixels(cdp, scale, control.x, control.y)
              await page.keyboard.press('Enter')
              await expect(title).toBeFocused()
              await expect(dialog).toBeInViewport({ ratio: 1 })
              const area = await rect(dialog)
              expect(Math.abs(area.width - Math.min(width - 64, 580))).toBeLessThanOrEqual(1)
              expect(Math.abs(area.height - 66)).toBeLessThanOrEqual(1)
              await expect(title).toHaveCSS('font-size', '16px')
              await expect(title).toHaveCSS('line-height', '23px')
              if (width === 1440) {
                await page.keyboard.insertText('Orçamento')
                await expect(title).toHaveText('Orçamento')
                expect(await renderedFonts(page, title)).toEqual(reference)
                await title.clear()
                await expect(title).toHaveText('')
              }
              await page.keyboard.press('Escape')
              await expect(dialog).toHaveCount(0)
              await expect(add).toBeFocused()
            })
          }
        }
      } finally {
        await closeApp(h)
      }
    })
  }
}

for (const theme of ['light', 'dark'] as const) {
  for (const style of ['list', 'board', 'table', 'calendar'] as const) {
    test('E145: projeto ' + projects[style] + ' nas quatro escalas e seis larguras em ' + theme, async () => {
      const h = await fixture()
      try {
        const { page } = h
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
        const cdp = await page.context().newCDPSession(page)
        // Freeze the local day before opening the project. Crossing a week
        // boundary between importing and launching must not hide the sample.
        const noon = await page.evaluate(() => new Date(2026, 11, 16, 12).getTime())
        await page.clock.setFixedTime(noon)
        await page.evaluate(() => window.dispatchEvent(new Event('focus')))
        const side = page.getByRole('complementary')
        await side.getByRole('button', { name: new RegExp('^' + projects[style]) }).first().click()
        const item = {
          list: page.locator('[data-task-id="a-list"] [data-row-focus]'),
          board: page.locator('[data-task-focus="a-board"]'),
          table: page.locator('[data-task-focus="a-table"]'),
          calendar: page.locator('[data-calendar-task="a-calendar"]')
        }[style]
        await expect(item).toBeVisible()
        for (const scale of scales) {
          for (const [width, height] of windows) {
            await test.step(width + ' × ' + height + ' a ' + scale * 100 + '%', async () => {
              await screen(page, cdp, width, height, scale, theme)
              const start = width > 750 ? 280 : 0
              if (style === 'table') {
                const table = await rect(page.getByRole('table'))
                expect(table).toMatchObject({ x: start + 40, width: Math.max(640, width - start - 80) })
                expect(Math.abs(table.y - 150)).toBeLessThanOrEqual(1)
                expect((await rect(page.locator('[data-table-task="a-table"]'))).height).toBe(44)
              } else if (style === 'board') {
                const area = await rect(item)
                expect(Math.abs(area.x - start - 41)).toBeLessThanOrEqual(1)
                expect(Math.abs(area.y - 190)).toBeLessThanOrEqual(1)
                await item.focus()
                const more = item.getByRole('button', { name: 'Mais ações da tarefa' })
                await expect(more).toHaveCSS('opacity', '1')
                expect(await rect(more)).toMatchObject({ width: 24, height: 24 })
                await expect(more).toBeInViewport({ ratio: 1 })
              } else if (style === 'list') {
                const row = page.locator('[data-task-id="a-list"]')
                await item.focus()
                const more = row.getByRole('button', { name: 'Mais ações da tarefa' })
                await expect(more).toBeInViewport({ ratio: 1 })
                expect(await rect(more)).toMatchObject({ width: 24, height: 24 })
                await expect(row.getByRole('button', { name: 'Agendar', exact: true })).toBeVisible({ visible: width > 810 })
              } else {
                const days = page.locator('[data-hour-day]')
                await expect(days).toHaveCount(7)
                for (const i of [0, 6]) {
                  const top = await rect(page.locator('[data-day]').nth(i))
                  const column = await rect(days.nth(i))
                  expect(column.height).toBe(1632)
                  expect(Math.abs(top.x - column.x)).toBeLessThanOrEqual(1)
                  expect(Math.abs(top.width - column.width)).toBeLessThanOrEqual(1)
                }
                await expect(page.locator('[data-time-grid]')).toBeInViewport({ ratio: 1 })
              }
              await expect(item).toBeInViewport()
            })
          }
        }
        await item.focus()
        await page.keyboard.press('Enter')
        const details = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
        await expect(details.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveText('Revisar orçamento')
        await page.keyboard.press('Escape')
        await expect(details).toHaveCount(0)
      } finally {
        await closeApp(h)
      }
    })
  }
}
