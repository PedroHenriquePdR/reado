import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, launchApp, runBackupImport } from './helpers'

const box = (item: Locator) => item.evaluate((element) => {
  const { x, y, width, height } = element.getBoundingClientRect()
  return [x, y, width, height].map(Math.round)
})

const painted = (item: Locator) => item.evaluate((element) => element.checkVisibility({ checkOpacity: true }))

const reachable = (item: Locator) => item.evaluate((element) => {
  const { left, top, width, height, right, bottom } = element.getBoundingClientRect()
  return width > 0 && height > 0 && left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight &&
    element.contains(document.elementFromPoint(left + width / 2, top + height / 2))
})

function button(root: Locator | Page, name: string): Locator {
  return root.getByRole('button', { name, exact: true })
}

async function resize(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height })
  const left = width <= 750 ? 0 : 280
  await expect.poll(async () => (await box(page.locator('main[data-region="view"]'))).slice(0, 3))
    .toEqual([left, 0, width - left])
}

async function filtersPage(theme: 'light' | 'dark', extra = 0) {
  const profile = createProfile()
  const file = join(profile, 'local.json')
  const backup = new BackupBuilder().setting('language', 'pt-BR')
    .label('l1', 'Oficina').label('l2', 'Leitura')
    .filter('f1', 'Perto', 'hoje').filter('f2', 'Outra semana', 'amanhã')
    .task('t', 'Conferência').taskLabel('t', 'l1')
  for (let i = 0; i < extra; i++) backup.label('extra' + i, 'Categoria ' + i)
  writeFileSync(file, backup.toJSON())
  runBackupImport(profile, file)
  const handle = await launchApp(profile)
  const page = handle.page
  try {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await resize(page, 1440, 900)
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await button(page.getByRole('complementary'), 'Filtros e Etiquetas').click()
    await expect(page.getByRole('heading', { level: 1, name: 'Filtros e Etiquetas' })).toBeVisible()
    return handle
  } catch (error) {
    await closeApp(handle)
    throw error
  }
}

function row(page: Page, name: string) {
  return page.getByRole('main').getByRole('listitem').filter({ has: page.getByText(name, { exact: true }) })
}

