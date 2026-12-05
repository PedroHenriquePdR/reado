import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { addTask, closeApp, createProject, launchApp } from './helpers'

/**
 * Automated accessibility check (plan E37f): no serious or critical axe
 * violation on the main screens, in the light and the dark theme.
 */

async function seriousViolations(page: Page): Promise<string[]> {
  // Legacy mode: Electron cannot open the blank page axe uses otherwise.
  const results = await new AxeBuilder({ page })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  return results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map(
      (violation) =>
        `${violation.id} (${violation.impact}): ${violation.nodes
          .slice(0, 4)
          .map((node) => node.target.join(' '))
          .join(' | ')}`
    )
}

/** Through the sidebar button, as a person would (the store applies it). */
async function setTheme(page: Page, theme: 'light' | 'dark'): Promise<void> {
  const current = await page.evaluate(() => document.documentElement.dataset.theme)
  if (current !== theme) {
    await page
      .getByRole('button', { name: theme === 'dark' ? 'Usar tema escuro' : 'Usar tema claro' })
      .click()
  }
  await page.waitForFunction((value) => document.documentElement.dataset.theme === value, theme)
}

test.describe('acessibilidade (axe)', () => {
  for (const theme of ['light', 'dark'] as const) {
    test(`telas principais sem violações graves — tema ${theme === 'light' ? 'claro' : 'escuro'}`, async () => {
      const handle = await launchApp()
      try {
        const { page } = handle
        // With priority, label and date, so the row shows every kind of chip.
        await page.keyboard.press('q')
        const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
        await expect(quickAdd).toBeVisible()
        await quickAdd
          .getByRole('textbox', { name: 'Adicionar tarefa' })
          .fill('Tarefa para o axe p2 @casa amanhã')
        await quickAdd.getByRole('button', { name: 'Adicionar tarefa' }).click()
        await expect(quickAdd).toBeHidden()
        await expect(page.getByText('Tarefa para o axe', { exact: true })).toBeVisible()
        await addTask(page, 'Outra tarefa sem data')
        await setTheme(page, theme)
        const found: Record<string, string[]> = {}

        found['lista'] = await seriousViolations(page)

        await page.getByText('Tarefa para o axe', { exact: true }).click()
        await expect(page.getByRole('dialog', { name: 'Detalhes da tarefa' })).toBeVisible()
        found['painel'] = await seriousViolations(page)
        await page.keyboard.press('Escape')

        await page.getByRole('button', { name: 'Preferências' }).click()
        await expect(page.getByRole('dialog', { name: 'Preferências' })).toBeVisible()
        found['preferências'] = await seriousViolations(page)
        await page.keyboard.press('Escape')

        await page.keyboard.press('q')
        await expect(page.getByRole('dialog', { name: 'Adicionar tarefa' })).toBeVisible()
        found['adicionar'] = await seriousViolations(page)
        await page.keyboard.press('Escape')

        const nav = page.getByRole('navigation', { name: 'Navegação principal' })
        await nav.getByRole('button', { name: 'Produtividade' }).click()
        found['produtividade'] = await seriousViolations(page)

        // The board (E34a): columns as regions, the flag with a label.
        await createProject(page, 'Quadro')
        await page.keyboard.press('q')
        await expect(quickAdd).toBeVisible()
        await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Cartão do axe p1 @casa amanhã #Quadro')
        await quickAdd.getByRole('button', { name: 'Adicionar tarefa' }).click()
        await expect(quickAdd).toBeHidden()
        await page.getByRole('complementary').getByRole('button', { name: /^Quadro/ }).click()
        await page.getByRole('button', { name: 'Visualização em quadro' }).click()
        await expect(page.getByRole('region', { name: 'Tarefas' })).toBeVisible()
        await expect(page.getByRole('img', { name: 'Prioridade 1' })).toBeVisible()
        found['quadro'] = await seriousViolations(page)

        expect(found).toEqual({
          lista: [],
          painel: [],
          preferências: [],
          adicionar: [],
          produtividade: [],
          quadro: []
        })
      } finally {
        await closeApp(handle)
      }
    })
  }
})
