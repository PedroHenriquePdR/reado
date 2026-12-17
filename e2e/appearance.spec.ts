import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, launchApp, openPreferences, renderedFonts, runBackupImport, setLayout } from './helpers'

function example(extra?: (builder: BackupBuilder) => void): string {
  const profile = createProfile()
  const file = join(profile, 'amostra.json')
  const data = new BackupBuilder()
    .project('p', 'Visual')
    .task('x', 'Título curto')
    .task('y', 'Data simples', { due_date: '2040-05-16' })
    .task('z', 'Texto de teste', { description: 'Descrição de teste' })
    .task('w', 'Uma tarefa', { description: 'Um exemplo', due_date: '2040-05-16' })
    .task('child', 'Subtarefa', { parent_id: 'w' })
  extra?.(data)
  writeFileSync(file, data.toJSON())
  runBackupImport(profile, file)
  return profile
}

const button = (root: Page | Locator, name: string) => root.getByRole('button', { name, exact: true })
const row = (page: Page, id: string) => page.locator('[data-task-id="' + id + '"]')
const wide = { width: 1440, height: 900 }
const narrow = { width: 680, height: 480 }
const openSide = (page: Page) => button(page, 'Abrir a barra lateral')
const closeSide = (page: Page) => button(page, 'Fechar a barra lateral')
const sidebar = (page: Page) => page.getByRole('complementary')
const box = (locator: Locator) => locator.evaluate((element) => {
  const { x, y, width, height } = element.getBoundingClientRect()
  return [x, y, width, height].map(Math.round)
})

async function contrast(text: Locator, background: Locator, pseudo?: string): Promise<number> {
  function luminance(color: string): number {
    const [r, g, b] = (color.match(/\d+/g) ?? []).slice(0, 3).map(channel => {
      const s = Number(channel) / 255
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    })
    return r * 0.2126 + g * 0.7152 + b * 0.0722
  }
  const fg = luminance(await text.evaluate((el, selector) => getComputedStyle(el, selector).color, pseudo))
  const bg = luminance(await background.evaluate(el => getComputedStyle(el).backgroundColor))
  return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05)
}

async function typeStyle(locator: Locator, size: number, height: number, weight: number): Promise<void> {
  await expect(locator).toHaveCSS('font-size', size + 'px')
  await expect(locator).toHaveCSS('line-height', height + 'px')
  await expect(locator).toHaveCSS('font-weight', String(weight))
}

for (const scheme of ['light', 'dark'] as const) {
  const dark = scheme === 'dark'
  test('E118: dimensões e hierarquia da navegação em ' + scheme, async () => {
    const h = await launchApp(example())
    try {
      const { page } = h
      await page.setViewportSize(wide)
      await page.emulateMedia({ colorScheme: scheme })
      const side = sidebar(page)
      const add = side.getByRole('button', { name: /^Adicionar tarefa/ })
      const search = button(side, 'Buscar')
      const today = side.getByRole('button', { name: /^Hoje/ })
      await expect(side).toHaveCSS('background-color', dark ? 'rgb(38, 38, 38)' : 'rgb(252, 250, 248)')
      expect(await box(side)).toEqual([0, 0, 280, 900])
      expect(await box(closeSide(page))).toEqual([236, 13, 32, 32])
      expect(await box(add)).toEqual([12, 66, 224, 34])
      expect(await box(add.locator('svg').first())).toEqual([17, 71, 24, 24])
      await typeStyle(add, 14, 32, 600)
      await expect(add).toHaveCSS('color', dark ? 'rgb(226, 106, 96)' : 'rgb(211, 51, 34)')
      expect(await box(search)).toEqual([12, 113, 256, 34])
      expect(await box(today)).toEqual([12, 181, 256, 34])
      const label = search.getByText('Buscar', { exact: true })
      await typeStyle(label, 14, 16, 400)
      await expect(label).toHaveCSS('letter-spacing', '-0.15px')
      const project = side.getByRole('button', { name: /^Visual/ })
      expect((await box(project)).slice(2)).toEqual([256, 34])
      await typeStyle(side.getByText('Meus projetos', { exact: true }), 14, 21, 600)
      await search.hover()
      await expect(search).toHaveCSS('background-color', dark ? 'rgb(50, 47, 42)' : 'rgb(242, 239, 237)')
      const inbox = side.getByRole('button', { name: /^Entrada/ })
      await expect(inbox).toHaveCSS('background-color', dark ? 'rgb(71, 37, 37)' : 'rgb(255, 239, 229)')
      await expect(inbox).toHaveCSS('color', dark ? 'rgb(240, 127, 117)' : 'rgb(168, 31, 0)')
      await expect(button(side, 'Ajuda e recursos')).toBeInViewport({ ratio: 1 })
      const count = inbox.getByText(/^\d+$/)
      expect.soft(await contrast(count, inbox)).toBeGreaterThanOrEqual(4.5)
      const date = today.locator('[data-calendar-day]')
      expect.soft(await contrast(date, side, '::after')).toBeGreaterThanOrEqual(4.5)
      await today.click()
      await page.mouse.move(710, 580)
      const main = page.getByRole('main')
      const headingDate = main.getByRole('heading', { level: 1 }).locator('[data-calendar-day]')
      await expect(headingDate).toBeVisible()
      expect.soft(await contrast(date, today, '::after')).toBeGreaterThanOrEqual(4.5)
      expect.soft(await contrast(headingDate, main, '::after')).toBeGreaterThanOrEqual(4.5)
      expect.soft(await contrast(count, side)).toBeGreaterThanOrEqual(4.5)
    } finally {
      await closeApp(h)
    }
  })

  test('E118: altura das linhas, recuo, fonte e áreas clicáveis em ' + scheme, async () => {
    const h = await launchApp(example())
    try {
      const { page } = h
      await page.setViewportSize(wide)
      await page.emulateMedia({ colorScheme: scheme })
      const heading = page.getByRole('heading', { level: 1 })
      const first = row(page, 'x')
      await typeStyle(heading, 26, 35, 700)
      await expect(heading).toHaveCSS('letter-spacing', '0.22px')
      expect((await box(heading))[1]).toBe(63)
      expect(await box(heading.locator('svg').first())).toEqual([459, 71, 24, 24])
      await expect(page.getByRole('main')).toHaveCSS('background-color', dark ? 'rgb(31, 31, 31)' : 'rgb(255, 255, 255)')
      expect(await box(first)).toEqual([460, 145, 800, 43])
      expect(await box(row(page, 'y'))).toEqual([460, 188, 800, 59])
      expect(await box(row(page, 'z'))).toEqual([460, 247, 800, 63])
      expect(await box(row(page, 'w'))).toEqual([460, 310, 800, 79])
      expect(await box(row(page, 'child'))).toEqual([488, 389, 772, 43])
      const title = first.getByText('Título curto', { exact: true })
      await typeStyle(title, 14, 21, 400)
      expect((await box(title)).slice(0, 2)).toEqual([487, 153])
      await typeStyle(page.getByText('Descrição de teste', { exact: true }), 12, 18, 400)
      await expect(first).toHaveCSS('border-bottom-color', dark ? 'rgb(61, 61, 61)' : 'rgb(238, 238, 238)')
      const complete = button(first, 'Concluir tarefa')
      expect(await box(complete)).toEqual([457, 153, 24, 24])
      const circle = await complete.evaluate(el => {
        const css = getComputedStyle(el, '::before')
        return [css.width, css.height]
      })
      expect(circle).toEqual(['16px', '16px'])
      await title.hover()
      expect(await box(first.locator('[data-drag-handle]'))).toEqual([428, 152, 24, 24])
      for (const [index, name] of ['Editar tarefa', 'Agendar', 'Comentários da tarefa', 'Mais ações da tarefa'].entries()) {
        const action = button(first, name)
        expect(await box(action)).toEqual([1170 + index * 32, 153, 24, 24])
        await expect(action).toHaveCSS('border-radius', '6px')
        await action.click({ trial: true })
      }
      await complete.click({ position: { x: 1, y: 2 } })
      await expect(first).toBeHidden()
    } finally {
      await closeApp(h)
    }
  })
}

