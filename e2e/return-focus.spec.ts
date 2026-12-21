import { expect, test, type Page } from '@playwright/test'
import { closeApp, launchApp } from './helpers'

async function setWidth(page: Page, width: number) {
  await page.setViewportSize({ width, height: width > 751 ? 900 : 480 })
  expect(await page.evaluate(() => window.innerWidth)).toBe(width)
}

const setting = (page: Page) => page.evaluate(() => localStorage.getItem('reado.sidebarOpen'))
const hidden = (page: Page) => page.locator('aside[data-region="sidebar"][hidden][inert]')

for (const language of ['pt-BR', 'en'] as const) {
  const pt = language === 'pt-BR'
  test('E167: Esc em Buscar preserva o controle da área principal a 600 px em ' + language, async () => {
    const h = await launchApp(undefined, { language, keepStartPage: true })
    try {
      const { page } = h
      await setWidth(page, 600)
      const origin = page.getByRole('button', { name: pt ? /^Carga do dia/ : /^Day workload/ })
      const reopen = page.getByRole('button', { name: pt ? 'Abrir a barra lateral' : 'Open the sidebar', exact: true })
      await expect(hidden(page)).toHaveCount(1)
      await expect(reopen).toBeVisible()
      await origin.focus()
      await expect(origin).toBeFocused()
      await page.keyboard.press('f')
      const search = page.getByRole('dialog', { name: pt ? 'Buscar' : 'Search', exact: true })
      await expect(search.getByRole('combobox')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(search).toBeHidden()
      await expect(origin).toBeFocused()
      await expect(reopen).not.toBeFocused()
      await expect(hidden(page)).toHaveCount(1)
    } finally {
      await closeApp(h)
    }
  })

  for (const quick of [true, false]) {
    const name = quick ? (pt ? 'Adicionar tarefa' : 'Add task') : (pt ? 'Buscar' : 'Search')
    test('E167: ' + name + ' e Esc ao atravessar a largura da barra em ' + language, async () => {
      const h = await launchApp(undefined, { language, keepStartPage: true })
      try {
        const { page } = h
        await page.emulateMedia({ reducedMotion: pt ? 'no-preference' : 'reduce', colorScheme: pt ? 'light' : 'dark' })
        const side = page.getByRole('complementary')
        const origin = side.getByRole('button', { name: new RegExp('^' + name) })
        const reopen = page.getByRole('button', { name: pt ? 'Abrir a barra lateral' : 'Open the sidebar', exact: true })
        const dialog = page.getByRole('dialog', { name, exact: true })
        const field = quick ? dialog.getByRole('textbox', { name, exact: true }) : dialog.getByRole('combobox')
        for (const [start, ...changes] of [[751], [751, 750, 751], [751, 750], [600], [600, 751], [1440, 600]]) {
          await setWidth(page, start)
          await expect(side).toBeVisible()
          await origin.focus()
          await expect(origin).toBeFocused()
          const prior = await setting(page)
          await page.keyboard.press('Enter')
          await expect(field).toBeFocused()
          for (const size of changes) {
            await setWidth(page, size)
            // Opening a modal makes the page inert at every width. Only the
            // sidebar's own hidden state distinguishes the closed drawer.
            await expect(hidden(page)).toHaveCount(size <= 750 ? 1 : 0)
            await expect(field).toBeFocused()
          }
          await page.keyboard.press('Escape')
          await expect(dialog).toBeHidden()
          await expect.poll(() => setting(page)).toBe(prior)
          if (changes.length && changes[changes.length - 1] <= 750) {
            await expect(side).toBeHidden()
            const widths = [start, ...changes].join(' → ')
            await expect(reopen, name + ' deve voltar ao botão da barra em ' + widths).toBeFocused({ timeout: 2200 })
            await expect(reopen).toBeInViewport({ ratio: 1 })
            await page.keyboard.press('Enter')
            await expect(side).toBeVisible()
          } else {
            await expect(origin).toBeFocused()
          }
        }
      } finally {
        await closeApp(h)
      }
    })
  }
}

test('E167: cancelar o descarte e abrir Busca logo após Esc preservam o foco da nova caixa', async () => {
  const h = await launchApp(undefined, { keepStartPage: true })
  try {
    const { page } = h
    await setWidth(page, 1440)
    const add = page.getByRole('complementary').getByRole('button', { name: /^Adicionar tarefa/ })
    await add.press('Enter')
    const field = page.getByRole('dialog').getByRole('textbox', { name: 'Adicionar tarefa', exact: true })
    await field.fill('Texto do rascunho')
    await setWidth(page, 600)
    await expect(hidden(page)).toHaveCount(1)
    await page.keyboard.press('Escape')
    const confirm = page.getByRole('alertdialog')
    await expect(confirm).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(field).toBeFocused()
    await expect(field).toHaveText('Texto do rascunho')
    await field.fill('')
    await page.keyboard.press('Escape')
    await page.keyboard.press('f')
    const search = page.getByRole('dialog', { name: 'Buscar' })
    await expect(search.getByRole('combobox')).toBeFocused()
    await page.keyboard.insertText('Amostra')
    await expect(search.getByRole('combobox')).toHaveValue('Amostra')
    await expect(page.getByRole('dialog')).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})
