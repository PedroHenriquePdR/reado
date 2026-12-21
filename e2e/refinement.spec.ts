import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { IPC } from '../src/shared/ipc'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, dayInAppZone, launchApp, openPanel, openPreferences, openProductivity, renderedFonts, runBackupImport, todayInAppZone } from './helpers'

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
  const handle = await launchApp(profile, { env: { READO_LANGUAGE: '' } })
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

for (const theme of ['light', 'dark'] as const) {
  test('E125: campos, cor, favorito e envio ao alcance em ' + theme, async () => {
    const h = await filtersPage(theme)
    try {
      const { page } = h
      const main = page.getByRole('main')
      for (const kind of ['filter', 'label'] as const) {
        const filter = kind === 'filter'
        const submit = filter ? 'Criar filtro' : 'Salvar'
        const trigger = filter ? button(main, 'Adicionar filtro') : button(row(page, 'Leitura'), 'Editar etiqueta')
        if (!filter) await row(page, 'Leitura').hover()
        await trigger.click()
        const dialog = page.getByRole('dialog', { name: filter ? 'Novo filtro' : 'Editar etiqueta' })
        const field = dialog.getByRole('textbox', { name: 'Nome' })
        const color = dialog.getByRole('combobox', { name: 'Cor' })
        const favorite = dialog.getByRole('switch', { name: 'Adicionar aos favoritos' })
        const send = button(dialog, submit)
        await expect(field).toBeFocused()
        for (const [width, height] of [[600, 480], [1440, 900], [751, 550], [1024, 768], [1920, 1080], [680, 480]]) {
          await resize(page, width, height)
          const left = Math.round((width - 480) / 2)
          const top = Math.round(height * 0.13)
          const size = filter ? Math.min(544, Math.round(height * 0.74)) : 317
          await expect.poll(() => box(dialog)).toEqual([left, top, 480, size])
          expect(await box(dialog.locator('header'))).toEqual([left, top, 480, 48])
          expect(await box(dialog.locator('footer'))).toEqual([left, Math.round(height * 0.13 + (filter ? Math.min(544, height * 0.74) : 317)) - 64, 480, 64])
          expect(await reachable(send)).toBe(true)
          expect(await reachable(button(dialog, 'Fechar'))).toBe(true)
          if (height === 900) {
            expect(await box(color)).toEqual([left + 16, top + (filter ? 319 : 167), 448, 32])
          }
        }
        const name = filter ? 'Com prazo' : 'Leituras'
        await field.fill(name)
        if (filter) {
          const query = dialog.getByRole('textbox', { name: 'Consulta' })
          await query.fill('(')
          await expect(send).toBeDisabled()
          await query.fill('sem data | @ausente')
          await expect(dialog.getByText('A etiqueta @ausente não existe')).toBeVisible()
          await expect(dialog.getByText('1 tarefa em aberto corresponde')).toBeVisible()
          await query.press('Tab')
        } else {
          await field.press('Tab')
        }
        await expect(color).toBeFocused()
        await expect(color.getByRole('option')).toHaveCount(20)
        await color.press('Home')
        await expect(color).toHaveValue('berry_red')
        await color.press('Tab')
        await expect(favorite).toBeFocused()
        await favorite.press('Space')
        await expect(favorite).toBeChecked()
        expect(await reachable(favorite)).toBe(true)
        expect(await reachable(send)).toBe(true)
        await send.click()
        await expect(dialog).toBeHidden()
        const edited = row(page, name)
        await expect(filter ? trigger : button(edited, 'Editar etiqueta')).toBeFocused()
        await edited.hover()
        await expect(button(edited, 'Remover dos favoritos')).toBeVisible()
        await button(edited, filter ? 'Editar filtro' : 'Editar etiqueta').click()
        const current = page.getByRole('dialog')
        await expect(current.getByRole('combobox')).toHaveValue('berry_red')
        await expect(current.getByRole('switch')).toBeChecked()
        await current.getByRole('switch').uncheck()
        await button(current, 'Cancelar').click()
        await expect(button(edited, 'Remover dos favoritos')).toBeVisible()
        await resize(page, 1440, 900)
      }
    } finally {
      await closeApp(h)
    }
  })
}

test('E125: outra janela não apaga a edição nem a transforma em criação', async () => {
  const h = await filtersPage('light')
  try {
    const { app, page } = h
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    const item = row(page, 'Perto')
    await item.hover()
    await button(item, 'Editar filtro').click()
    const dialog = page.getByRole('dialog', { name: 'Editar filtro' })
    const name = dialog.getByRole('textbox', { name: 'Nome' })
    await name.fill('Preservar')
    await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const saved = await api.labels.update({ id: 'l2', name: 'Mudou' })
      if (!saved.ok) throw new Error(saved.error)
    })
    await expect(page.locator('main').getByText('Mudou')).toHaveCount(1)
    await expect(name).toHaveValue('Preservar')
    await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const saved = await api.filters.delete('f1')
      if (!saved.ok) throw new Error(saved.error)
    })
    await expect(dialog.getByRole('alert')).toBeVisible()
    await expect(name).toHaveValue('Preservar')
    await expect(button(dialog, 'Salvar filtro')).toBeDisabled()
    await name.press('Enter')
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(button(page.getByRole('main'), 'Meus filtros')).toBeFocused({ timeout: 2500 })
    await expect(row(page, 'Preservar')).toHaveCount(0)
    await expect(row(page, 'Perto')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E125: mudar o idioma na outra janela conserva a edição e a identidade do filtro', async () => {
  const h = await filtersPage('light')
  try {
    const { page, app } = h
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    const item = row(page, 'Perto')
    await item.hover()
    await button(item, 'Editar filtro').click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('textbox', { name: 'Nome' }).fill('Manter')
    await dialog.getByRole('textbox', { name: 'Consulta' }).fill('p1')
    await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const saved = await api.settings.update({ patch: { language: 'en' } })
      if (!saved.ok) throw new Error(saved.error)
    })
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(dialog).toHaveAccessibleName('Edit filter', { timeout: 2500 })
    await expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveValue('Manter')
    await expect(dialog.getByRole('textbox').last()).toHaveValue('p1')
    await button(dialog, 'Save filter').click()
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('main')).toBeFocused({ timeout: 2500 })
    await expect(row(page, 'Manter')).toHaveCount(1)
    await expect(row(page, 'Perto')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E125: após trocar idioma, Esc fecha primeiro o filtro aberto pela lateral compacta', async () => {
  const profile = createProfile()
  const file = join(profile, 'lateral.json')
  writeFileSync(file, new BackupBuilder().setting('language', 'pt-BR').setting('sidebarFiltersLabels', true).toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile, { env: { READO_LANGUAGE: '' } })
  try {
    const { page, app } = h
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    await resize(page, 680, 480)
    await button(page, 'Abrir a barra lateral').click()
    const sidebar = page.getByRole('complementary')
    await button(sidebar, 'Adicionar filtro').click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('textbox', { name: 'Nome' }).fill('Ver padrões')
    await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const saved = await api.settings.update({ patch: { language: 'en' } })
      if (!saved.ok) throw new Error(saved.error)
    })
    await expect(dialog).toHaveAccessibleName('New filter')
    await expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveValue('Ver padrões')
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden({ timeout: 2300 })
    await expect(button(sidebar, 'Close the sidebar')).toBeFocused({ timeout: 2300 })
    await page.keyboard.press('Escape')
    // E118 keeps the compact sidebar open on Escape. M closes it.
    await expect(button(sidebar, 'Close the sidebar')).toBeFocused()
    await page.keyboard.press('m')
    await expect(button(page, 'Open the sidebar')).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