test('E118: o limite entre 750 e 751 não altera a preferência da janela larga', async () => {
  const h = await launchApp(example())
  try {
    const { page } = h
    const pref = () => page.evaluate(() => localStorage.getItem('reado.sidebarOpen'))
    const original = await pref()
    for (const width of [751, 750, 680, 751]) {
      await page.setViewportSize({ width, height: 810 })
      const compact = width <= 750
      await expect(sidebar(page)).toBeVisible({ visible: !compact })
      const x = compact ? 0 : 280
      await expect.poll(() => box(page.getByRole('main'))).toEqual([x, 0, width - x, 810])
      expect(await box(row(page, 'x'))).toEqual([x + 56, 145, width - x - 112, 43])
      expect(await pref()).toBe(original)
    }
    await closeSide(page).click()
    await expect(sidebar(page)).toBeHidden()
    expect(await pref()).toBe('false')
    await page.setViewportSize(narrow)
    await expect(openSide(page)).toBeVisible()
    await page.setViewportSize(wide)
    await expect(sidebar(page)).toBeHidden()
    expect(await pref()).toBe('false')
    await page.keyboard.press('m')
    await expect(sidebar(page)).toBeVisible()
    expect(await pref()).toBe('true')
  } finally {
    await closeApp(h)
  }
})

