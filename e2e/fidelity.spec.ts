import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, launchApp, renderedFonts, runBackupImport } from './helpers'

const button = (root: Locator | Page, name: string) => root.getByRole('button', { name, exact: true })
const task = (page: Page) => page.locator('main [data-task-id="one"]')
const side = (page: Page) => page.getByRole('complementary')
const title = (page: Page) => task(page).locator('[data-row-focus]')
const geometry = (loc: Locator) => loc.evaluate(el => {
  const { x, y, width, height } = el.getBoundingClientRect()
  return { x, y, width, height }
})

async function sample(language: 'pt-BR' | 'en' = 'pt-BR') {
  const profile = createProfile()
  const file = join(profile, 'exemplo.json')
  writeFileSync(file, new BackupBuilder()
    .setting('language', language)
    .setting('quickAddBar', ['project', 'date', 'labels'])
    .task('one', 'Tarefa curta')
    .task('two', 'Segunda tarefa')
    .toJSON())
  runBackupImport(profile, file)
  return launchApp(profile, { language, env: { READO_LANGUAGE: '' } })
}

for (const theme of ['light', 'dark'] as const) {
  test('E136: dicas da lateral, atalhos e sequência em ' + theme, async () => {
    const h = await sample()
    try {
      const { page } = h
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.emulateMedia({ colorScheme: theme })
      const toggle = button(side(page), 'Fechar a barra lateral')
      const tip = page.getByRole('tooltip')
      await toggle.locator('svg').hover()
      await expect(tip).toBeVisible({ timeout: 2500 })
      await expect(tip.locator('kbd')).toHaveText(['M'])
      await expect(toggle).not.toHaveAttribute('title')
      await expect(toggle).toHaveAccessibleName('Fechar a barra lateral')
      await expect(toggle).toHaveAccessibleDescription(/barra lateral.*M/)
      await expect(tip).toHaveCSS('background-color', theme === 'dark' ? 'rgb(64, 64, 64)' : 'rgb(40, 40, 40)')
      await expect(tip).toHaveCSS('color', 'rgb(255, 255, 255)')
      await expect(tip).toHaveCSS('font-size', '13px')
      await expect(tip).toHaveCSS('border-radius', '10px')
      await expect(tip).toHaveCSS('padding', '4px 8px')
      const chip = tip.locator('kbd')
      await expect(chip).toHaveCSS('background-color', 'rgb(102, 102, 102)')
      await expect(chip).toHaveCSS('font-size', '12px')
      await expect(chip).toHaveCSS('line-height', '16px')
      await expect(chip).toHaveCSS('border-radius', '4px')
      await expect(chip).toHaveCSS('color', 'rgb(255, 255, 255)')
      await expect(chip).toHaveCSS('border-width', '0px')
      await expect(chip).toHaveCSS('min-width', '16px')
      await expect(chip).toHaveCSS('height', '16px')
      expect((await geometry(chip)).width).toBeGreaterThanOrEqual(16)
      const fonts = await renderedFonts(page, chip)
      expect(fonts.length).toBeGreaterThan(0)
      const reference = await renderedFonts(page, button(side(page), 'Buscar').getByText('Buscar'))
      expect(fonts).toEqual(reference)
      expect(await renderedFonts(page, tip.locator(':scope > span').first())).toEqual(reference)
      const t = await geometry(toggle)
      const b = await geometry(tip)
      expect(Math.abs(b.x + b.width / 2 - t.x - t.width / 2)).toBeLessThan(1)
      expect(b.y - t.y - t.height).toBeCloseTo(3, 0)
      await tip.hover()
      await page.waitForTimeout(200)
      await expect(tip).toBeVisible()
      const today = side(page).getByRole('button', { name: /^Hoje/ })
      await today.hover()
      await expect(tip.locator('kbd')).toHaveText(['G', 'T'])
      await expect(tip).toContainText('depois')
      await expect(toggle).not.toHaveAttribute('aria-describedby')
      const a = await geometry(today)
      expect((await geometry(tip)).x - a.x - a.width).toBeCloseTo(3, 0)
      await page.keyboard.press('g')
      await page.keyboard.press('t')
      await expect(page.getByRole('heading', { name: 'Hoje', level: 1 })).toBeVisible()
      await expect(tip).toHaveCount(0)
    } finally {
      await closeApp(h)
    }
  })
}