// The filter screens above use the same dimensions. Exercise these
// against the packaged app too, including the 750 px sidebar breakpoint.
const sizes = [
  [600, 480, 473], [680, 480, 553], [751, 550, 344],
  [1024, 768, 617], [1440, 900, 800], [1920, 1080, 800]
] as const

async function matrixProfile(theme: 'light' | 'dark') {
  const profile = createProfile()
  const file = join(profile, 'telas.json')
  const data = new BackupBuilder().setting('language', 'pt-BR')
    .setting('quickAddBar', ['project', 'date', 'attachment', 'priority', 'reminders', 'labels', 'deadline'])
  const day = todayInAppZone()
  for (let i = 1; i <= 21; i++) {
    data.task('t' + i, 'Compromisso local ' + i, { due_date: day })
    data.project('p' + i, 'Oficina ' + i)
  }
  writeFileSync(file, data.toJSON())
  runBackupImport(profile, file)
  const handle = await launchApp(profile)
  try {
    const { page } = handle
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await resize(page, 1440, 900)
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    return handle
  } catch (error) {
    await closeApp(handle)
    throw error
  }
}

const sideButton = (page: Page, name: RegExp) =>
  page.getByRole('complementary').getByRole('button', { name }).first()

async function dismiss(page: Page, item: Locator): Promise<void> {
  await page.keyboard.press('Escape')
  await expect(item).toBeHidden()
  await resize(page, 1440, 900)
}