test('E118: painel sobre a lista, clique de fora, escolha, Voltar e Avançar', async () => {
  const h = await launchApp(example())
  try {
    const { page } = h
    await page.setViewportSize(narrow)
    await expect(openSide(page)).toBeVisible({ timeout: 2300 })
    expect(await box(openSide(page))).toEqual([16, 13, 32, 32])
    const before = await box(row(page, 'x'))
    await openSide(page).click()
    await expect(closeSide(page)).toBeFocused()
    await expect.poll(() => box(sidebar(page))).toEqual([0, 0, 280, 480])
    expect(await box(row(page, 'x'))).toEqual(before)
    await page.mouse.click(600, 165)
    await expect(openSide(page)).toBeFocused()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await openSide(page).click()
    await button(sidebar(page), 'Visual').click()
    await expect(sidebar(page)).toBeHidden()
    await expect(page.getByRole('heading', { level: 1, name: 'Visual' })).toBeVisible()
    const back = button(page, 'Voltar')
    expect((await box(back)).slice(0, 3)).toEqual([52, 12, 32])
    await back.click()
    await expect(row(page, 'x')).toBeVisible()
    await button(page, 'Avançar').click()
    await expect(page.getByRole('heading', { level: 1, name: 'Visual' })).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E118: os atalhos alcançam a lateral compacta, seus menus e a lista', async () => {
  const h = await launchApp(example())
  try {
    const { page } = h
    await page.setViewportSize(narrow)
    await expect(sidebar(page)).toBeHidden({ timeout: 2200 })
    await row(page, 'x').locator('[data-row-focus]').press('F6')
    const active = sidebar(page).getByRole('button', { name: /^Entrada/ })
    await expect(active).toBeFocused()
    await page.keyboard.press('Shift+F6')
    await expect(sidebar(page)).toBeHidden()
    await expect(row(page, 'x').locator('[data-row-focus]')).toBeFocused()
    for (const [key, name] of [['u', 'ReaDo'], ['h', 'Ajuda e recursos']]) {
      await page.keyboard.press('o')
      await page.keyboard.press(key)
      const menu = page.getByRole('menu', { name, exact: true })
      await expect(menu.getByRole('menuitem').first()).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(button(sidebar(page), name)).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(sidebar(page)).toBeVisible()
      await page.keyboard.press('m')
      await expect(openSide(page)).toBeFocused()
    }
    await page.keyboard.press('Alt+p')
    const project = sidebar(page).getByPlaceholder('Nome do projeto')
    await expect(project).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(project).toBeHidden()
    await expect(sidebar(page)).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E118: navegação cancelada na janela estreita preserva o rascunho e o foco', async () => {
  const h = await launchApp(example())
  try {
    const { page } = h
    await page.setViewportSize(narrow)
    await page.keyboard.press('a')
    const title = page.locator('[data-inline-composer]').getByRole('textbox', { name: 'Nova tarefa' })
    await title.fill('Texto ainda aberto')
    await openSide(page).click({ timeout: 2200 })
    await button(sidebar(page), 'Visual').click()
    const prompt = page.getByRole('alertdialog', { name: 'Descartar a tarefa?' })
    await button(prompt, 'Cancelar').click()
    await expect(title).toHaveJSProperty('textContent', 'Texto ainda aberto')
    await expect(page.getByRole('heading', { level: 1, name: 'Entrada' })).toBeVisible()
    await expect(sidebar(page)).toBeHidden()
    await expect(title).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E118: a janela principal aceita o tamanho compacto e o restaura', async () => {
  const profile = example()
  let h = await launchApp(profile)
  const dimensions = () => h.page.evaluate(() => [window.innerWidth, window.innerHeight])
  try {
    const windowHandle = await h.app.browserWindow(h.page)
    const minimum = await windowHandle.evaluate((win) => win.getMinimumSize())
    expect(minimum[0]).toBeLessThanOrEqual(680)
    expect(minimum[1]).toBeLessThanOrEqual(480)
    await windowHandle.evaluate((win) => win.setContentSize(680, 480))
    await expect.poll(dimensions).toEqual([680, 480])
    await expect(openSide(h.page)).toBeVisible()
    // With the default tray setting, closing saves the normal bounds.
    await windowHandle.evaluate((win) => win.close())
    await closeApp(h, true)
    h = await launchApp(profile, { keepStartPage: true })
    await expect.poll(dimensions).toEqual([680, 480])
    await expect(openSide(h.page)).toBeVisible()
    await openSide(h.page).click()
    await expect(button(sidebar(h.page), 'Buscar')).toBeInViewport({ ratio: 1 })
  } finally {
    await closeApp(h)
  }
})

test('E118: A e Shift+A saem da lateral compacta', async () => {
  const h = await launchApp(example())
  try {
    const { page } = h
    await page.setViewportSize(narrow)
    await expect(openSide(page)).toBeVisible()
    for (const key of ['a', 'Shift+a']) {
      await page.keyboard.press('m')
      await expect(closeSide(page)).toBeFocused()
      await page.keyboard.press(key)
      const title = page.locator('[data-inline-composer]').getByRole('textbox', { name: 'Nova tarefa' })
      await expect(title).toBeFocused({ timeout: 2100 })
      await title.pressSequentially('Teste')
      await expect(title).toHaveJSProperty('textContent', 'Teste')
      await title.fill('')
      await title.press('Escape')
      await expect(title).toBeHidden()
    }
  } finally {
    await closeApp(h)
  }
})

test('E118: histórico por teclado fecha a barra e expõe a visão de destino', async () => {
  const h = await launchApp(example())
  try {
    const { page } = h
    await page.setViewportSize(narrow)
    await openSide(page).click()
    await button(sidebar(page), 'Visual').click()
    for (const [key, name] of [['Alt+ArrowLeft', 'Entrada'], ['Alt+ArrowRight', 'Visual']]) {
      await page.keyboard.press('m')
      await expect(closeSide(page)).toBeFocused()
      await page.keyboard.press(key)
      await expect(page.getByRole('heading', { level: 1, name })).toBeVisible({ timeout: 2100 })
      await expect(sidebar(page)).toBeHidden()
    }
  } finally {
    await closeApp(h)
  }
})

test('E118: Esc cancela o projeto sem perder a seleção atrás da lateral', async () => {
  const h = await launchApp(example())
  try {
    const { page } = h
    await page.setViewportSize(narrow)
    await expect(openSide(page)).toBeVisible()
    const selected = page.getByRole('toolbar', { name: 'Ações em lote' })
    await row(page, 'x').locator('[data-row-focus]').press('x')
    await expect(selected).toContainText('1 selecionada')
    await page.keyboard.press('m')
    await expect(closeSide(page)).toBeFocused()
    await page.keyboard.press('Alt+p')
    const project = sidebar(page).getByPlaceholder('Nome do projeto')
    await expect(project).toBeFocused()
    await project.press('Escape')
    await expect(project).toBeHidden({ timeout: 2100 })
    await expect(sidebar(page)).toBeVisible()
    await closeSide(page).click()
    await expect(selected).toContainText('1 selecionada')
    await page.keyboard.press('Escape')
    await expect(selected).toBeHidden()
    await page.setViewportSize(wide)
    await expect(openSide(page)).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('reado.sidebarOpen'))).toBe('false')
  } finally {
    await closeApp(h)
  }
})

test('E118: F6 mostra os destinos, rola e recolhe ao devolver ou soltar a tarefa', async () => {
  const h = await launchApp(example((builder) => {
    for (let i = 1; i <= 12; i++) builder.project('p' + i, 'Destino ' + i)
  }))
  try {
    const { page } = h
    const source = row(page, 'x').locator('[data-row-focus]')
    const pref = () => page.evaluate(() => localStorage.getItem('reado.sidebarOpen'))
    const before = await pref()
    await page.setViewportSize(narrow)
    await expect(openSide(page)).toBeVisible()
    for (const key of ['F6', 'Escape', 'Space']) {
      await source.press('Shift+Space')
      await expect(page.locator('[aria-live]').filter({ hasText: /está sobre/ })).toBeVisible()
      await page.keyboard.press('F6')
      const live = page.locator('[data-sidebar-drop-live]')
      await expect(live).toContainText('Na barra lateral:', { timeout: 2000 })
      const target = sidebar(page).locator('[data-drop-target="project:p12"]')
      for (let step = 0; step < 18 && !(await target.getAttribute('data-drop-over')); step++) {
        await page.keyboard.press('ArrowDown')
      }
      await expect(target).toHaveAttribute('data-drop-over', 'true')
      await expect(target).toBeInViewport({ ratio: 1 })
      await page.keyboard.press(key)
      await expect(sidebar(page)).toBeHidden()
      if (key === 'F6') await page.keyboard.press('Escape')
      await expect(page.locator('[class*="dragPreview"]')).toHaveCount(0)
      expect(await pref()).toBe(before)
      if (key !== 'Space') await expect(source).toBeVisible()
    }
    await expect(source).toHaveCount(0)
    await openSide(page).click()
    await sidebar(page).locator('[data-drop-target="project:p12"]').click()
    await expect(source).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E118: alargar a janela não passa a seleção à frente da busca', async () => {
  const h = await launchApp(example())
  try {
    const { page } = h
    await page.setViewportSize(narrow)
    await expect(openSide(page)).toBeVisible()
    await row(page, 'x').locator('[data-row-focus]').press('x')
    const selected = page.getByRole('toolbar', { name: 'Ações em lote' })
    await expect(selected).toContainText('1 selecionada')
    await page.keyboard.press('m')
    await button(sidebar(page), 'Buscar').click()
    const search = page.getByRole('dialog', { name: 'Buscar' })
    await expect(search).toBeVisible()
    await page.setViewportSize({ width: 751, height: 480 })
    await expect(page.locator('main')).not.toHaveAttribute('inert')
    await page.keyboard.press('Escape')
    await expect(search).toBeHidden({ timeout: 2100 })
    await expect(selected).toContainText('1 selecionada')
  } finally {
    await closeApp(h)
  }
})

for (const disappear of [false, true]) {
  const action = disappear ? 'arquiva o projeto e cancela a soltura' : 'reordena os projetos e mantém o destino'
  test('E118: outra janela ' + action + ' durante o arraste', async () => {
    const h = await launchApp(example(b => b.project('p2', 'Segundo projeto')))
    try {
      const { page, app } = h
      const opened = app.waitForEvent('window')
      await page.keyboard.press('Control+Shift+N')
      const other = await opened
      await expect(other.getByRole('main').getByRole('heading', { level: 1 })).toContainText('Entrada')
      await page.bringToFront()
      await page.setViewportSize(narrow)
      await expect(openSide(page)).toBeVisible()
      const source = row(page, 'x').locator('[data-row-focus]')
      await source.press('Shift+Space')
      await expect(page.locator('[aria-live]').filter({ hasText: /está sobre/ })).toBeVisible()
      await page.keyboard.press('F6')
      const targets = sidebar(page).locator('[data-drop-target^="project:"]')
      const visual = sidebar(page).locator('[data-drop-target="project:p"]')
      await expect(targets.first()).toHaveText('Visual')
      for (let step = 0; step < 5 && !(await visual.getAttribute('data-drop-over')); step++) {
        await page.keyboard.press('ArrowDown')
      }
      await expect(visual).toHaveAttribute('data-drop-over', 'true')
      if (disappear) {
        const result = await other.evaluate(() => (window as typeof window & { rea: DesktopApi }).rea.archive.archiveProject('p'))
        expect(result.ok).toBe(true)
        await expect(visual).toHaveCount(0)
      } else {
        const result = await other.evaluate(() => (window as typeof window & { rea: DesktopApi }).rea.projects.reorder({
          items: [{ id: 'p2', childOrder: 0 }, { id: 'p', childOrder: 1 }]
        }))
        expect(result.ok).toBe(true)
        await expect(visual).toHaveAttribute('data-drop-over', 'true')
      }
      await expect(targets.first()).toHaveText('Segundo projeto')
      await page.keyboard.press('Space')
      await expect(page.locator('[class*="dragPreview"]')).toHaveCount(0)
      if (disappear) {
        // A reload checks the committed destination independently of the optimistic view.
        await page.reload()
        await expect(page.getByRole('main')).toBeVisible()
        if (await openSide(page).isVisible()) await openSide(page).click()
        await sidebar(page).getByRole('button', { name: /^Entrada/ }).click()
      } else {
        await expect(source).toHaveCount(0)
        await openSide(page).click()
        await visual.click()
      }
      await expect(source).toBeVisible({ timeout: 2100 })
      await other.close()
    } finally {
      await closeApp(h)
    }
  })
}

test('E118: Hoje mostra o dia, preserva o grupo e limita a identificação de projetos', async () => {
  const name = 'Projeto para validar nomes muito longos '.repeat(4).trim()
  const h = await launchApp(example(b => {
    b.project('other', name).task('overdue', 'Tarefa anterior', { project_id: 'other', due_date: '2001-05-01' })
    for (let i = 1; i <= 24; i++) b.task('more' + i, 'Linha ' + i, { project_id: 'other' })
  }))
  try {
    const { page } = h
    await page.setViewportSize(wide)
    const today = sidebar(page).getByRole('button', { name: /^Hoje/ })
    await today.click()
    const heading = page.getByRole('heading', { level: 1, name: 'Hoje' })
    const group = page.locator('[data-group]').first()
    const header = group.locator('button[aria-expanded]').first()
    const task = row(page, 'overdue')
    expect.soft((await box(header.locator('..'))).slice(1)).toEqual([140, 832, 33])
    expect.soft((await box(task)).slice(1)).toEqual([173, 800, 59])
    const badge = task.getByText(name, { exact: true })
    expect.soft((await box(badge))[2]).toBeLessThanOrEqual(180)
    await expect.soft(badge).toHaveCSS('text-overflow', 'ellipsis', { timeout: 600 })
    for (const root of [today, heading]) {
      const day = await root.evaluate(el => el.querySelector('[data-calendar-day]')?.getAttribute('data-calendar-day'))
      expect.soft(day).toBe(await page.evaluate(() => String(new Date().getDate())))
    }
    await page.setViewportSize(narrow)
    await expect(openSide(page)).toBeVisible()
    const view = page.getByRole('button', { name: 'Mostrar', exact: true })
    expect.soft((await box(view)).slice(2)).toEqual([49, 32])
    await expect(view).toBeInViewport({ ratio: 1 })
    await view.click()
    await expect(view).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await openSide(page).click()
    await sidebar(page).locator('[data-drop-target="project:other"]').click()
    const project = page.getByRole('heading', { name, level: 1 })
    await expect(project).toBeVisible()
    await expect.soft(project.getByText(name, { exact: true })).toHaveCSS('text-overflow', 'ellipsis', { timeout: 600 })
    expect.soft((await box(page.getByText('Adicionar uma descrição', { exact: true }).first()))[1]).toBe(107)
    expect.soft((await box(task))[1]).toBe(145)
    expect(await page.locator('main').evaluate(el => el.scrollWidth)).toBe(narrow.width)
    await row(page, 'more24').scrollIntoViewIfNeeded()
    const small = page.locator('main header [aria-hidden="true"]').filter({ hasText: name }).first()
    await expect(small).toBeVisible()
    const path = page.locator('main header nav')
    for (const width of [680, 751, 1440]) {
      await page.setViewportSize({ width, height: 480 })
      if (width === 751) {
        await expect(openSide(page)).toBeVisible()
        await openSide(page).click()
      }
      await expect(sidebar(page)).toBeVisible({ visible: width > 750 })
      // The drawer takes 300 ms to slide into place. Its visibility alone
      // does not mean the content or the breadcrumb has stopped moving.
      const x = width > 750 ? 280 : 0
      await expect.poll(async () => (await box(page.getByRole('main'))).slice(0, 3))
        .toEqual([x, 0, width - x])
      const bounds = await small.evaluate((title, { nav, control }) => {
        const rect = title.getBoundingClientRect()
        return {
          left: rect.left,
          right: rect.right,
          pathEnd: nav.getBoundingClientRect().right,
          actionStart: control.getBoundingClientRect().left
        }
      }, { nav: await path.elementHandle(), control: await view.elementHandle() })
      expect.soft(bounds.left).toBeGreaterThanOrEqual(bounds.pathEnd)
      expect.soft(bounds.right).toBeLessThanOrEqual(bounds.actionStart)
      await view.click({ trial: true })
    }
  } finally {
    await closeApp(h)
  }
})

const searchDialog = (page: Page) => page.getByRole('dialog', { name: 'Buscar', exact: true })
const detailsDialog = (page: Page) => page.getByRole('dialog', { name: 'Detalhes da tarefa' })
const titleField = (dialog: Locator) => dialog.getByRole('textbox', { name: 'Conteúdo da tarefa' })
const transitionWidth = 750

function dialogProfile(): string {
  return example(b => {
    b.task('detail', 'Uma tarefa para inspecionar', { priority: 1, due_date: '2040-01-10' })
    for (let i = 1; i <= 18; i++) b.task('step' + i, 'Etapa de trabalho ' + i, { parent_id: 'detail' })
  })
}

for (const scheme of ['light', 'dark'] as const) {
  const dark = scheme === 'dark'
  const surface = dark ? 'rgb(31, 31, 31)' : 'rgb(255, 255, 255)'
  const pane = dark ? 'rgb(38, 38, 38)' : 'rgb(252, 250, 248)'

  test('E119: campo, rolagem, grupos e resultado da busca em ' + scheme, async () => {
    const h = await launchApp(example())
    try {
      const { page } = h
      await page.setViewportSize(wide)
      await page.emulateMedia({ colorScheme: scheme })
      await page.keyboard.press('Control+k')
      const search = searchDialog(page)
      await expect.poll(() => box(search), { timeout: 2200 }).toEqual([395, 202, 650, dark ? 452 : 450])
      await expect(search).toHaveCSS('background-color', surface)
      await expect(search).toHaveCSS('border-radius', '10px')
      const input = search.getByRole('combobox')
      await expect(input).toBeFocused()
      expect(await box(input)).toEqual(dark ? [424, 203, 562, 50] : [423, 202, 564, 50])
      await expect(input).toHaveCSS('font-size', '16px')
      await expect(search.getByText('Ctrl K', { exact: true }).first()).toBeVisible()
      const results = search.getByRole('listbox')
      const heading = results.getByText('Navegação', { exact: true })
      await typeStyle(heading, 12, 20, 400)
      const option = results.getByRole('option').first()
      expect(await box(option)).toEqual(dark ? [396, 290, 633, 42] : [395, 289, 635, 42])
      await input.press('ArrowDown')
      const active = results.getByRole('option', { selected: true })
      await expect(active).toHaveCSS('border-left-width', '2px')
      await expect(active).toHaveCSS('background-color', dark ? 'rgb(54, 54, 54)' : 'rgb(238, 238, 238)')
      await page.setViewportSize(narrow)
      await expect.poll(() => box(search)).toEqual([32, 93, 616, 355])
      const count = await results.getByRole('option').count()
      expect(count).toBeGreaterThan(9)
      for (let i = 0; i <= count; i++) await page.keyboard.press('ArrowDown')
      const last = results.getByRole('option').last()
      await expect(last).toHaveAttribute('aria-selected', 'true')
      await expect(last).toBeInViewport({ ratio: 0.99 })
      await expect(input).toHaveAttribute('aria-activedescendant', (await last.getAttribute('id'))!)
      await expect(input).toBeFocused()
      await page.keyboard.press('ArrowUp')
      await expect(results.getByRole('option').nth(count - 2)).toHaveAttribute('aria-selected', 'true')
      await input.fill('XYZ-nenhum-5992')
      await expect(results.getByRole('option')).toHaveCount(1)
      await expect.poll(async () => (await box(search))[3]).toBe(dark ? 95 : 93)
      await button(search, 'Limpar a busca').click()
      await expect(input).toHaveValue('')
      await expect(input).toBeFocused()
      await expect(results.getByRole('option').first()).toBeInViewport({ ratio: 1 })
      await expect(results).toHaveJSProperty('scrollTop', 0)
      await input.press('Escape')
      await expect(search).toBeHidden()
    } finally {
      await closeApp(h)
    }
  })

  test('E119: detalhes, propriedades e comentário em ' + scheme, async () => {
    const h = await launchApp(dialogProfile())
    try {
      const { page } = h
      await page.setViewportSize(wide)
      await page.emulateMedia({ colorScheme: scheme })
      await row(page, 'detail').locator('[data-row-focus]').click()
      const dialog = detailsDialog(page)
      await expect.poll(() => box(dialog)).toEqual([288, 64, 864, 772])
      const header = dialog.locator('header')
      expect(await box(header)).toEqual([288, 64, 864, 48])
      await expect(dialog).toHaveCSS('background-color', surface)
      await expect(dialog.locator('..')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0.4)')
      for (const [x, name] of [[1000, 'Tarefa anterior'], [1032, 'Próxima tarefa'], [1072, 'Mais ações'], [1112, 'Fechar detalhes']] as const) {
        expect(await box(button(header, name))).toEqual([x, 72, 32, 32])
      }
      expect(await box(button(dialog, 'Concluir tarefa').first())).toEqual([304, 128, 24, 24])
      const title = titleField(dialog)
      await typeStyle(title, 20, 22, 600)
      await expect(title).toHaveCSS('letter-spacing', '-0.15px')
      expect((await box(title)).slice(0, 2)).toEqual([339, 128])
      const desc = dialog.getByRole('textbox', { name: 'Descrição da tarefa' })
      expect((await box(desc)).slice(0, 2)).toEqual([339, 158])
      await typeStyle(desc, 14, 21, 400)
      const side = dialog.locator('aside')
      expect(await box(side)).toEqual([892, 113, 260, 723])
      await expect(side).toHaveCSS('background-color', pane)
      const project = dialog.getByRole('button', { name: /^Projeto:/ })
      expect(await box(project)).toEqual([908, 157, 228, 28])
      await typeStyle(project, 12, 28, 400)
      const first = dialog.locator('[data-task-id=step1]')
      expect((await box(first)).slice(0, 2)).toEqual([340, 224])
      expect((await box(first))[3]).toBe(43)
      await expect(button(dialog, 'Comentar')).toBeInViewport({ ratio: 1 })
      await page.setViewportSize({ width: transitionWidth + 1, height: 480 })
      await expect.poll(async () => (await box(side))[2]).toBe(260)
      await page.setViewportSize({ width: transitionWidth, height: 480 })
      await expect.poll(async () => (await box(project))[3]).toBe(40)
      await page.setViewportSize(narrow)
      await expect.poll(() => box(dialog)).toEqual([32, 64, 616, 352])
      expect((await box(title)).slice(0, 2)).toEqual([83, 128])
      expect(await box(project)).toEqual([44, 191, 577, 40])
      await typeStyle(project, 14, 32, 400)
      const sub = dialog.locator('[data-task-id=step18]')
      await sub.scrollIntoViewIfNeeded()
      await expect(sub).toBeInViewport({ ratio: 0.99 })
      await expect(button(dialog, 'Comentar')).toBeInViewport({ ratio: 1 })
      await expect(button(header, 'Fechar detalhes')).toBeInViewport({ ratio: 1 })
      await expect(project).not.toBeInViewport()
      await project.click()
      await expect(page.getByRole('dialog', { name: 'Mover tarefa' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(project).toBeFocused()
    } finally {
      await closeApp(h)
    }
  })

  test('E119: tamanho, navegação e controles de Configurações em ' + scheme, async () => {
    const h = await launchApp(example())
    try {
      const { page } = h
      await page.setViewportSize(wide)
      await page.emulateMedia({ colorScheme: scheme })
      const dialog = await openPreferences(page, 'Geral')
      const nav = dialog.getByRole('navigation')
      await expect.poll(() => box(dialog)).toEqual([190, 64, 1060, 772])
      expect(await box(nav)).toEqual([190, 64, 220, 772])
      await expect(nav).toHaveCSS('background-color', pane)
      await expect(dialog).toHaveCSS('background-color', surface)
      await expect(dialog.locator('..')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0.4)')
      await typeStyle(nav.getByRole('heading'), 16, 23, 600)
      const field = nav.getByRole('combobox', { name: 'Buscar' })
      expect(await box(field.locator('..'))).toEqual([202, 112, 196, 32])
      expect(await box(field)).toEqual([227, 112, 170, 33])
      await typeStyle(field, 14, 21, 400)
      const general = button(nav, 'Geral')
      expect(await box(general)).toEqual([202, 156, 196, 32])
      await typeStyle(general, 14, 21, 400)
      const select = dialog.locator('select').first()
      expect(await box(select)).toEqual([426, 156, 400, 32])
      await typeStyle(select, 14, 21, 400)
      const timezone = dialog.locator('select:disabled').first()
      expect(await box(timezone)).toEqual([426, 370, 400, 32])
      const close = button(dialog, 'Fechar')
      expect(await box(close)).toEqual([1210, 72, 32, 32])
      const toggle = dialog.locator('button[aria-pressed]').first()
      expect((await box(toggle)).slice(2)).toEqual([32, 18])
      const thumb = toggle.locator('span').first()
      expect((await box(thumb)).slice(2)).toEqual([12, 12])
      const prior = await toggle.getAttribute('aria-pressed')
      await toggle.click()
      await expect(toggle).toHaveAttribute('aria-pressed', String(prior !== 'true'))
      await expect.poll(async () => (await box(thumb))[0] - (await box(toggle))[0]).toBe(prior === 'true' ? 3 : 17)
      await toggle.click()
      await expect(toggle).toHaveAttribute('aria-pressed', prior!)
      for (const [width, size] of [[1200, 1060], [1199, 960], [1001, 937], [1000, 768], [680, 616]]) {
        await page.setViewportSize({ width, height: 480 })
        await expect.poll(async () => (await box(dialog)).slice(1)).toEqual([64, size, 352])
      }
      expect((await box(select))[2]).toBe(349)
      await expect(close).toBeInViewport({ ratio: 1 })
      await expect(general).toBeInViewport({ ratio: 1 })
      const last = nav.getByRole('button').last()
      await last.click()
      await expect(last).toBeInViewport({ ratio: 1 })
      await expect(close).toBeInViewport({ ratio: 1 })
      await general.click()
      await expect(select).toBeInViewport({ ratio: 1 })
    } finally {
      await closeApp(h)
    }
  })
}

test('E119: em 660 px a lista das configurações abre sobre a seção e devolve o foco', async () => {
  const h = await launchApp(example())
  try {
    const { page } = h
    const dialog = await openPreferences(page, 'Geral')
    const nav = dialog.getByRole('navigation')
    await page.setViewportSize({ width: 661, height: 480 })
    await expect(nav).toBeVisible()
    await page.setViewportSize({ width: 660, height: 480 })
    await expect(nav).toBeHidden({ timeout: 1800 })
    const toggle = button(dialog, 'Abrir a barra lateral')
    await toggle.click()
    await expect(nav).toBeFocused()
    expect(await box(nav)).toEqual([32, 64, 596, 352])
    await page.keyboard.press('Shift+Tab')
    await expect(nav.getByRole('button').last()).toBeFocused({ timeout: 1700 })
    await page.keyboard.press('Escape')
    await expect(dialog).toBeVisible()
    await expect(nav).toBeHidden()
    await expect(toggle).toBeFocused()
    await toggle.click()
    const field = nav.getByRole('combobox', { name: 'Buscar' })
    await field.fill('Tema')
    await nav.getByRole('option', { name: /Tema/ }).click()
    await expect(nav).toBeHidden()
    await expect(dialog.getByRole('heading', { name: 'Tema', exact: true })).toBeVisible()
    await expect(toggle).toBeFocused()
    await toggle.click()
    await field.fill('')
    await button(nav, 'Barra lateral').click()
    await expect(dialog.getByRole('heading', { name: 'Barra lateral', exact: true })).toBeVisible()
    await toggle.click()
    await page.setViewportSize(wide)
    await expect(nav).toBeVisible()
    await expect(toggle).toBeHidden()
    await expect(button(nav, 'Barra lateral')).toHaveAttribute('aria-current', 'page')
    await expect(dialog.getByRole('heading', { name: 'Barra lateral', exact: true })).toBeVisible()
    await page.setViewportSize({ width: 660, height: 480 })
    await toggle.click()
    await expect(nav).toBeFocused()
    // Escape can arrive before the media change reaches React.
    await page.setViewportSize(wide)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden({ timeout: 1800 })
  } finally {
    await closeApp(h)
  }
})

test('E119: em janela curta todas as seções têm rolagem própria e controles acessíveis', async () => {
  const h = await launchApp(example())
  try {
    const { page } = h
    const dialog = await openPreferences(page, 'Geral')
    await page.setViewportSize(narrow)
    const sections = dialog.getByRole('navigation').getByRole('button')
    const count = await sections.count()
    expect(count).toBeGreaterThanOrEqual(10)
    const area = dialog.locator('[data-preferences-section]')
    const close = button(dialog, 'Fechar')
    for (let i = 0; i < count; i++) {
      const section = sections.nth(i)
      await section.click()
      await expect(section).toHaveAttribute('aria-current', 'page')
      await expect(area).toHaveJSProperty('scrollTop', 0)
      const info = await area.evaluate(el => [el.clientHeight, el.scrollWidth - el.clientWidth])
      expect.soft(info, 'Seção ' + i).toEqual([303, 0])
      if (i === 0) {
        expect(await area.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true)
        await area.hover()
        await page.mouse.wheel(0, 2000)
        await expect.poll(() => area.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
        await expect(area.locator('button, select, input').last()).toBeInViewport({ ratio: 1 })
      } else {
        await area.evaluate(el => { el.scrollTop = el.scrollHeight })
      }
      await expect(close).toBeInViewport({ ratio: 1 })
      await expect(section).toBeInViewport({ ratio: 1 })
    }
  } finally {
    await closeApp(h)
  }
})

test('E119: Enter na busca acompanha a consulta atual, inclusive sem aguardar a renderização anterior', async () => {
  const h = await launchApp(dialogProfile())
  try {
    const { page } = h
    await page.setViewportSize(narrow)
    await page.keyboard.press('Control+k')
    const find = searchDialog(page)
    const field = find.locator('input')
    await field.fill('Título curto')
    await expect(find.getByText('Título curto').first()).toBeVisible()
    await field.evaluate(async (el) => {
      ;(el as HTMLInputElement).select()
      document.execCommand('insertText', false, 'Texto de teste')
      await Promise.resolve()
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    })
    await expect(titleField(detailsDialog(page))).toHaveJSProperty('textContent', 'Texto de teste', { timeout: 2500 })
  } finally {
    await closeApp(h)
  }
})

test('E119: o nono resultado deve aparecer inteiro ao navegar com as setas', async () => {
  const h = await launchApp(dialogProfile())
  try {
    const { page } = h
    await page.setViewportSize(narrow)
    await page.keyboard.press('Control+k')
    const find = searchDialog(page)
    const field = find.locator('input')
    await field.fill('Etapa de trabalho')
    await expect(find.getByText('Etapa de trabalho 9', { exact: true })).toBeAttached()
    for (let i = 0; i < 9; i++) await field.press('ArrowDown')
    const selected = find.getByRole('option').nth(8)
    await expect(selected).toHaveAttribute('aria-selected', 'true')
    await expect(selected).toBeInViewport({ ratio: 0.99, timeout: 2000 })
    const label = await selected.innerText()
    await field.press('Enter')
    await expect(titleField(detailsDialog(page))).toHaveJSProperty('textContent', label.split('\n')[0].trim())
  } finally {
    await closeApp(h)
  }
})

test('E119: um comentário da consulta anterior não intercepta o próximo comando', async () => {
  const h = await launchApp(example(b => b.comment('note', 'x', 'Cenoura e beterraba', { search_text: 'cenoura e beterraba' })))
  try {
    const { page } = h
    await page.keyboard.press('Control+k')
    const dialog = searchDialog(page)
    const field = dialog.getByRole('combobox')
    await field.fill('beterraba')
    await expect(dialog.getByRole('option', { name: /Título curto/ })).toBeVisible()
    await field.evaluate(async el => {
      ;(el as HTMLInputElement).select()
      document.execCommand('insertText', false, 'Ir para Em breve')
      await Promise.resolve()
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    })
    await expect(page.getByRole('heading', { name: 'Em breve', level: 1 })).toBeVisible({ timeout: 2200 })
    await expect(detailsDialog(page)).toBeHidden()
  } finally {
    await closeApp(h)
  }
})

test('E119: o resultado selecionado acompanha a redução da janela', async () => {
  const h = await launchApp(dialogProfile())
  try {
    const { page } = h
    await page.setViewportSize(wide)
    await page.keyboard.press('Control+k')
    const dialog = searchDialog(page)
    const field = dialog.getByRole('combobox')
    await field.fill('Etapa de trabalho')
    const ninth = dialog.getByRole('option').nth(8)
    await expect(ninth).toContainText('Etapa de trabalho')
    for (let i = 0; i < 9; i++) await field.press('ArrowDown')
    await expect(ninth).toHaveAttribute('aria-selected', 'true')
    await expect(ninth).toBeInViewport({ ratio: 0.99 })
    const target = await field.getAttribute('aria-activedescendant')
    await page.setViewportSize(narrow)
    await expect(ninth).toBeInViewport({ ratio: 0.99, timeout: 1800 })
    await expect(field).toHaveAttribute('aria-activedescendant', target!)
  } finally {
    await closeApp(h)
  }
})

test('E119: a busca das configurações mantém a digitação em 661, 660 e 661 px', async () => {
  const h = await launchApp(example())
  try {
    const { page } = h
    const dialog = await openPreferences(page, 'Geral')
    const nav = dialog.getByRole('navigation')
    const field = nav.getByRole('combobox', { name: 'Buscar' })
    await page.setViewportSize({ width: 661, height: 480 })
    await field.fill('fu')
    await page.setViewportSize({ width: 660, height: 480 })
    await expect.poll(async () => (await box(nav))[2]).toBe(596)
    await expect(field).toBeFocused({ timeout: 1500 })
    await page.keyboard.type('so')
    await page.setViewportSize({ width: 661, height: 480 })
    await expect.poll(async () => (await box(nav))[2]).toBe(220)
    await expect(field).toBeFocused({ timeout: 1500 })
    await page.keyboard.type(' hor')
    await expect(field).toHaveValue('fuso hor')
    await expect(button(nav, 'Geral')).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E119: rascunho de comentário e foco ao alternar larguras no detalhe', async () => {
  const h = await launchApp(dialogProfile())
  try {
    const { page } = h
    await page.setViewportSize(wide)
    await row(page, 'detail').locator('[data-row-focus]').click()
    const dialog = detailsDialog(page)
    const pill = button(dialog, 'Comentar')
    await expect.poll(async () => (await box(pill)).slice(2)).toEqual([502, 30])
    await pill.click()
    const draft = dialog.getByRole('textbox', { name: 'Adicionar comentário' })
    const note = 'Ainda sem enviar'
    await draft.fill(note)
    for (const size of [narrow, wide, { width: 600, height: 480 }]) {
      await page.setViewportSize(size)
      await expect(draft).toBeFocused()
      await expect(draft).toHaveJSProperty('textContent', note)
      await expect(draft).toBeInViewport({ ratio: 1 })
      await expect(button(dialog, 'Cancelar')).toBeInViewport({ ratio: 1 })
      await expect(button(dialog, 'Comentar')).toBeInViewport({ ratio: 1 })
    }
    await button(dialog, 'Cancelar').click()
    await expect(dialog.getByText(note)).toHaveCount(0)
    await expect(draft).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E119: a troca de tarefa volta ao início do detalhe em janela baixa', async () => {
  const h = await launchApp(example(b => {
    b.task('detail', 'Uma tarefa para inspecionar')
    for (let i = 1; i <= 18; i++) b.task('step' + i, 'Etapa de trabalho ' + i, { parent_id: 'detail' })
    for (let i = 1; i <= 18; i++) b.task('part' + i, 'Parte ' + i, { parent_id: 'step1' })
  }))
  try {
    const { page } = h
    await page.setViewportSize(narrow)
    await row(page, 'detail').locator('[data-row-focus]').click()
    const dialog = detailsDialog(page)
    const title = titleField(dialog)
    await dialog.locator('[data-task-id=step18]').scrollIntoViewIfNeeded()
    await expect(title).not.toBeInViewport()
    await button(dialog, 'Próxima tarefa').click()
    await expect(title).toHaveJSProperty('textContent', 'Etapa de trabalho 1')
    await expect(title).toBeInViewport({ ratio: 1 })
    await dialog.locator('[data-task-id=part18]').scrollIntoViewIfNeeded()
    await button(dialog, 'Tarefa anterior').click()
    await expect(title).toHaveJSProperty('textContent', 'Uma tarefa para inspecionar')
    await expect(title).toBeInViewport({ ratio: 1 })
  } finally {
    await closeApp(h)
  }
})

test('E119: título longo se ajusta e não corta o texto ao editar', async () => {
  const h = await launchApp(example())
  try {
    const { page } = h
    await page.setViewportSize(narrow)
    await row(page, 'x').locator('[data-row-focus]').click()
    const dialog = detailsDialog(page)
    const title = titleField(dialog)
    const value = 'Planejar a ordem de execução das partes que ainda faltam no cronograma'
    await title.fill(value)
    await expect.poll(async () => (await box(title))[3]).toBeGreaterThanOrEqual(44)
    expect(await title.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
    await page.keyboard.press('Escape')
    await expect(title).toHaveJSProperty('textContent', 'Título curto')
    await expect(title).toBeInViewport({ ratio: 1 })
  } finally {
    await closeApp(h)
  }
})

test('E119: o controle de conclusão repete a prioridade e respeita tarefas não concluíveis', async () => {
  const h = await launchApp(example(b => b.task('fixed', '* Cabeçalho fixo').task('p1', 'Prioridade alta', { priority: 1 })))
  try {
    const { page } = h
    const dialog = detailsDialog(page)
    const task = row(page, 'p1')
    const circle = (control: Locator) => control.evaluate(el => {
      const style = getComputedStyle(el, '::before')
      return [style.width, style.height, style.borderWidth, style.borderColor]
    })
    await task.locator('[data-row-focus]').click()
    expect.soft(await circle(button(dialog, 'Concluir tarefa'))).toEqual(await circle(button(task, 'Concluir tarefa')))
    await button(dialog, 'Fechar detalhes').click()
    await row(page, 'fixed').locator('[data-row-focus]').click()
    await expect(dialog).toBeVisible()
    await expect(button(dialog, 'Concluir tarefa')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E119: o seletor de etiquetas continua acessível com o rascunho ao reduzir a janela', async () => {
  const h = await launchApp(dialogProfile())
  try {
    const { page } = h
    await page.setViewportSize(wide)
    await row(page, 'detail').locator('[data-row-focus]').click()
    const dialog = detailsDialog(page)
    const labels = button(dialog, 'Etiquetas')
    await labels.click()
    const input = page.getByRole('combobox', { name: 'Adicionar etiqueta' })
    await input.fill('Amostra')
    for (const size of [narrow, { width: 600, height: 480 }, wide]) {
      await page.setViewportSize(size)
      await expect(input).toBeFocused()
      await expect(input).toHaveValue('Amostra')
      await expect(input).toBeInViewport({ ratio: 1 })
    }
    await page.keyboard.press('Escape')
    await expect(labels).toBeFocused()
    await expect(labels).toBeInViewport({ ratio: 1 })
    await page.setViewportSize(narrow)
    await expect(labels).toBeInViewport({ ratio: 1 })
  } finally {
    await closeApp(h)
  }
})

test('E119: comentar uma subtarefa a partir dos detalhes abre o editor da filha', async () => {
  const h = await launchApp(dialogProfile())
  try {
    const { page } = h
    await page.setViewportSize(narrow)
    await row(page, 'detail').locator('[data-row-focus]').click()
    const dialog = detailsDialog(page)
    const sub = dialog.locator('[data-task-id=step1]')
    await sub.hover()
    await button(sub, 'Comentários da tarefa').click()
    await expect(titleField(dialog)).toHaveJSProperty('textContent', 'Etapa de trabalho 1')
    const input = dialog.getByRole('textbox', { name: 'Adicionar comentário' })
    await expect(input).toBeFocused()
    await input.fill('Uma nota da filha')
    await button(dialog, 'Comentar').click()
    await expect(dialog.getByText('Uma nota da filha', { exact: true })).toBeVisible()
    await button(dialog, 'Tarefa anterior').click()
    await expect(titleField(dialog)).toHaveJSProperty('textContent', 'Uma tarefa para inspecionar')
    await expect(dialog.getByText('Uma nota da filha', { exact: true })).toHaveCount(0)
    await expect(input).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E119: em 680 px as propriedades vazias ficam alinhadas com os valores', async () => {
  const h = await launchApp(example())
  try {
    const { page } = h
    await page.setViewportSize(narrow)
    await row(page, 'x').locator('[data-row-focus]').click()
    const dialog = detailsDialog(page)
    const labels = dialog.locator('aside button > span:first-of-type')
    await expect(labels).toHaveCount(6)
    const offsets = await labels.evaluateAll(items => items.map(item => Math.round(item.getBoundingClientRect().left)))
    expect(offsets).toEqual([82, 82, 82, 82, 82, 82])
  } finally {
    await closeApp(h)
  }
})

test('E119: ao ampliar as configurações o foco continua na seção navegada ou volta à busca', async () => {
  const h = await launchApp(example())
  try {
    const { page } = h
    const dialog = await openPreferences(page, 'Geral')
    const nav = dialog.getByRole('navigation')
    const compact = { width: 600, height: 480 }
    const toggle = button(dialog, 'Abrir a barra lateral')
    await page.setViewportSize(compact)
    await toggle.click()
    const theme = button(nav, 'Tema')
    await theme.focus()
    await page.setViewportSize(narrow)
    await expect(toggle).toBeHidden()
    await expect.soft(theme).toBeFocused({ timeout: 1400 })
    await page.setViewportSize(compact)
    await toggle.click()
    const query = nav.getByRole('combobox', { name: 'Buscar' })
    await query.fill('Tema')
    await page.keyboard.press('Shift+Tab')
    await expect(button(nav, 'Fechar a barra lateral')).toBeFocused()
    await page.setViewportSize(narrow)
    await expect(toggle).toBeHidden()
    await expect(query).toBeFocused({ timeout: 1400 })
    await expect(query).toHaveValue('Tema')
  } finally {
    await closeApp(h)
  }
})

test('E119: o controle focado continua visível quando as propriedades mudam de lugar', async () => {
  const h = await launchApp(dialogProfile())
  try {
    const { page } = h
    await page.setViewportSize(wide)
    await row(page, 'detail').locator('[data-row-focus]').click()
    const reminders = button(detailsDialog(page), 'Lembretes')
    await reminders.focus()
    for (const size of [{ width: 600, height: 480 }, wide, { width: 800, height: 480 }]) {
      await page.setViewportSize(size)
      await expect(reminders).toBeFocused()
      await expect(reminders).toBeInViewport({ ratio: 1, timeout: 1600 })
    }
  } finally {
    await closeApp(h)
  }
})

test('E119: o aviso de recorrência inválida tem contraste legível nos dois temas', async () => {
  const h = await launchApp(example(b => b.task('broken', 'Frequência', {
    is_recurring: 1, recurrence: 'FREQ=QUANDO_DER', due_date: '2040-05-03'
  })))
  try {
    const { page } = h
    await page.setViewportSize(wide)
    await row(page, 'broken').locator('[data-row-focus]').click()
    const side = detailsDialog(page).locator('aside')
    const warning = side.getByText('Recorrência inválida')
    await expect(warning).toBeVisible()
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await expect(side).toHaveCSS('background-color', colorScheme === 'dark' ? 'rgb(38, 38, 38)' : 'rgb(252, 250, 248)')
      expect.soft(await contrast(warning, side)).toBeGreaterThanOrEqual(4.5)
    }
  } finally {
    await closeApp(h)
  }
})

// A short hint can occupy one or two lines at 600 px. Derive its
// dimensions from a separate sample using the platform font (E132b).
async function themeHintSize(page: Page, hint: Locator, available: number) {
  const rect = await hint.evaluate(async (el, width) => {
    const sample = document.createElement('span')
    sample.id = 'theme-font'
    sample.textContent = el.textContent
    sample.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;letter-spacing:normal;' +
      'width:max-content;max-width:' + width + 'px;' +
      'font:400 14px/21px -apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",system-ui,sans-serif'
    document.body.append(sample)
    await document.fonts.ready
    const box = sample.getBoundingClientRect()
    return [Math.round(box.width), box.height]
  }, available)
  const sample = page.locator('#theme-font')
  try {
    const fonts = await renderedFonts(page, sample)
    expect(fonts.length).toBeGreaterThan(0)
    expect(await renderedFonts(page, hint)).toEqual(fonts)
    expect([21, 42]).toContain(rect[1])
    return rect
  } finally {
    await sample.evaluate(el => el.remove())
  }
}

const palettes = [
  ['reado', 'ReaDo', '#fcfaf8', '#262626'],
  ['moonstone', 'Pedra da lua', '#f8f9fc', '#262626'],
  ['tangerine', 'Tangerina', '#fcf9f8', '#272624'],
  ['kale', 'Kale', '#f9faf8', '#262623'],
  ['blueberry', 'Mirtilo', '#f8fafc', '#252627'],
  ['lavender', 'Lavanda', '#f9f9fc', '#262627'],
  ['raspberry', 'Framboesa', '#fbf9f9', '#282525']
] as const

const rgb = (hex: string) => 'rgb(' + hex.slice(1).match(/../g)!.map(pair => parseInt(pair, 16)).join(', ') + ')'

for (const mode of ['light', 'dark'] as const) {
  test('E127: dimensões, seleção e foco das amostras no tema ' + mode, async () => {
    const h = await launchApp(example())
    try {
      const { page } = h
      await page.emulateMedia({ colorScheme: mode, reducedMotion: 'reduce' })
      await page.setViewportSize(wide)
      const prefs = await openPreferences(page, 'Tema')
      const modes = prefs.getByRole('radiogroup', { name: 'Aparência' })
      await expect(modes.getByRole('radio')).toHaveCount(3)
      await expect(modes.getByRole('radio', { name: 'Sistema' })).toBeChecked()
      const grid = prefs.getByRole('radiogroup', { name: 'Seus temas' })
      const samples = grid.getByRole('radio')
      await expect(samples).toHaveCount(7)
      await expect(samples.first()).toBeChecked()
      const hint = prefs.getByText(/^Escolha a aparência e as cores/)
      await typeStyle(hint, 14, 21, 400)
      for (const [width, height, columns, left, available] of [
        [600, 480, 2, 48, 489], [680, 480, 1, 268, 349], [751, 550, 2, 268, 420],
        [1024, 768, 3, 268, 708], [1440, 900, 3, 426, 808], [1920, 1080, 3, 666, 808]
      ]) {
        await page.setViewportSize({ width, height })
        const [hintWidth, hintHeight] = await themeHintSize(page, hint, available)
        await expect.poll(() => box(hint)).toEqual([left, 129, hintWidth, hintHeight])
        const top = 289 + (hintHeight - 21)
        await expect.poll(() => samples.evaluateAll(els => els.map(el => {
          const { x, y, width, height } = el.getBoundingClientRect()
          return [x, y, width, height].map(Math.round)
        }))).toEqual(palettes.map((_, i) => [left + 216 * (i % columns), top + 100 * Math.floor(i / columns), 200, 84]))
        const [x, y, w, h] = await box(modes)
        expect([x, y, h]).toEqual([left, top - 73, 36])
        expect(w).toBeLessThanOrEqual(300)
        await typeStyle(modes.getByRole('radio').first(), 14, 22, 600)
        expect(await grid.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      }
      for (const [i, [, name]] of palettes.entries()) {
        const sample = samples.nth(i)
        await expect(sample).toHaveAccessibleName(name)
        await expect(sample).toHaveCSS('border-radius', '12px')
        await typeStyle(sample.getByText(name, { exact: true }), 12, 20, 700)
        const mini = sample.locator('[aria-hidden="true"]').first()
        expect((await box(mini)).slice(2)).toEqual([44, 82])
        expect(await mini.locator(':scope > *').evaluateAll(els => els.map(el => {
          const { width, height } = el.getBoundingClientRect()
          return [width, height]
        }))).toEqual(Array(4).fill([36, 8]))
      }
      await page.setViewportSize(narrow)
      const system = modes.getByRole('radio', { name: 'Sistema' })
      await system.focus()
      await page.keyboard.press('ArrowRight')
      await expect(modes.getByRole('radio', { name: 'Claro' })).toBeChecked()
      await page.keyboard.press('ArrowLeft')
      await expect(system).toBeChecked()
      await page.keyboard.press('Tab')
      await expect(samples.first()).toBeFocused()
      await page.keyboard.press('ArrowRight')
      await expect(samples.nth(1)).toBeFocused()
      await expect(samples.nth(1)).toBeChecked()
      await page.keyboard.press('Tab')
      await expect(prefs.getByRole('navigation').getByRole('combobox', { name: 'Buscar' })).toBeFocused()
      await page.keyboard.press('Shift+Tab')
      await expect(samples.nth(1)).toBeFocused()
      await page.keyboard.press('End')
      await expect(samples.last()).toBeChecked()
      await expect(samples.last()).toBeFocused()
      await expect(samples.last()).toBeInViewport({ ratio: 1 })
      await expect(samples.last()).toHaveCSS('outline-style', 'solid')
      await page.keyboard.press('ArrowDown')
      await expect(samples.first()).toBeChecked()
      await page.keyboard.press('ArrowLeft')
      await expect(samples.last()).toBeChecked()
      await page.keyboard.press('Home')
      await expect(samples.first()).toBeChecked()
      await expect(samples.first()).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('Escape')
      await expect(prefs).toBeHidden()
    } finally {
      await closeApp(h)
    }
  })

  test('E127: sete cores com texto legível e datas estáveis no tema ' + mode, async () => {
    const h = await launchApp(example())
    try {
      const { page } = h
      await page.emulateMedia({ colorScheme: mode, reducedMotion: 'reduce' })
      await page.setViewportSize(wide)
      const root = page.locator('html')
      const side = sidebar(page)
      const inbox = side.getByRole('button', { name: /^Entrada/ })
      const add = side.getByRole('button', { name: /^Adicionar tarefa/ })
      const activeColors = new Set<string>()
      const semantic = () => root.evaluate(el => {
        const c = getComputedStyle(el)
        return ['--date-today', '--date-overdue', '--priority-1', '--priority-2', '--priority-3', '--priority-4']
          .map(key => c.getPropertyValue(key))
      })
      const baseline = await semantic()
      for (const [id, name, light, dark] of palettes) {
        const prefs = await openPreferences(page, 'Tema')
        const choice = prefs.getByRole('radio', { name, exact: true })
        await choice.click()
        await expect(choice).toBeChecked()
        await expect(prefs.getByRole('radiogroup', { name: 'Seus temas' }).getByRole('radio', { checked: true })).toHaveCount(1)
        await expect(root).toHaveAttribute('data-palette', id)
        const title = choice.getByText(name, { exact: true })
        expect(await contrast(title, choice), name).toBeGreaterThanOrEqual(4.5)
        await expect(root).toHaveAttribute('data-theme', mode)
        await expect(prefs.getByRole('radio', { name: 'Sistema' })).toBeChecked()
        await page.keyboard.press('Escape')
        await expect(prefs).toBeHidden()
        await page.mouse.move(1050, 850)
        await expect(side).toHaveCSS('background-color', rgb(mode === 'dark' ? dark : light))
        expect(await contrast(inbox, inbox), name).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(inbox.getByText(/^\d+$/), inbox), name).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(add, side), name).toBeGreaterThanOrEqual(4.5)
        const plus = add.locator('svg').first()
        expect.soft(await contrast(plus, plus), name).toBeGreaterThanOrEqual(3)
        activeColors.add(await inbox.evaluate(el => getComputedStyle(el).backgroundColor))
        expect(await semantic()).toEqual(baseline)
        await add.click()
        const quick = page.getByRole('dialog', { name: 'Adicionar tarefa' })
        await quick.getByRole('textbox', { name: 'Adicionar tarefa', exact: true }).fill('Verificar cor')
        const submit = button(quick, 'Adicionar tarefa')
        await expect(submit).toBeEnabled()
        await page.mouse.move(1000, 850)
        expect(await contrast(submit, submit), name).toBeGreaterThanOrEqual(3)
        await quick.getByRole('textbox', { name: 'Adicionar tarefa', exact: true }).fill('')
        await page.keyboard.press('Escape')
        await expect(quick).toBeHidden()
      }
      expect(activeColors.size).toBe(7)
    } finally {
      await closeApp(h)
    }
  })

  test('E127: a cor de perigo independe da paleta e o botão continua legível em ' + mode, async () => {
    const h = await launchApp(example())
    try {
      const { page } = h
      await page.emulateMedia({ colorScheme: mode, reducedMotion: 'reduce' })
      const colors = new Set<string>()
      for (const name of ['ReaDo', 'Kale', 'Mirtilo']) {
        const prefs = await openPreferences(page, 'Tema')
        const sample = prefs.getByRole('radio', { name, exact: true })
        await sample.click()
        await expect(sample).toBeChecked()
        await page.keyboard.press('Escape')
        await expect(prefs).toBeHidden()
        await row(page, 'x').locator('[data-row-focus]').click({ button: 'right' })
        const entry = page.getByRole('menuitem', { name: 'Excluir tarefa' })
        await expect(entry).toBeVisible()
        colors.add(await entry.evaluate(el => getComputedStyle(el).color))
        await entry.click()
        const confirm = page.getByRole('alertdialog', { name: 'Excluir tarefa?' })
        const action = button(confirm, 'Excluir')
        await expect(action).toBeVisible()
        expect.soft(await contrast(action, action), name).toBeGreaterThanOrEqual(4.5)
        await button(confirm, 'Cancelar').click()
        await expect(confirm).toBeHidden()
      }
      expect(colors.size).toBe(1)
    } finally {
      await closeApp(h)
    }
  })
}

test('E127: paleta e modo seguem independentes no reinício e na outra janela', async () => {
  const profile = example(backup => backup.setting('language', 'pt-BR'))
  let h = await launchApp(profile)
  try {
    const { page, app } = h
    await page.setViewportSize(wide)
    await row(page, 'x').locator('[data-row-focus]').click({ button: 'right' })
    const opened = app.waitForEvent('window')
    await page.getByRole('menuitem', { name: 'Abrir em nova janela' }).click()
    const other = await opened
    await expect(other.getByRole('dialog', { name: 'Detalhes da tarefa' })).toBeVisible()
    const prefs = await openPreferences(page, 'Tema')
    await prefs.getByRole('radio', { name: 'Lavanda' }).click()
    await prefs.getByRole('radio', { name: 'Escuro', exact: true }).click()
    for (const window of [page, other]) {
      await expect(window.locator('html')).toHaveAttribute('data-palette', 'lavender')
      await expect(window.locator('html')).toHaveAttribute('data-theme', 'dark')
    }
    await expect(other.getByRole('dialog', { name: 'Detalhes da tarefa' })).toBeVisible()
    await closeApp(h, true)
    h = await launchApp(profile)
    const root = h.page.locator('html')
    await h.page.emulateMedia({ colorScheme: 'light' })
    await expect(root).toHaveAttribute('data-palette', 'lavender')
    await expect(root).toHaveAttribute('data-theme', 'dark')
    const settings = await openPreferences(h.page, 'Tema')
    await expect(settings.getByRole('radio', { name: 'Lavanda' })).toBeChecked()
    await settings.getByRole('radio', { name: 'Sistema' }).click()
    await expect(root).toHaveAttribute('data-theme', 'light')
    await h.page.emulateMedia({ colorScheme: 'dark' })
    await expect(root).toHaveAttribute('data-theme', 'dark')
    await expect(settings.getByRole('radio', { name: 'Lavanda' })).toBeChecked()
  } finally {
    await closeApp(h)
  }
})

test('E127: Tangerina preserva a leitura do texto, da chave e do foco na data', async () => {
  const h = await launchApp(example(b => b.setting('theme', 'light').setting('themePalette', 'tangerine')))
  try {
    const { page } = h
    const ink = 'rgb(143, 88, 0)'
    await expect(page.locator('html')).toHaveAttribute('data-palette', 'tangerine')
    await setLayout(page, 'Tabela')
    const add = button(page.getByRole('table'), 'Adicionar tarefa')
    await add.hover()
    await expect.soft(add).toHaveCSS('color', ink, { timeout: 1500 })
    await page.getByRole('button', { name: /^Mostrar(: \d+)?$/ }).click()
    const toggle = page.getByRole('dialog', { name: 'Opções de visão' }).getByRole('switch')
    await toggle.check()
    await expect.soft(toggle).toHaveCSS('background-color', ink, { timeout: 1500 })
    await page.keyboard.press('Escape')
    await page.keyboard.press('q')
    await button(page.getByRole('dialog', { name: 'Adicionar tarefa' }), 'Ações da tarefa').click()
    await page.getByRole('menuitem', { name: 'Data', exact: true }).click()
    const day = page.getByRole('dialog', { name: 'Escolher data' }).locator('[data-day][tabindex="0"]')
    await day.focus()
    await page.keyboard.press('ArrowRight')
    await expect(day).toBeFocused()
    await expect(day).toHaveCSS('outline-style', 'solid')
    await expect.soft(day).toHaveCSS('outline-color', ink, { timeout: 1500 })
  } finally {
    await closeApp(h)
  }
})