test('E136: atraso, troca direta e saída das ações da tarefa com relógio controlado', async () => {
  const h = await sample()
  try {
    const { page } = h
    await page.setViewportSize({ width: 1440, height: 900 })
    await title(page).hover()
    const edit = button(task(page), 'Editar tarefa')
    const date = button(task(page), 'Agendar')
    const more = button(task(page), 'Mais ações da tarefa')
    const tip = page.getByRole('tooltip')
    const moveTo = async (target: Locator) => {
      const r = await geometry(target)
      await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2)
    }
    await page.clock.install()
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 2000)))
    await moveTo(date)
    await page.clock.runFor(700)
    await moveTo(edit)
    await page.clock.runFor(749)
    expect(await tip.count()).toBe(0)
    await page.clock.runFor(1)
    await expect(tip.locator('kbd')).toHaveText(['Ctrl', 'E'], { timeout: 2000 })
    const action = await geometry(edit)
    const hint = await geometry(tip)
    expect(action.y - hint.y - hint.height).toBeCloseTo(3, 0)
    expect(Math.abs(action.x + action.width / 2 - hint.x - hint.width / 2)).toBeLessThan(1)
    await moveTo(date)
    await page.clock.runFor(95)
    await expect(tip.locator('kbd')).toHaveText(['T'])
    await moveTo(more)
    await page.clock.runFor(95)
    await expect(tip.locator('kbd')).toHaveText(['.'])
    await page.mouse.move(430, 24)
    await page.clock.runFor(99)
    expect(await tip.count()).toBe(1)
    await page.clock.runFor(1)
    await expect(tip).toHaveCount(0)
    await page.clock.resume()
    await more.click()
    await expect(page.getByRole('menu').first()).toBeVisible()
    const search = button(side(page), 'Buscar')
    await search.hover()
    await page.waitForTimeout(900)
    await expect(page.getByRole('menu').first()).toBeVisible()
    await expect(tip).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E136: Tab, atalhos, ativação e troca de janela retiram a dica sem desviar o foco', async () => {
  const h = await sample('en')
  try {
    const { page } = h
    const search = button(side(page), 'Search')
    const tip = page.getByRole('tooltip')
    await search.focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    await expect(search).toBeFocused()
    await expect(tip.locator('kbd')).toHaveText(['Ctrl', 'K'], { timeout: 2500 })
    await expect(tip).toContainText('Search')
    await page.keyboard.press('Escape')
    await expect(tip).toHaveCount(0)
    await expect(search).toBeFocused()
    await search.hover()
    await expect(tip).toBeVisible()
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    await expect(tip).toHaveCount(0)
    await page.mouse.move(400, 30)
    await search.hover()
    await expect(tip).toBeVisible()
    await page.keyboard.press('q')
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(tip).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await search.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(tip).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E136: o Q preserva o valor acessível e a área dos botões ao mostrar uma dica', async () => {
  const h = await sample()
  try {
    const { page } = h
    await page.setViewportSize({ width: 600, height: 480 })
    await page.keyboard.press('q')
    const q = page.getByRole('dialog', { name: 'Adicionar tarefa' })
    const field = q.getByRole('textbox', { name: 'Adicionar tarefa', exact: true })
    const tip = page.getByRole('tooltip')
    await expect(q).toBeVisible()
    await q.evaluate(async el => {
      const animations = [el, el.parentElement!].flatMap(node => node.getAnimations())
      await Promise.allSettled(animations.map(anim => anim.finished))
    })
    await field.fill('Compromisso')
    const project = button(q, 'Projeto')
    const date = button(q, 'Data')
    const labels = button(q, 'Etiquetas')
    for (const control of [project, date, labels]) {
      const rect = await geometry(control)
      expect(rect.width).toBeGreaterThan(20)
      const description = await control.getAttribute('aria-describedby')
      if (control === project) expect(description).toBeTruthy()
      await control.hover()
      await expect(tip).toBeVisible({ timeout: 2500 })
      await expect(tip).toContainText((await control.getAttribute('aria-label'))!)
      expect(await geometry(control)).toEqual(rect)
      if (description) await expect(control).toHaveAccessibleDescription(/Entrada/)
      const position = await geometry(tip)
      expect(position.x).toBeGreaterThanOrEqual(8)
      expect(position.x + position.width).toBeLessThanOrEqual(592)
      await page.mouse.move(440, 410)
      await expect(tip).toHaveCount(0)
      expect(await control.getAttribute('aria-describedby')).toBe(description)
      expect(await geometry(control)).toEqual(rect)
    }
    await button(q, 'Ações da tarefa').hover()
    await expect(tip).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('alertdialog', { name: 'Descartar a tarefa?' })).toBeVisible()
    await expect(tip).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(field).toHaveText('Compromisso')
    await field.fill('Compromisso amanhã')
    await expect(date).toHaveAccessibleDescription(/amanhã/i)
    await date.hover()
    await expect(tip).toContainText('Data', { timeout: 2500 })
    await expect(date).toHaveAccessibleDescription(/amanhã/i)
    await date.click()
    await expect(tip).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(field).toHaveText(/Compromisso/)
    await expect(q).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

for (const width of [680, 1440]) {
  test('E136: o destino do arraste com F6 não gera dica nem captura o cancelamento em ' + width, async () => {
    const h = await sample()
    try {
      const { page } = h
      await page.setViewportSize({ width, height: 600 })
      await expect(side(page)).toBeVisible({ visible: width > 750 })
      // Deliver the resize before starting the sensor, which cancels on resize.
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
      await page.mouse.move(width - 50, 25)
      // The first row's drag preview would cover Inbox at this width.
      const source = page.locator('main [data-task-id="two"] [data-row-focus]')
      await source.press('Shift+Space')
      await expect(page.locator('[class*="dragPreview"]')).toContainText('Segunda tarefa')
      await expect(page.locator('[aria-live]').filter({ hasText: /está sobre/ })).toBeVisible()
      await page.keyboard.press('F6')
      await expect(page.locator('[data-sidebar-drop-live]')).toContainText('Na barra lateral:')
      const inbox = side(page).locator('[data-drop-target="inbox"]')
      await expect(inbox).toBeInViewport()
      const rect = await geometry(inbox)
      await page.mouse.move(rect.x + 45, rect.y + rect.height / 2)
      await expect.poll(() => inbox.evaluate(el => el.matches(':hover'))).toBe(true)
      await page.waitForTimeout(900)
      await expect(page.getByRole('tooltip')).toHaveCount(0)
      await page.keyboard.press('Escape')
      await expect(side(page)).toBeVisible({ visible: width > 750 })
      await expect(page.locator('[class*="dragPreview"]')).toHaveCount(0)
      await expect(source).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

test('E136: a dica desaparece com o comando e acompanha a troca de idioma', async () => {
  const h = await sample()
  try {
    const { page } = h
    const tip = page.getByRole('tooltip')
    await button(side(page), 'Buscar').hover()
    await expect(tip).toContainText('Buscar', { timeout: 2500 })
    await page.keyboard.press('Control+,')
    await expect(tip).toHaveCount(0)
    await page.getByRole('combobox', { name: 'Idioma' }).selectOption('en')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.mouse.move(430, 200)
    const search = button(side(page), 'Search')
    await search.hover()
    await expect(tip).toContainText('Search')
    await expect(tip.locator('kbd')).toHaveText(['Ctrl', 'K'])
    // A change from another window may hide the anchor without pointerout.
    await search.evaluate(el => el.setAttribute('hidden', ''))
    await expect(tip).toHaveCount(0)
    await page.clock.install()
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 2000)))
    const other = button(side(page), 'Close the sidebar')
    const rect = await geometry(other)
    await page.mouse.move(rect.x + 10, rect.y + 10)
    await page.clock.runFor(600)
    expect(await tip.count()).toBe(0)
    await page.clock.runFor(150)
    await expect(tip.locator('kbd')).toHaveText(['M'])
    await page.clock.resume()
  } finally {
    await closeApp(h)
  }
})

const rowWidths = [600, 680, 751, 810, 811, 1024, 1440, 1920] as const
async function resizeList(page: Page, width: number, height = width < 751 ? 480 : 900) {
  await page.setViewportSize({ width, height })
  const left = width > 750 ? 280 : 0
  await expect.poll(() => geometry(page.locator('main[data-region="view"]'))).toMatchObject({
    x: left, width: width - left
  })
}

for (const theme of ['light', 'dark'] as const) {
  const dark = theme === 'dark'
  test('E137: a linha reserva espaço para o texto até 810 px e preserva os alvos em ' + theme, async () => {
    const h = await sample()
    try {
      const { page } = h
      await page.emulateMedia({ colorScheme: theme })
      const row = task(page)
      const edit = button(row, 'Editar tarefa')
      const date = button(row, 'Agendar')
      const comment = button(row, 'Comentários da tarefa')
      const more = button(row, 'Mais ações da tarefa')
      for (const width of [...rowWidths, 810]) {
        await resizeList(page, width)
        await title(page).hover({ position: { x: 12, y: 10 } })
        await expect(date).toBeVisible({ visible: width > 810, timeout: 1300 })
        await expect(comment).toBeVisible({ visible: width > 810 })
        const actions = width > 810 ? [edit, date, comment, more] : [edit, more]
        const bounds = await geometry(row)
        for (const [index, action] of actions.entries()) {
          const area = await geometry(action)
          expect(area).toEqual({
            x: bounds.x + bounds.width + 6 - (actions.length - 1 - index) * 32,
            y: bounds.y + 8, width: 24, height: 24
          })
          expect(area.x + area.width).toBeLessThanOrEqual(width)
          const glyph = await geometry(action.locator('svg'))
          expect(glyph.height).toBe(24)
          expect(glyph.width).toBe(action === more ? 22 : 24)
          await action.click({ trial: true })
        }
        if (width === 810 || width === 811) {
          for (const action of [edit, more]) {
            await action.hover()
            await expect(action).toHaveCSS('background-color', dark ? 'rgb(77, 77, 77)' : 'rgb(238, 238, 238)')
          }
        }
        await page.mouse.move(400, 40)
      }
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await expect(more).toHaveCSS('transition-duration', '0s')
    } finally {
      await closeApp(h)
    }
  })

  test('E137: lateral, menu do perfil, realce, teclado e menu da tarefa em ' + theme, async () => {
    const h = await sample()
    try {
      const { page } = h
      await page.emulateMedia({ colorScheme: theme })
      await resizeList(page, 1440)
      const toggle = button(side(page), 'Fechar a barra lateral')
      await expect(toggle).toHaveCSS('color', dark ? 'rgb(209, 209, 209)' : 'rgb(102, 102, 102)')
      await toggle.hover()
      await expect(toggle).toHaveCSS('color', dark ? 'rgb(255, 255, 255)' : 'rgb(26, 26, 26)', { timeout: 1300 })
      await expect(toggle).toHaveCSS('background-color', dark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.04)')
      await expect(toggle).toHaveCSS('transition-duration', '0.3s, 0.3s')
      const profile = side(page).getByRole('button', { name: /ReaDo/ })
      const more = button(task(page), 'Mais ações da tarefa')
      for (const trigger of [profile, more]) {
        if (trigger === more) await title(page).hover()
        await trigger.click()
        const menu = page.getByRole('menu')
        const first = menu.getByRole('menuitem').first()
        await expect(first).toBeFocused()
        const rect = await geometry(menu)
        if (trigger === profile) expect(rect.x).toBe((await geometry(trigger)).x)
        expect(rect.width).toBe(trigger === profile ? 293 : 286)
        expect(await geometry(first)).toEqual({
          x: rect.x + 7, y: rect.y + 7, width: rect.width - 14, height: trigger === profile ? 45 : 32
        })
        await expect(menu).toHaveCSS('background-color', dark ? 'rgb(40, 40, 40)' : 'rgb(255, 255, 255)')
        await expect(menu).toHaveCSS('border-color', dark ? 'rgb(61, 61, 61)' : 'rgb(238, 238, 238)')
        await expect(menu).toHaveCSS('border-radius', '12px')
        const glyph = first.locator('svg').first()
        await expect(glyph).toHaveCSS('color', dark ? 'rgb(204, 204, 204)' : 'rgb(102, 102, 102)')
        expect(await geometry(glyph.locator('..'))).toMatchObject({ width: 24, height: 24 })
        await first.hover()
        const highlight = dark ? 'rgb(54, 54, 54)' : 'rgb(238, 238, 238)'
        await expect(first).toHaveCSS('background-color', highlight)
        await page.mouse.move(350, 15)
        await page.keyboard.press('ArrowDown')
        const next = menu.getByRole('menuitem').nth(1)
        await expect(next).toBeFocused()
        await expect(next).toHaveCSS('background-color', highlight)
        await page.keyboard.press('Escape')
        await expect(menu).toHaveCount(0)
        await expect(trigger).toBeFocused()
      }
    } finally {
      await closeApp(h)
    }
  })

  test('E137: Entrada vazia, ilustração, texto e adição pelo botão em ' + theme, async () => {
    const profile = createProfile()
    const file = join(profile, 'vazia.json')
    writeFileSync(file, new BackupBuilder().project('model', 'Modelo')
      .task('other', 'Tarefa no projeto', { project_id: 'model' }).toJSON())
    runBackupImport(profile, file)
    const h = await launchApp(profile)
    try {
      const { page } = h
      await page.emulateMedia({ colorScheme: theme })
      const main = page.getByRole('main')
      const heading = main.getByRole('heading', { name: 'Sua caixa de entrada está vazia' })
      const block = heading.locator('..')
      const picture = block.locator('svg').first()
      const body = block.locator('p')
      const add = button(main, 'Adicionar tarefa')
      for (const width of [1440, 751, 600]) {
        await resizeList(page, width)
        const area = await geometry(block)
        expect(area.width).toBe(Math.min(360, width - (width > 750 ? 280 : 0) - 112))
        expect(area.y).toBe(108)
        const rect = await geometry(picture)
        expect(rect).toMatchObject({ y: 158, width: 220, height: 200 })
        expect(rect.x + rect.width / 2).toBe(area.x + area.width / 2)
        await expect(picture).toHaveAttribute('aria-hidden', 'true')
        expect(await geometry(heading)).toMatchObject({ y: 366, height: 23 })
        await expect(heading).toHaveCSS('font-weight', '600')
        await expect(heading).toHaveCSS('font-size', '16px')
        const text = await geometry(body)
        expect(text).toMatchObject({ width: 280, y: 397 })
        await expect(body).toHaveCSS('font-size', '14px')
        await expect(body).toHaveCSS('line-height', '21px')
        await expect(body).toHaveCSS('color', dark ? 'rgb(204, 204, 204)' : 'rgb(102, 102, 102)')
        if (width === 1440) {
          const fonts = await renderedFonts(page, body)
          expect(fonts.length).toBeGreaterThan(0)
          expect(fonts).toEqual(await renderedFonts(page, button(side(page), 'Buscar').getByText('Buscar')))
        }
        expect(await geometry(add)).toMatchObject({ y: text.y + text.height + 16, height: 32 })
        await expect(add).toHaveCSS('font-size', '13px')
        await expect(add).toHaveCSS('font-weight', '600')
        await expect(add).toHaveCSS('border-radius', '6px')
        await expect(add).toHaveCSS('background-color', dark ? 'rgb(208, 67, 72)' : 'rgb(211, 51, 34)')
      }
      await add.click()
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      await expect(dialog.getByRole('textbox', { name: 'Adicionar tarefa', exact: true })).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
      await expect(heading).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

test('E137: T e C na linha estreita abrem a data e os comentários com retorno do teclado', async () => {
  const h = await sample()
  try {
    const { page } = h
    await resizeList(page, 600)
    const more = button(task(page), 'Mais ações da tarefa')
    await title(page).press('t')
    const date = page.getByRole('dialog', { name: 'Escolher data' })
    await expect(date).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(more).toBeFocused()
    await title(page).press('c')
    const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
    const comment = panel.getByRole('textbox', { name: 'Adicionar comentário' })
    await expect(comment).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(button(panel, 'Comentar')).toBeFocused({ timeout: 1400 })
    await expect(panel.getByRole('textbox', { name: 'Adicionar comentário' })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await expect(title(page)).toBeFocused({ timeout: 1800 })
    await page.keyboard.press('.')
    const menu = page.getByRole('menu', { name: 'Ações da tarefa' })
    await expect(menu).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('End')
    const last = menu.getByRole('menuitem').last()
    await expect(last).toBeFocused()
    await expect(last).toBeInViewport()
    await page.keyboard.press('Escape')
    await expect(more).toBeFocused()
    await title(page).click()
    await expect(panel).toBeVisible()
    await button(panel, 'Comentar').click()
    await expect(comment).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E137: na segunda página da lista o último título longo ainda abre ações e edição', async () => {
  const profile = createProfile()
  const file = join(profile, 'longa.json')
  const backup = new BackupBuilder()
  for (let i = 1; i <= 200; i++) backup.task('item' + i, 'Item ' + i)
  const name = 'Uma atividade extensa sem divisão ' + 'x'.repeat(220)
  writeFileSync(file, backup.task('one', name).toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  try {
    const { page } = h
    await resizeList(page, 751, 550)
    const rows = page.locator('main [data-task-id]')
    await expect(rows).toHaveCount(200)
    const load = page.getByRole('button', { name: /^Mostrar mais tarefas/ })
    await load.scrollIntoViewIfNeeded()
    await expect(rows).toHaveCount(201)
    await title(page).hover({ position: { x: 14, y: 12 } })
    await expect(title(page)).toHaveText(name)
    expect((await geometry(title(page))).height).toBeGreaterThan(42)
    await expect.poll(() => title(page).evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    const more = button(task(page), 'Mais ações da tarefa')
    await more.click()
    await expect(page.getByRole('menu')).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('Escape')
    await expect(more).toBeFocused()
    await title(page).hover({ position: { x: 14, y: 12 } })
    await button(task(page), 'Editar tarefa').click()
    const form = page.getByRole('form', { name: 'Editar tarefa' })
    await expect(form).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(form).toHaveCount(0)
    await expect(title(page)).toHaveText(name)
  } finally {
    await closeApp(h)
  }
})

test('E137: fechar comentários depois de compactar a linha devolve o foco para um alvo visível', async () => {
  const h = await sample()
  try {
    const { page } = h
    await resizeList(page, 811)
    await title(page).hover({ position: { x: 12, y: 10 } })
    await button(task(page), 'Comentários da tarefa').click()
    const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
    const field = panel.getByRole('textbox', { name: 'Adicionar comentário' })
    await expect(field).toBeFocused()
    await resizeList(page, 810)
    await expect(field).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(button(panel, 'Comentar')).toBeFocused({ timeout: 1400 })
    await expect(panel.getByRole('textbox', { name: 'Adicionar comentário' })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await expect(button(task(page), 'Comentários da tarefa')).toBeHidden()
    await expect(title(page)).toBeFocused({ timeout: 1800 })
    await page.keyboard.press('.')
    await expect(page.getByRole('menu', { name: 'Ações da tarefa' })).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E137: C do pai para a filha mantém a caixa de comentário ativa na nova tarefa', async () => {
  const profile = createProfile()
  const file = join(profile, 'familia.json')
  writeFileSync(file, new BackupBuilder().task('one', 'Primeira tarefa')
    .task('child', 'Etapa seguinte', { parent_id: 'one' }).toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  try {
    const { page } = h
    await resizeList(page, 680)
    await title(page).press('c')
    const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
    const comment = panel.getByRole('textbox', { name: 'Adicionar comentário' })
    await expect(comment).toBeFocused()
    const sub = panel.locator('[data-task-id="child"] [data-row-focus]')
    await sub.press('c')
    await expect(panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveText('Etapa seguinte')
    await expect(comment).toBeFocused({ timeout: 1800 })
    await page.keyboard.insertText('Nota da etapa')
    await page.keyboard.press('Enter')
    await expect(panel.getByText('Nota da etapa', { exact: true })).toBeVisible()
    await button(panel, 'Tarefa anterior').click()
    await expect(panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveText('Primeira tarefa')
    await expect(panel.getByText('Nota da etapa', { exact: true })).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E137: entrar no pai, usar C na filha e fechar mantém o teclado na linha do pai', async () => {
  const profile = createProfile()
  const file = join(profile, 'sequencia.json')
  writeFileSync(file, new BackupBuilder().task('one', 'Primeira tarefa')
    .task('child', 'Etapa seguinte', { parent_id: 'one' }).toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  try {
    const { page } = h
    await resizeList(page, 680)
    await title(page).press('Enter')
    const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
    await expect(button(panel, 'Fechar detalhes')).toBeFocused()
    await panel.locator('[data-task-id="child"] [data-row-focus]').press('c')
    await expect(panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveText('Etapa seguinte')
    await expect(panel.getByRole('textbox', { name: 'Adicionar comentário' })).toBeFocused()
    // Allow any pending return-focus timer from the parent to run while
    // the child is still open. A synchronous Escape would mask the bug.
    await page.evaluate(() => new Promise<void>(resolve => window.setTimeout(resolve, 25)))
    await page.keyboard.press('Escape')
    await expect(button(panel, 'Comentar')).toBeFocused({ timeout: 1400 })
    await expect(panel.getByRole('textbox', { name: 'Adicionar comentário' })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await expect(title(page)).toBeFocused({ timeout: 1800 })
    await page.keyboard.press('.')
    await expect(page.getByRole('menu', { name: 'Ações da tarefa' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(button(task(page), 'Mais ações da tarefa')).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E137: reduzir o movimento interrompe a transição que já estava em curso', async () => {
  const h = await sample()
  try {
    const { page } = h
    await resizeList(page, 1440)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const back = button(page, 'Voltar')
    await expect(back).toBeEnabled()
    await back.evaluate(async el => {
      await Promise.allSettled(el.getAnimations().map(anim => anim.finished))
      // Freeze a real hover transition so the test is independent of the
      // runner's speed between the pointer event and the media change.
      el.addEventListener('transitionrun', () => {
        for (const animation of el.getAnimations()) animation.pause()
      })
    })
    await back.hover()
    const transitions = () => back.evaluate(el => el.getAnimations().flatMap(a =>
      a instanceof CSSTransition ? [[a.transitionProperty, a.playState]] : []
    ))
    await expect.poll(transitions).toEqual(expect.arrayContaining([
      ['color', 'paused'], ['background-color', 'paused']
    ]))
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(back).toHaveCSS('transition-duration', '0s')
    expect(await transitions()).toEqual([])
    await back.click()
    await expect(page.getByRole('heading', { name: 'Hoje', level: 1 })).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

for (const [key, name, width] of [['q', 'Adicionar tarefa', 580], ['Control+k', 'Buscar', 650]] as const) {
  test('E137c: ' + name + ' com movimento reduzido já tem a largura final ao surgir', async () => {
    const h = await sample()
    try {
      const { page } = h
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await resizeList(page, 1440)
      await title(page).focus()
      // Reading from Playwright after the key could miss the first layout.
      // Sample synchronously when the dialog appears, before the next paint.
      const first = await page.evaluateHandle(() => {
        const frames: { width: number; opacity: string; transform: string; running: number }[] = []
        const observer = new MutationObserver(() => {
          const dialog = document.querySelector<HTMLElement>('[data-motion="zoom"] > [role="dialog"]')
          if (!dialog) return
          observer.disconnect()
          const layer = dialog.parentElement!
          const style = getComputedStyle(layer)
          frames.push({
            width: Math.round(dialog.getBoundingClientRect().width),
            opacity: style.opacity,
            transform: style.transform,
            running: layer.getAnimations().length
          })
        })
        observer.observe(document.body, { childList: true })
        return frames
      })
      await page.keyboard.press(key)
      const dialog = page.getByRole('dialog', { name, exact: true })
      await expect(dialog).toBeVisible()
      expect(await first.jsonValue()).toEqual([{ width, opacity: '1', transform: 'none', running: 0 }])
      await expect(dialog.getByRole(key === 'q' ? 'textbox' : 'combobox').first()).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
      await expect(title(page)).toBeFocused()
    } finally {
      await closeApp(h)
    }
  })
}