for (const theme of ['light', 'dark'] as const) {
  test('E126: margens do Q e limite de Configurações em ' + theme, async () => {
    const h = await matrixProfile(theme)
    try {
      const { page } = h
      await page.keyboard.press('q')
      const q = page.getByRole('dialog')
      for (const [width, height] of sizes) {
        await resize(page, width, height)
        const w = Math.min(width - 64, 580)
        await expect.configure({ soft: true }).poll(() => box(q), { timeout: 2500 }).toEqual([
          Math.round((width - w) / 2), Math.round(0.13 * height), w, 66
        ])
      }
      await resize(page, 600, 480)
      const title = q.getByRole('textbox', { name: 'Adicionar tarefa' })
      await title.fill('Oficina da semana')
      const actions = q.getByRole('group', { name: 'Barra' }).getByRole('button')
      await expect(actions).toHaveCount(7)
      for (const control of [...await actions.all(), button(q, 'Adicionar tarefa')]) {
        expect(await reachable(control)).toBe(true)
      }
      expect(await q.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      await title.fill('')
      await dismiss(page, q)

      const prefs = await openPreferences(page, 'Tema')
      for (const [width, height] of sizes) {
        await resize(page, width, height)
        const w = Math.min(width - 64, 1060)
        await expect.configure({ soft: true }).poll(() => box(prefs), { timeout: 2500 }).toEqual([
          Math.round((width - w) / 2), 64, w, Math.min(940, height - 128)
        ])
        await expect(prefs.getByRole('heading', { name: 'Tema', exact: true })).toBeVisible()
      }
      await dismiss(page, prefs)
    } finally {
      await closeApp(h)
    }
  })

  test('E126: Entrada, Hoje, Em breve e menu do perfil em ' + theme, async () => {
    const h = await matrixProfile(theme)
    try {
      const { page } = h
      await sideButton(page, /ReaDo/).click()
      const profile = page.getByRole('menu', { name: 'ReaDo', exact: true })
      expect((await box(profile))[2]).toBe(293)
      expect((await box(profile.getByRole('menuitem').first()))[3]).toBe(45)
      await dismiss(page, profile)

      for (const [view, top] of [['Entrada', 145], ['Hoje', 173], ['Em breve', 241]] as const) {
        await sideButton(page, new RegExp('^' + view)).click()
        await expect(page.getByRole('heading', { name: view, level: 1 })).toBeVisible()
        const task = page.locator('main [data-task-id]').first()
        for (const [width, height, w] of sizes) {
          await resize(page, width, height)
          const left = width > 750 ? 280 : 0
          const x = Math.round(left + (width - left - w - 15) / 2)
          await expect.poll(() => box(task)).toEqual([x, top, w, 59])
          expect(await reachable(task)).toBe(true)
          if (view === 'Em breve') {
            const days = page.getByRole('grid', { name: 'Dias da semana' })
            expect((await box(days)).slice(0, 3)).toEqual([x, 151, w])
            await expect(days.getByRole('button')).toHaveCount(7)
          }
        }
        await resize(page, 1440, 900)
      }
    } finally {
      await closeApp(h)
    }
  })

  test('E126: Buscar, Detalhes e Atalhos em ' + theme, async () => {
    const h = await matrixProfile(theme)
    try {
      const { page } = h
      await sideButton(page, /^Hoje/).click()
      const dialog = page.getByRole('dialog')
      await page.keyboard.press('Control+k')
      for (const [width, height] of sizes) {
        await resize(page, width, height)
        const w = Math.min(650, width - 64)
        const limit = theme === 'dark' ? 452 : 450
        await expect.poll(() => box(dialog)).toEqual([
          Math.round((width - w) / 2), Math.round(0.26 * height - 32), w, Math.min(limit, Math.round(height * 0.74))
        ])
      }
      await dismiss(page, dialog)

      const detail = await openPanel(page, 'Compromisso local 1')
      for (const [width, height] of sizes) {
        await resize(page, width, height)
        const w = Math.min(864, width - 64)
        await expect.poll(() => box(detail)).toEqual([Math.round((width - w) / 2), 64, w, height - 128])
      }
      await dismiss(page, detail)

      await page.keyboard.press('?')
      for (const [width, height] of sizes) {
        await resize(page, width, height)
        await expect.poll(() => box(dialog)).toEqual([width - 512, 32, 480, height - 64])
      }
      await dismiss(page, dialog)
    } finally {
      await closeApp(h)
    }
  })
}

const currentFilters = (page: Page) => page.evaluate(async () => {
  const state = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
  if (!state.ok) throw new Error(state.error)
  return state.data.filters
})

for (const theme of ['light', 'dark'] as const) {
  test('E131: menu de filtro, inserção em duas posições e cancelamento em ' + theme, async () => {
    const h = await filtersPage(theme)
    try {
      const { page } = h
      const initial = await currentFilters(page)
      const source = button(row(page, 'Perto'), 'Perto')
      const menu = page.getByRole('menu', { name: 'Ações do filtro' })
      const choices = menu.getByRole('menuitem')
      await source.press('Shift+F10')
      await expect(choices).toHaveCount(8, { timeout: 2200 })
      const labels = ['Adicionar filtro acima', 'Adicionar filtro abaixo', 'Editar', 'Adicionar aos favoritos',
        'Duplicar', 'Copiar link para o filtro', 'Abrir em nova janela', 'Excluir filtro']
      expect((await box(menu)).slice(2)).toEqual([282, 296])
      const [x, y] = await box(menu)
      for (const [i, label] of labels.entries()) {
        const entry = choices.nth(i)
        await expect(entry).toHaveAccessibleName(new RegExp('^' + label))
        const offset = 7 + i * 32 + (i > 1 ? 13 : 0) + (i === 7 ? 13 : 0)
        expect(await box(entry)).toEqual([x + 7, y + offset, 268, 32])
        expect(await reachable(entry)).toBe(true)
      }
      await expect(choices.first()).toBeFocused()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('dialog', { name: 'Novo filtro' })
      await expect.poll(() => box(dialog)).toEqual([480, 117, 480, 544])
      const field = dialog.getByRole('textbox', { name: 'Nome' })
      const query = dialog.getByRole('textbox', { name: 'Consulta' })
      await expect(field).toBeFocused()
      await expect(field).toHaveValue('')
      await expect(query).toHaveValue('')
      await page.keyboard.press('Escape')
      await expect(source).toBeFocused()
      expect(await currentFilters(page)).toEqual(initial)
      await resize(page, 680, 480)
      for (const [i, name] of ['Antes', 'Depois'].entries()) {
        await source.click({ button: 'right' })
        const entry = menu.getByRole('menuitem', { name: labels[i], exact: true })
        await expect(entry).toBeInViewport({ ratio: 1 })
        await entry.click()
        await field.fill(name)
        await query.fill('p1')
        await button(dialog, 'Criar filtro').click()
        await expect(dialog).toBeHidden()
        await expect(source).toBeFocused()
      }
      const names = ['Antes', 'Perto', 'Depois', 'Outra semana']
      expect((await currentFilters(page)).map(f => f.name)).toEqual(names)
      const top = await Promise.all(names.map(async name => (await box(row(page, name)))[1]))
      expect(top).toEqual([0, 1, 2, 3].map(i => top[0] + 39 * i))
      await page.keyboard.press('Control+z')
      await expect(row(page, 'Depois')).toHaveCount(0)
      await expect(row(page, 'Antes')).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

for (const theme of ['light', 'dark'] as const) {
  for (const save of [true, false]) {
    const action = save ? 'criar' : 'cancelar'
    test('E167c: ' + action + ' ao selecionar o segundo comando do menu de filtro em ' + theme, async () => {
      const h = await filtersPage(theme)
      try {
        const { page } = h
        await resize(page, 680, 480)
        const origin = button(row(page, 'Perto'), 'Perto')
        const menu = page.getByRole('menu', { name: 'Ações do filtro' })
        const dialog = page.getByRole('dialog', { name: 'Novo filtro' })
        const name = dialog.getByRole('textbox', { name: 'Nome' })

        await origin.click({ button: 'right' })
        await expect(menu.getByRole('menuitem').first()).toBeFocused()
        const second = menu.getByRole('menuitem', { name: 'Adicionar filtro abaixo', exact: true })
        await expect(second).toHaveAttribute('tabindex', '-1')
        const track = await origin.evaluateHandle(source => {
          const steps: string[] = []
          const record = (event: FocusEvent) => {
            if (event.target === source) steps.push('origem')
            else if (event.target instanceof Element && event.target.closest('[role="menu"]')) steps.push('menu')
            else if (event.target instanceof HTMLInputElement) steps.push('campo')
          }
          document.addEventListener('focusin', record)
          return () => {
            document.removeEventListener('focusin', record)
            return steps
          }
        })
        // Click as soon as the pointer makes the second item current.
        // A late focus effect must not take focus back from the trigger.
        const clicks = await second.evaluate(item => new Promise<number>(resolve => {
          if (!(item instanceof HTMLButtonElement)) throw new Error('O comando precisa ser um botão')
          let count = 0
          item.addEventListener('click', () => { count++ })
          const watch = new MutationObserver(() => {
            if (item.tabIndex !== 0) return
            watch.disconnect()
            clearTimeout(timeout)
            item.click()
            resolve(count)
          })
          const timeout = window.setTimeout(() => {
            watch.disconnect()
            resolve(0)
          }, 2500)
          watch.observe(item, { attributes: true, attributeFilter: ['tabindex'] })
          item.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
        }))
        expect(clicks).toBe(1)
        await expect(name).toBeFocused()
        const path = await track.evaluate(stop => stop())
        await track.dispose()
        expect.soft(path.slice(path.indexOf('origem'))).toEqual(['origem', 'campo'])
        if (save) {
          await name.fill('Depois')
          await dialog.getByRole('textbox', { name: 'Consulta' }).fill('p1')
          await button(dialog, 'Criar filtro').click()
        } else {
          await page.keyboard.press('Escape')
        }
        await expect(dialog).toBeHidden()
        await expect(origin).toBeFocused({ timeout: 2500 })
        const names = (await currentFilters(page)).map(item => item.name)
        expect(names).toEqual(save ? ['Perto', 'Depois', 'Outra semana'] : ['Perto', 'Outra semana'])
      } finally {
        await closeApp(h)
      }
    })
  }
}

test('E131: duplicar cria uma linha após o filtro sem repetir o favorito', async () => {
  const h = await filtersPage('light')
  try {
    const { page } = h
    const source = row(page, 'Perto')
    await source.hover()
    await button(source, 'Adicionar aos favoritos').click()
    await expect(button(source, 'Remover dos favoritos')).toBeVisible()
    const more = button(source, 'Ações do filtro')
    await more.click()
    const copy = page.getByRole('menuitem', { name: 'Duplicar', exact: true })
    await expect(copy).toBeVisible({ timeout: 2000 })
    await page.keyboard.press('d')
    await expect(copy).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(more).toBeFocused()
    const created = row(page, 'Cópia de Perto')
    await expect(created).toHaveCount(1)
    expect((await box(created))[1]).toBe((await box(source))[1] + 39)
    const after = await currentFilters(page)
    expect(after.map(f => [f.name, f.isFavorite, f.query])).toEqual([
      ['Perto', true, 'hoje'], ['Cópia de Perto', false, 'hoje'], ['Outra semana', false, 'amanhã']
    ])
    await page.keyboard.press('Control+z')
    await expect(created).toHaveCount(0)
    expect((await currentFilters(page)).map(f => f.id)).toEqual([after[0].id, after[2].id])
    await page.keyboard.press('Control+Shift+z')
    await expect(created).toHaveCount(1)
    expect((await currentFilters(page)).map(f => f.id)).toEqual(after.map(f => f.id))
  } finally {
    await closeApp(h)
  }
})

test('E131: uma referência movida enquanto a inclusão está aberta mantém o rascunho', async () => {
  const h = await filtersPage('light')
  try {
    const { app, page } = h
    const opening = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opening
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    const source = button(row(page, 'Perto'), 'Perto')
    await source.press('Shift+F10')
    await page.getByRole('menuitem', { name: 'Adicionar filtro abaixo' }).click({ timeout: 2000 })
    const dialog = page.getByRole('dialog', { name: 'Novo filtro' })
    const name = dialog.getByRole('textbox', { name: 'Nome' })
    const query = dialog.getByRole('textbox', { name: 'Consulta' })
    await name.fill('Um novo lugar')
    await query.fill('p2')
    await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const moved = await api.filters.reorder({ items: [{ id: 'f1', filterOrder: 8 }] })
      if (!moved.ok) throw new Error(moved.error)
    })
    await expect(dialog.getByRole('alert')).toBeVisible()
    await expect(name).toHaveValue('Um novo lugar')
    await expect(query).toHaveValue('p2')
    await expect(button(dialog, 'Criar filtro')).toBeDisabled()
    await name.press('Enter')
    await expect(dialog).toBeVisible()
    expect((await currentFilters(page)).map(f => f.name)).toEqual(['Outra semana', 'Perto'])
    await page.keyboard.press('Escape')
    await expect(source).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

// Compare the actual font with a sample independent of the app's CSS.
// Keep the original numbers with Noto and the same spacing with other faces.
async function checkProductivityTabs(page: Page, list: Locator, font: string) {
  const tabs = list.getByRole('tab')
  await expect(tabs).toHaveCount(3)
  await expect(list).toHaveCSS('border-width', '2px')
  const widths: number[] = []
  const faces = new Set<string>()
  for (const tab of await tabs.all()) {
    const width = await tab.evaluate(async (el, family) => {
      const sample = document.createElement('span')
      sample.id = 'productivity-font'
      sample.textContent = el.textContent
      sample.style.cssText = 'position:fixed;top:0;left:0;font-size:14px;font-weight:600;letter-spacing:normal'
      sample.style.fontFamily = family || '-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",system-ui,sans-serif'
      document.body.append(sample)
      await document.fonts.ready
      const range = document.createRange()
      range.selectNodeContents(sample)
      return range.getBoundingClientRect().width
    }, font)
    widths.push(width)
    const sample = page.locator('#productivity-font')
    const expected = await renderedFonts(page, sample)
    await sample.evaluate(el => el.remove())
    expect(expected.length).toBeGreaterThan(0)
    expect(await renderedFonts(page, tab)).toEqual(expected)
    for (const face of expected) faces.add(face)
    await expect(tab).toHaveCSS('font-size', '14px')
    await expect(tab).toHaveCSS('font-weight', '600')
    await expect(tab).toHaveCSS('line-height', '22px')
    await expect(tab).toHaveCSS('padding', '4px 12px')
    await expect(tab).toHaveCSS('border-width', '1px')
  }
  // Read text and boxes in one layout, before any rounding.
  const { dialogCenter, strip, buttons } = await list.evaluate(el => {
    const dialog = el.closest('[role="dialog"]')!.getBoundingClientRect()
    const { x, y, width, height, right, bottom } = el.getBoundingClientRect()
    const buttons = Array.from(el.querySelectorAll('[role="tab"]'), tab => {
      const range = document.createRange()
      range.selectNodeContents(tab)
      const text = range.getBoundingClientRect()
      const box = tab.getBoundingClientRect()
      return {
        left: box.left, right: box.right, width: box.width, height: box.height,
        top: box.top, bottom: box.bottom,
        textWidth: text.width, start: text.left - box.left, end: box.right - text.right
      }
    })
    return { dialogCenter: dialog.x + dialog.width / 2, strip: { x, y, width, height, right, bottom }, buttons }
  })
  console.log('[E132b]', [...faces].join(', '), 'x', strip.x, 'largura', strip.width)
  expect(strip.x + strip.width / 2).toBeCloseTo(dialogCenter, 1)
  expect(Math.abs(Math.round(strip.y) - 241)).toBeLessThanOrEqual(1)
  expect(strip.height).toBe(36)
  expect(buttons[0].left - strip.x).toBe(2)
  expect(strip.right - buttons[2].right).toBe(2)
  for (const [i, tab] of buttons.entries()) {
    if (i) expect(tab.left - buttons[i - 1].right).toBe(1)
    expect(tab.height).toBe(32)
    expect(tab.top - strip.y).toBe(2)
    expect(strip.bottom - tab.bottom).toBe(2)
    expect(tab.textWidth).toBeCloseTo(widths[i], 1)
    expect(tab.width).toBeCloseTo(tab.textWidth + 26, 1)
    expect(tab.start).toBeCloseTo(13, 1)
    expect(tab.end).toBeCloseTo(13, 1)
  }
  if ([...faces].every(face => face.endsWith('/NotoSans-SemiBold'))) {
    expect(Math.abs(Math.round(strip.x) - 605)).toBeLessThanOrEqual(1)
    expect(Math.round(strip.width)).toBe(229)
    for (const [i, tab] of buttons.entries()) {
      expect(Math.abs(Math.round(tab.width) - [67, 85, 71][i])).toBeLessThanOrEqual(1)
    }
  }
}

const productivityCases = (['light', 'dark'] as const).flatMap(theme =>
  ['', 'DejaVu Sans', 'Liberation Sans'].map(font => ({ theme, font }))
)

for (const { theme, font } of productivityCases) {
  const variant = font ? ' com ' + font + ' (E132b)' : ''
  test('E132: caixa, abas, rolagem e foco da produtividade em ' + theme + variant, async () => {
    const h = await launchApp()
    try {
      const { page } = h
      if (font) await page.evaluate(name => { document.body.style.fontFamily = name }, font)
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      await resize(page, 1440, 900)
      await openProductivity(page)
      const dialog = page.getByRole('dialog', { name: 'Produtividade' })
      const heading = dialog.getByRole('heading', { name: 'Produtividade', level: 1 })
      const header = dialog.locator('header')
      const tabs = dialog.getByRole('tablist')
      const daily = tabs.getByRole('tab', { name: 'Diário' })
      const weekly = tabs.getByRole('tab', { name: 'Semanal' })
      const karma = tabs.getByRole('tab', { name: 'Karma' })
      await expect(heading).toBeVisible()
      expect(await box(dialog)).toEqual([480, 117, 480, 666])
      expect(await box(header)).toEqual([480, 117, 480, 48])
      expect((await box(heading))[0]).toBe(496)
      await expect(heading).toHaveCSS('font-size', '16px')
      await expect(heading).toHaveCSS('line-height', '23px')
      await expect(heading).toHaveCSS('font-weight', '600')
      await checkProductivityTabs(page, tabs, font)
      await expect(tabs).toHaveCSS('background-color', theme === 'dark' ? 'rgb(51, 51, 51)' : 'rgb(245, 245, 245)')
      await expect(daily).toHaveCSS('background-color', theme === 'dark' ? 'rgb(32, 32, 32)' : 'rgb(255, 255, 255)')
      await expect(weekly).toBeVisible()
      await expect(karma).toBeVisible()
      await resize(page, 680, 480)
      expect(await box(dialog)).toEqual([100, 62, 480, 355])
      await daily.focus()
      for (const [key, index] of [['ArrowRight', 1], ['End', 2], ['ArrowRight', 0], ['ArrowLeft', 2], ['Home', 0]] as const) {
        await page.keyboard.press(key)
        const tab = tabs.getByRole('tab').nth(index)
        await expect(tab).toBeFocused()
        await expect(tab).toHaveAttribute('aria-selected', 'true')
        await expect(dialog.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', (await tab.getAttribute('id'))!)
      }
      await page.keyboard.press('Tab')
      const edit = button(dialog, 'Editar objetivo')
      await expect(edit).toBeFocused()
      await expect(edit).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('Tab')
      const footer = button(dialog, 'Objetivos e configurações de karma')
      await expect(footer).toBeFocused()
      await expect(footer).toBeInViewport({ ratio: 1 })
      expect(await reachable(footer)).toBe(true)
      expect(await box(header)).toEqual([100, 62, 480, 48])
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
    } finally {
      await closeApp(h)
    }
  })
}

test('E132: as barras da semana usam os mesmos projetos e cores da soma diária', async () => {
  const profile = createProfile()
  const file = join(profile, 'metas.json')
  const day = todayInAppZone()
  const done = day + 'T12:00:00-03:00'
  const data = new BackupBuilder().setting('language', 'pt-BR')
    .project('a', 'Estudo', { color: 'blue' }).project('b', 'Escola', { color: 'red' })
  for (const [i, project] of ['a', 'a', 'b'].entries()) {
    const id = 'id-' + i
    data.task(id, 'Pronta ' + i, { is_completed: 1, completed_at: done, project_id: project })
      .completion('fim-' + i, id, 'Pronta ' + i, done, day, { project_id: project })
  }
  writeFileSync(file, data.toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  try {
    const { page } = h
    await page.clock.setFixedTime(new Date(done))
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await openProductivity(page)
    const panel = page.getByRole('dialog', { name: 'Produtividade' })
    const row = panel.locator('[data-bar]').first()
    const parts = row.locator('span span')
    const colors = () => parts.evaluateAll(items => items.map(item => getComputedStyle(item).backgroundColor))
    await expect(row.locator('b')).toHaveText('3')
    await expect(parts).toHaveCount(2)
    const daily = await colors()
    expect(new Set(daily).size).toBe(2)
    await panel.getByRole('tab', { name: 'Semanal' }).click()
    await expect(row.locator('b')).toHaveText('3')
    expect(await colors()).toEqual(daily)
    const widths = await parts.evaluateAll(items => items.map(item => item.getBoundingClientRect().width))
    expect(widths[1]).toBeGreaterThan(0)
    expect(Math.abs(widths[0] - widths[1] * 2)).toBeLessThan(1)
    await expect(panel.locator('[data-bar]')).toHaveCount(4)
  } finally {
    await closeApp(h)
  }
})

for (const mode of ['dia', 'hora']) {
  test('E132: o limite da série vale até o minuto na edição de ' + mode, async () => {
    const profile = createProfile()
    const file = join(profile, 'hora-limite.json')
    const day = mode === 'dia' ? '2026-12-03' : '2026-12-04'
    const clock = mode === 'dia' ? '11:00' : '09:00'
    const rule = 'FREQ=HOURLY;UNTIL=20261204T100000Z'
    writeFileSync(file, new BackupBuilder().setting('language', 'pt-BR')
      .task('p', 'Verificar horário', {
        is_recurring: 1, recurrence: rule, due_date: day,
        due_local_time: clock + ':00.000', due_datetime: day + 'T' + clock + ':00-03:00'
      }).toJSON())
    runBackupImport(profile, file)
    const h = await launchApp(profile)
    try {
      const { page } = h
      const panel = await openPanel(page, 'Verificar horário')
      await panel.getByRole('button', { name: /^Data:/ }).click()
      const picker = page.getByRole('dialog', { name: 'Escolher data' })
      const hour = picker.getByRole('button', { name: 'Hora', exact: true })
      const time = picker.getByRole('combobox', { name: 'Hora', exact: true })
      await hour.click()
      const last = picker.locator('[data-day="2026-12-04"]')
      await expect(time).toHaveValue(clock)
      const submit = async (value: string) => {
        if (value !== clock) await time.fill(value)
        if (mode === 'dia') await last.click()
        else await time.press('Enter')
      }
      await submit('11:00')
      await expect(picker.getByText('Essa data fica depois do fim da repetição')).toBeVisible({ timeout: 2000 })
      const date = async () => page.evaluate(async () => {
        const result = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
        if (!result.ok) throw new Error(result.error)
        const row = result.data.tasks.find(task => task.id === 'p')!
        return [row.dueDate, row.dueDatetime, row.recurrence]
      })
      expect(await date()).toEqual([day, day + 'T' + clock + ':00-03:00', rule])
      await expect(time).toHaveValue('11:00')
      await submit('10:00')
      await expect(picker).toBeHidden()
      await expect.poll(date).toEqual(['2026-12-04', '2026-12-04T13:00:00.000Z', rule])
    } finally {
      await closeApp(h)
    }
  })
}

for (const theme of ['light', 'dark'] as const) {
  test('E135: sugestões de Configurações com clique e teclado em ' + theme, async () => {
    const h = await matrixProfile(theme)
    try {
      const { page } = h
      const dialog = await openPreferences(page, 'Tema')
      const nav = dialog.getByRole('navigation')
      const field = nav.getByRole('combobox', { name: 'Buscar' })
      const list = nav.getByRole('listbox')
      const choices = list.getByRole('option')
      const current = () => field.evaluate(node => {
        const id = node.getAttribute('aria-activedescendant')
        const matches = Array.from(document.querySelectorAll('[role="listbox"] [role="option"]'))
        return matches.findIndex(match => !!id && match.id === id)
      })
      await field.fill('tema')
      await expect(choices).toHaveCount(1)
      await expect(nav.locator('button[aria-current]')).toHaveText('Tema')
      expect(await box(field)).toEqual([227, 112, 146, 33])
      expect(await box(list)).toEqual([202, 149, 250, 67])
      expect(await box(choices.first())).toEqual([207, 154, 240, 57])
      expect(await reachable(choices.first())).toBe(true)
      await expect(choices.first()).toHaveCSS('background-color',
        theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.04)')
      await expect(field).toHaveAttribute('aria-expanded', 'true')
      expect(await current()).toBe(0)
      const line = choices.first().locator(':scope > div > div')
      expect((await box(line.first())).slice(0, 2)).toEqual([247, 162])
      await expect(line.first()).toHaveCSS('font-size', '14px')
      await expect(line.first()).toHaveCSS('line-height', '21px')
      await expect(line.first()).toHaveCSS('letter-spacing', '-0.15px')
      await expect(line.last()).toHaveCSS('font-size', '13px')
      await expect(line.last()).toHaveCSS('line-height', '20px')
      await expect(line.last()).toHaveCSS('color', theme === 'dark' ? 'rgb(204, 204, 204)' : 'rgb(102, 102, 102)')
      const clear = button(nav, 'Limpar a busca')
      expect(await box(clear)).toEqual([369, 116, 24, 24])
      const glass = field.locator('..').locator(':scope > svg')
      expect(await box(glass)).toEqual([207, 116, 24, 24])
      expect(await box(clear.locator('svg'))).toEqual([370, 116, 22, 24])
      expect(await box(choices.first().locator('svg'))).toEqual([215, 171, 24, 24])
      expect(await glass.evaluate(el => getComputedStyle(el).color))
        .toBe(theme === 'dark' ? 'rgb(204, 204, 204)' : 'rgb(102, 102, 102)')
      expect(await field.evaluate(el => getComputedStyle(el).outlineStyle)).toBe('none')
      await expect(field.locator('..')).toHaveCSS('border-color',
        theme === 'dark' ? 'rgb(112, 112, 112)' : 'rgb(184, 184, 184)')
      await field.press('ArrowUp')
      expect(await current()).toBe(-1)
      await field.press('ArrowDown')
      expect(await current()).toBe(0)
      await field.fill('fuso horario')
      await expect(choices.first()).toContainText('Geral')
      await field.press('Tab')
      await expect(nav.locator('button[aria-current]')).toHaveText('Tema')
      await expect(field).toHaveValue('')
      await expect(field).toBeFocused()
      await expect(list).toHaveCount(0)
      await field.fill('a')
      const count = await choices.count()
      expect(count).toBeGreaterThan(8)
      const [, , width, height] = await box(list)
      expect(width).toBeGreaterThanOrEqual(250)
      expect(width).toBeLessThanOrEqual(370)
      expect(height).toBe(250)
      expect(await list.evaluate(el => (el as HTMLElement).offsetWidth - el.clientWidth)).toBe(17)
      // 48 px of option padding, icon and gap, 10 px of frame and 15 px of scrollbar.
      const longest = await choices.locator(':scope > div > div')
        .evaluateAll(lines => Math.max(...lines.map(line => line.scrollWidth)))
      expect(Math.abs(width - Math.max(250, Math.min(370, longest + 73)))).toBeLessThanOrEqual(1)
      for (let i = 1; i < count; i++) await page.keyboard.press('ArrowDown')
      await expect.poll(current).toBe(count - 1)
      await expect(field).toBeFocused()
      expect(await reachable(choices.last())).toBe(true)
      await expect(choices.last()).toBeInViewport({ ratio: 1 })
      await field.press('ArrowDown')
      expect(await current()).toBe(-1)
      await field.press('Enter')
      await expect(field).toHaveValue('a')
      await field.press('ArrowDown')
      expect(await current()).toBe(0)
      await field.fill('FUSO horario')
      await expect(choices).toHaveCount(1)
      expect(await current()).toBe(0)
      await page.keyboard.press('Enter')
      await expect(dialog.getByRole('heading', { name: 'Geral' })).toBeVisible()
      const zone = dialog.getByRole('combobox', { name: 'Fuso horário' })
      await expect(zone).toBeInViewport({ ratio: 1 })
      await expect(zone).toBeDisabled()
      await expect(field).toHaveAttribute('aria-expanded', 'false')
      await expect(field).not.toHaveAttribute('aria-activedescendant', /.+/)

      await resize(page, 680, 480)
      await field.fill('tarefas semanais')
      const goal = choices.first()
      await expect(goal).toContainText('Produtividade')
      expect(await reachable(goal)).toBe(true)
      await goal.click()
      await expect(dialog.getByRole('spinbutton', { name: 'Tarefas semanais' })).toBeInViewport()
      await expect(button(nav, 'Geral')).toBeVisible()
      await expect(field).toHaveValue('')
      await field.fill('Comeco da semana')
      await expect(choices).toHaveCount(1)
      await page.keyboard.press('Escape')
      await expect(choices).toHaveCount(0)
      await expect(dialog).toBeVisible()
      await field.fill('formato da hora')
      await expect(choices.first()).toContainText('Geral')
      await button(nav, 'Limpar a busca').click()
      await expect(field).toBeFocused()
      await expect(field).toHaveValue('')
      await field.fill('tema')
      await nav.getByRole('heading').click()
      await expect(field).toHaveValue('', { timeout: 1500 })
      await expect(field).toBeFocused({ timeout: 1500 })
      await expect(list).toHaveCount(0)
      await expect(dialog.getByRole('heading', { name: 'Produtividade', exact: true })).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })

  test('E135: área das seções, texto, ícone e apontador em ' + theme, async () => {
    const h = await matrixProfile(theme)
    try {
      const prefs = await openPreferences(h.page, 'Geral')
      const nav = prefs.getByRole('navigation')
      const general = button(nav, 'Geral')
      const next = button(nav, 'Desktop')
      expect(await box(general)).toEqual([202, 156, 196, 32])
      expect(await box(general.locator('svg'))).toEqual([209, 160, 24, 24])
      expect(await box(general.locator('span'))).toEqual([239, 162, 146, 21])
      for (const row of [general, next]) {
        const label = row.locator('span')
        await expect(label).toHaveCSS('font-size', '14px')
        await expect(label).toHaveCSS('font-weight', '400')
        await expect(label).toHaveCSS('letter-spacing', '-0.15px')
        await expect(label).toHaveCSS('line-height', '21px')
      }
      await expect(general).toHaveCSS('background-color', theme === 'dark' ? 'rgb(71, 37, 37)' : 'rgb(255, 239, 229)')
      await expect(general).toHaveCSS('color', theme === 'dark' ? 'rgb(240, 127, 117)' : 'rgb(168, 31, 0)')
      await next.hover()
      await expect(next).toHaveCSS('background-color', theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.04)')
      await expect(next.locator('svg')).toHaveCSS('color', theme === 'dark' ? 'rgb(255, 255, 255)' : 'rgb(26, 26, 26)')
      await expect(general).toHaveAttribute('aria-current', 'page')
    } finally {
      await closeApp(h)
    }
  })

  test('E135: Configurações em 600 px conserva o foco e fecha uma camada por vez em ' + theme, async () => {
    const h = await matrixProfile(theme)
    try {
      const { page } = h
      await resize(page, 600, 480)
      await page.keyboard.press('o')
      await page.keyboard.press('s')
      const dialog = page.getByRole('dialog', { name: 'Configurações' })
      const toggle = button(dialog, 'Abrir a barra lateral')
      await toggle.click()
      const nav = dialog.getByRole('navigation')
      const field = nav.getByRole('combobox', { name: 'Buscar' })
      await field.fill('Tema')
      await expect(nav.getByRole('option')).toHaveCount(1)
      expect(await reachable(nav.getByRole('option'))).toBe(true)
      await nav.getByRole('option').click()
      await expect(toggle).toBeFocused()
      await expect(dialog.getByRole('heading', { name: 'Tema', exact: true })).toBeVisible()
      await toggle.click()
      await field.fill('sem correspondência local')
      await expect(nav.getByRole('option')).toHaveCount(0)
      await expect(nav.getByRole('status')).toHaveText('Nenhuma configuração encontrada.')
      await expect(field).toHaveAttribute('aria-expanded', 'false')
      await expect(nav.getByRole('listbox')).toHaveCount(0)
      expect(await reachable(button(nav, 'Geral'))).toBe(true)
      await page.keyboard.press('Escape')
      await expect(field).toBeFocused()
      await expect(field).toHaveValue('')
      await expect(nav).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(nav).toBeHidden()
      await expect(toggle).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
    } finally {
      await closeApp(h)
    }
  })
}

test('E135: sugestões localizadas em inglês não executam o controle encontrado', async () => {
  const h = await launchApp(createProfile(), { language: 'en' })
  try {
    const { page } = h
    await page.keyboard.press('o')
    await page.keyboard.press('s')
    const dialog = page.getByRole('dialog', { name: 'Settings' })
    const search = dialog.getByRole('navigation').getByRole('combobox')
    for (const name of ['Time format', 'Start of the week', 'Weekly tasks']) {
      await search.fill(name)
      await expect(dialog.getByRole('option').filter({ hasText: name }).first()).toBeVisible()
      await page.keyboard.press('Enter')
      await expect(search).toHaveValue('')
      const role = name === 'Weekly tasks' ? 'spinbutton' : 'combobox'
      await expect(dialog.getByRole(role, { name, exact: true })).toBeInViewport({ ratio: 1 })
    }
    const reminders = await h.app.evaluateHandle(({ ipcMain }, channel) => {
      let calls = 0
      ipcMain.removeHandler(channel)
      ipcMain.handle(channel, () => {
        calls++
        return { ok: true, data: { shown: false } }
      })
      return { count: () => calls }
    }, IPC.remindersTest)
    await search.fill('test reminder')
    await search.press('Enter')
    await expect(dialog.getByRole('heading', { name: 'Reminders', exact: true })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Test notification' })).toBeInViewport()
    await search.fill('test notification')
    await dialog.getByRole('listbox').getByRole('option').first().click()
    await expect(search).toHaveValue('')
    await page.evaluate(async () => {
      await (window as unknown as { rea: DesktopApi }).rea.updates.status()
    })
    expect(await reminders.evaluate(gate => gate.count())).toBe(0)
    await expect(page.getByRole('alert')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

for (const theme of ['light', 'dark'] as const) {
  test('E135: conteúdo, rolagem e título nas listas em ' + theme, async () => {
    const profile = createProfile()
    const file = join(profile, 'listas.json')
    const day = todayInAppZone()
    const data = new BackupBuilder().setting('language', 'pt-BR').project('local', 'Projeto')
      .task('entrada', 'Sem data')
      .task('posterior', 'Em outro dia', { project_id: 'local', due_date: dayInAppZone(1) })
      .task('pronta', 'Já feita', { project_id: 'local', due_date: day, is_completed: 1, completed_at: new Date().toISOString() })
    for (let i = 0; i < 21; i++) data.task('diaria' + i, 'Do dia ' + i, { project_id: 'local', due_date: day })
    writeFileSync(file, data.toJSON())
    runBackupImport(profile, file)
    const h = await launchApp(profile)
    try {
      const { page } = h
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      const rows = page.locator('main [data-task-id]')
      const label = page.locator('main h1 > span').last()
      for (const [width, height, shortX] of [[1440, 900, 491], [1920, 1080, 731]]) {
        await resize(page, width, height)
        await sideButton(page, /^Entrada/).click()
        await expect(rows).toHaveCount(1)
        await expect(rows).toHaveAttribute('data-task-id', 'entrada')
        await expect.poll(async () => (await label.boundingBox())?.x).toBe(shortX)
        await sideButton(page, /^Hoje/).click()
        await expect(rows).toHaveCount(21)
        expect(await rows.evaluateAll(elements => elements.every(row => row.getAttribute('data-task-id')?.startsWith('diaria')))).toBe(true)
        await expect.poll(async () => (await label.boundingBox())?.x).toBe(shortX - 7.5)
        await sideButton(page, /^Em breve/).click()
        await expect(page.locator('main [data-task-id="posterior"]')).toHaveCount(1)
        await expect(page.locator('main [data-task-id="pronta"], main [data-task-id="entrada"]')).toHaveCount(0)
        await expect(page.locator('main [data-task-id^="diaria"]')).toHaveCount(21)
        await expect.poll(async () => (await label.boundingBox())?.x).toBe(shortX - 7.5)
        const days = page.getByRole('grid', { name: 'Dias da semana' }).getByRole('button')
        await expect(days).toHaveCount(7)
        for (const day of await days.all()) {
          expect((await box(day))[3]).toBe(28)
          expect(await reachable(day)).toBe(true)
        }
      }
    } finally {
      await closeApp(h)
    }
  })
}

test('E135: ao compactar depois de escolher mantém o destino visível', async () => {
  const h = await matrixProfile('light')
  try {
    const { page } = h
    const dialog = await openPreferences(page, 'Tema')
    await resize(page, 661, 480)
    const nav = dialog.getByRole('navigation')
    const field = nav.getByRole('combobox')
    await field.fill('fuso horario')
    await expect(nav.getByRole('option')).toHaveCount(1)
    await field.press('Enter')
    const zone = dialog.getByRole('combobox', { name: 'Fuso horário' })
    await expect(zone).toBeDisabled()
    await expect(zone).toBeInViewport({ ratio: 1 })
    await resize(page, 660, 480)
    await expect(nav).toBeHidden({ timeout: 2300 })
    await expect(button(dialog, 'Abrir a barra lateral')).toBeFocused()
    await expect(zone).toBeInViewport({ ratio: 1 })
  } finally {
    await closeApp(h)
  }
})

test('E135: termos alternativos revelam o gravador ou a barra sem ativá-los', async () => {
  const h = await matrixProfile('dark')
  try {
    const { page } = h
    // Simulate the extra Desktop row without registering anything at login.
    const snapshot = await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.bootstrap())
    if (!snapshot.ok) throw new Error(snapshot.error)
    snapshot.data.settings.openAtLogin = true
    await h.app.evaluate(({ ipcMain }, { channel, data }) => {
      ipcMain.removeHandler(channel)
      ipcMain.handle(channel, () => data)
    }, { channel: IPC.bootstrap, data: snapshot })
    await page.reload()
    await expect(page.locator('main')).toBeVisible()
    const dialog = await openPreferences(page, 'Desktop')
    await expect(dialog.getByText('Iniciar minimizado', { exact: true })).toBeVisible()
    await resize(page, 600, 480)
    const toggle = button(dialog, 'Abrir a barra lateral')
    await toggle.click()
    const nav = dialog.getByRole('navigation')
    const field = nav.getByRole('combobox')
    await field.fill('Atalho global')
    const option = nav.getByRole('option')
    await expect(option).toHaveCount(1)
    await field.press('Enter')
    const recorder = dialog.getByRole('button', { name: /^Mostrar \/ ocultar o ReaDo/ })
    await expect(recorder).toHaveAttribute('aria-pressed', 'false')
    await expect(recorder).toBeInViewport({ ratio: 1 })
    expect(await reachable(recorder)).toBe(true)
    await toggle.click()
    await field.fill('Personalizar')
    await expect(option).toHaveCount(1)
    await expect(option).toContainText('Barra')
    await option.click()
    await expect(dialog.getByRole('heading', { name: 'Barra', exact: true })).toBeInViewport({ ratio: 1 })
    await expect(toggle).toBeFocused()
  } finally {
    await closeApp(h)
  }
})
