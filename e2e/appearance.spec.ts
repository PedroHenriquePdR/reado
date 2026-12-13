import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, launchApp, runBackupImport } from './helpers'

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

async function contrast(text: Locator, background: Locator): Promise<number> {
  function luminance(color: string): number {
    const [r, g, b] = (color.match(/\d+/g) ?? []).slice(0, 3).map(channel => {
      const s = Number(channel) / 255
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    })
    return r * 0.2126 + g * 0.7152 + b * 0.0722
  }
  const fg = luminance(await text.evaluate(el => getComputedStyle(el).color))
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
      await today.click()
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
    await expect(title).toHaveValue('Texto ainda aberto')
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
      await expect(title).toHaveValue('Teste')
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
      const [left, , length] = await box(small)
      const [pathLeft, , pathWidth] = await box(path)
      expect.soft(left).toBeGreaterThanOrEqual(pathLeft + pathWidth)
      expect.soft(left + length).toBeLessThanOrEqual((await box(view))[0])
      await view.click({ trial: true })
    }
  } finally {
    await closeApp(h)
  }
})