for (const theme of ['light', 'dark'] as const) {
  test('E124: Filtros e Etiquetas acompanha a largura disponível em ' + theme, async () => {
    const h = await filtersPage(theme)
    try {
      const { page } = h
      const main = page.getByRole('main')
      const item = row(page, 'Perto')
      const heading = main.getByRole('heading', { level: 1 })
      const toggle = button(main, 'Meus filtros')
      const add = button(main, 'Adicionar filtro')
      for (const [width, height, left, lineWidth] of [
        [600, 480, 56, 488], [680, 480, 56, 568], [751, 550, 336, 359],
        [1024, 768, 336, 632], [1440, 900, 460, 800], [1920, 1080, 700, 800]
      ]) {
        await resize(page, width, height)
        expect.soft(await box(item)).toEqual([left, 141, lineWidth, 39])
        expect.soft((await box(heading)).slice(0, 2)).toEqual([left - 1, 63])
        expect.soft(await box(add)).toEqual([left + lineWidth - 28, 110, 28, 28])
        expect.soft((await box(toggle.locator('svg').first()))[0]).toBe(left - 28)
        expect.soft((await box(row(page, 'Leitura')))[1]).toBe(321)
        expect(await reachable(add)).toBe(true)
      }
      await toggle.click()
      await expect(item).toBeHidden()
      await expect(row(page, 'Leitura')).toBeVisible()
      await toggle.click()
      await expect(item).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })

  test('E124: três ações na linha do filtro e da etiqueta em ' + theme, async () => {
    const h = await filtersPage(theme, 12)
    try {
      const { page } = h
      await resize(page, 680, 480)
      const first = row(page, 'Perto')
      expect(await box(first)).toEqual([56, 141, 553, 39])
      for (const [label, edit, more] of [
        ['Perto', 'Editar filtro', 'Ações do filtro'], ['Oficina', 'Editar etiqueta', 'Ações da etiqueta']
      ]) {
        const item = row(page, label)
        const favorite = button(item, 'Adicionar aos favoritos')
        const pencil = button(item, edit)
        const menu = button(item, more)
        await page.mouse.move(20, 20)
        expect(await item.getByRole('button').count()).toBe(4)
        expect(await painted(pencil)).toBe(false)
        expect(await reachable(pencil)).toBe(false)
        await item.hover()
        await expect(item.getByRole('button')).toHaveCount(4)
        const [, y] = await box(item)
        for (const [index, control] of [favorite, pencil, menu].entries()) {
          expect(await box(control)).toEqual([517 + 32 * index, y + 5, 28, 28])
          expect(await painted(control)).toBe(true)
          expect(await reachable(control)).toBe(true)
          await expect(control).toHaveAccessibleDescription(label)
        }
        await favorite.click()
        await expect(button(item, 'Remover dos favoritos')).toBeVisible()
        await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText('Filtros e Etiquetas')
        await pencil.click()
        const dialog = page.getByRole('dialog', { name: edit })
        await expect(dialog.getByRole('textbox').first()).toHaveValue(label)
        await page.keyboard.press('Escape')
        await expect(pencil).toBeFocused()
        await menu.click()
        await expect(page.getByRole('menu', { name: more })).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(menu).toBeFocused()
        await menu.click()
        await menu.click()
        await expect(page.getByRole('menu')).toHaveCount(0)
        await button(item, 'Remover dos favoritos').click()
        await expect(favorite).toBeVisible()
      }
    } finally {
      await closeApp(h)
    }
  })
}

test('E124: o teclado revela as ações e Esc devolve o foco à linha correta', async () => {
  const h = await filtersPage('light')
  try {
    const { page } = h
    for (const [label, edit, more] of [
      ['Outra semana', 'Editar filtro', 'Ações do filtro'], ['Leitura', 'Editar etiqueta', 'Ações da etiqueta']
    ]) {
      const item = row(page, label)
      const open = button(item, label)
      const favorite = button(item, 'Adicionar aos favoritos')
      const menu = button(item, more)
      await page.mouse.move(22, 20)
      await open.focus()
      await page.keyboard.press('Tab')
      await expect(favorite).toBeFocused()
      expect(await painted(favorite)).toBe(true)
      expect(await reachable(favorite)).toBe(true)
      await page.keyboard.press('Tab')
      await expect(button(item, edit)).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(menu).toBeFocused()
      await page.keyboard.press('Shift+Tab')
      await expect(button(item, edit)).toBeFocused()
      await page.keyboard.press('Tab')
      await page.keyboard.press('Enter')
      await expect(page.getByRole('menuitem', { name: 'Editar', exact: true })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(menu).toBeFocused()
      await open.press('Shift+F10')
      await expect(page.getByRole('menu', { name: more })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(open).toBeFocused()
      await open.click({ button: 'right' })
      await page.getByRole('menuitem', { name: 'Editar', exact: true }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(open).toBeFocused()
    }
  } finally {
    await closeApp(h)
  }
})

test('E124: um filtro removido por outra janela fecha o menu e mantém o teclado na lista', async () => {
  const h = await filtersPage('light')
  try {
    const { page, app } = h
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    const item = row(page, 'Perto')
    await button(item, 'Perto').click({ button: 'right' })
    await expect(page.getByRole('menuitem', { name: 'Editar', exact: true })).toBeVisible()
    await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const result = await api.filters.delete('f1')
      if (!result.ok) throw new Error(result.error)
    })
    await expect(item).toHaveCount(0)
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(button(page.getByRole('main'), 'Meus filtros')).toBeFocused()
    await expect(row(page, 'Outra semana')).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E124: exclusão por teclado volta ao grupo correspondente', async () => {
  const h = await filtersPage('light')
  try {
    const { page } = h
    await page.mouse.move(12, 12)
    for (const [label, group] of [['Outra semana', 'Meus filtros'], ['Leitura', 'Etiquetas']]) {
      const item = row(page, label)
      await button(item, label).press('Shift+F10')
      const menu = page.getByRole('menu')
      await expect(menu.getByRole('menuitem').first()).toBeFocused()
      await page.keyboard.press('End')
      await expect(menu.getByRole('menuitem').last()).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(item).toHaveCount(0)
      await expect(button(page.getByRole('main'), group)).toBeFocused({ timeout: 2400 })
    }
  } finally {
    await closeApp(h)
  }
})

test('E124: o menu de contexto também funciona nas ações da linha', async () => {
  const h = await filtersPage('dark')
  try {
    const { page } = h
    const item = row(page, 'Oficina')
    await item.hover()
    for (const action of ['Editar etiqueta', 'Adicionar aos favoritos', 'Ações da etiqueta']) {
      const control = button(item, action)
      await control.locator('svg').click({ button: 'right' })
      await expect(page.getByRole('menu')).toBeVisible({ timeout: 2400 })
      await page.keyboard.press('Escape')
      await expect(control).toBeFocused()
      await page.mouse.move(14, 14)
      await page.keyboard.press('Shift+F10')
      await expect(page.getByRole('menu')).toBeVisible({ timeout: 2400 })
      await page.keyboard.press('Escape')
      await expect(control).toBeFocused()
      await item.hover()
    }
  } finally {
    await closeApp(h)
  }
})

test('E124: o segundo clique direito reposiciona o menu sem perder o alvo', async () => {
  const h = await filtersPage('light')
  try {
    const { page } = h
    const open = button(row(page, 'Perto'), 'Perto')
    await open.click({ button: 'right', position: { x: 30, y: 12 } })
    const menu = page.getByRole('menu')
    await expect(menu).toBeVisible()
    const [initialX] = await box(menu)
    await open.click({ button: 'right', position: { x: 410, y: 12 } })
    await expect.poll(async () => (await box(menu))[0], { timeout: 2400 }).toBe(initialX + 380)
    await expect(menu.getByRole('menuitem').first()).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(open).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E124: clicar na ação que ancorou o menu fecha o menu antes de agir', async () => {
  const h = await filtersPage('light')
  try {
    const { page } = h
    const item = row(page, 'Perto')
    const menu = page.getByRole('menu')
    for (const action of ['Adicionar aos favoritos', 'Editar filtro']) {
      const trigger = button(item, action)
      await trigger.press('Shift+F10')
      await expect(menu).toBeVisible()
      await trigger.click()
      if (action === 'Editar filtro') {
        await expect(page.getByRole('dialog', { name: action })).toBeVisible()
      } else {
        await expect(button(item, 'Remover dos favoritos')).toBeVisible()
      }
      await expect.soft(page.locator('[role="menu"]')).toHaveCount(0, { timeout: 1200 })
      await page.keyboard.press('Escape')
    }
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(button(item, 'Editar filtro')).toBeFocused()
  } finally {
    await closeApp(h)
  }
})
