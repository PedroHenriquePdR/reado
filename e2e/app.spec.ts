import { expect, test } from '@playwright/test'
import { addTask, closeApp, createProfile, launchApp, runTodoistImport } from './helpers'

test.describe('ReaDo empacotado', () => {
  test('cria, conclui e desfaz uma tarefa', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const content = 'Comprar café da E2E'
      await addTask(page, content)
      const task = page.getByText(content, { exact: true })

      await page.getByRole('button', { name: 'Concluir tarefa' }).click()
      await expect(task).toBeHidden()

      const undo = page.getByRole('button', { name: 'Desfazer' })
      await expect(undo).toBeEnabled()
      await undo.click()
      await expect(task).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('importa uma exportação CSV do Todoist pelo app empacotado', async () => {
    const profile = createProfile()
    runTodoistImport(profile, 'todoist-import-sample.csv')
    const handle = await launchApp(profile)
    try {
      const { page } = handle
      await page.getByRole('button', { name: /todoist-import-sample/ }).click()
      await expect(
        page.getByRole('heading', { name: 'todoist-import-sample' })
      ).toBeVisible()
      await expect(page.getByText('Tarefa importada', { exact: true })).toBeVisible()
      await expect(page.getByText('Subtarefa importada', { exact: true })).toBeVisible()
      await expect(page.getByText('Importado', { exact: true })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('arquiva e restaura uma tarefa', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const content = 'Arquivar pela E2E'
      await addTask(page, content)

      await page.getByRole('button', { name: 'Mais ações da tarefa' }).click()
      await page.getByRole('menuitem', { name: 'Arquivar tarefa' }).click()
      const inboxTask = page.getByText(content, { exact: true })
      await expect(inboxTask).toBeHidden()

      await page.getByRole('button', { name: /Arquivados/ }).click()
      await expect(page.getByRole('heading', { name: 'Arquivados' })).toBeVisible()
      const archivedTask = page.getByText(content, { exact: true })
      await expect(archivedTask).toBeVisible()

      await archivedTask.locator('..').getByRole('button', { name: 'Restaurar' }).click()
      await expect(page.getByRole('heading', { name: 'Nada arquivado' })).toBeVisible()

      await page.getByRole('button', { name: /Caixa de entrada/ }).click()
      await expect(page.getByText(content, { exact: true })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('abre a ajuda de atalhos com ? e fecha com Esc', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.keyboard.type('?')
      const dialog = page.getByRole('dialog', { name: 'Atalhos de teclado' })
      await expect(dialog).toBeVisible()
      await expect(dialog.getByText('Desfazer última ação de tarefa')).toBeVisible()

      const focusInsideDialog = await page.evaluate(() => {
        const active = document.activeElement
        return Boolean(active && active.closest('[role="dialog"]'))
      })
      expect(focusInsideDialog).toBe(true)

      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
    } finally {
      await closeApp(handle)
    }
  })
})
