import { expect, test, type Locator } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import {
  addTask,
  closeApp,
  createLabel,
  createProject,
  createProfile,
  dragTo,
  launchApp,
  runBackupImportExpectFailure,
  runBackupMerge,
  runTodoistImport
} from './helpers'
import { writeMergeBackup } from './merge-fixture'

async function y(locator: Locator): Promise<number> {
  const box = await locator.boundingBox()
  return box?.y ?? Number.POSITIVE_INFINITY
}

test.describe('ReaDo empacotado', () => {
  test('primeiro uso mostra onboarding e atalhos', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await expect(
        page.getByRole('heading', { name: 'Bem-vindo ao ReaDo' })
      ).toBeVisible()
      await expect(
        page.getByText('Um Todoist offline: tudo fica no seu computador, sem conta e sem nuvem.')
      ).toBeVisible()

      await page.getByRole('button', { name: 'Ver atalhos' }).click()
      await expect(page.getByRole('dialog', { name: 'Atalhos de teclado' })).toBeVisible()
      await page.keyboard.press('Escape')

      await page.getByRole('button', { name: 'Criar primeira tarefa' }).click()
      await expect(page.getByRole('dialog', { name: 'Adicionar tarefa' })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('abre a página de releases pelo GitHub', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await handle.app.evaluate(({ shell }) => {
        ;(globalThis as unknown as { __openedRelease: string | null }).__openedRelease =
          null
        shell.openExternal = async (url: string) => {
          ;(globalThis as unknown as { __openedRelease: string | null }).__openedRelease =
            url
        }
      })

      await page.getByRole('button', { name: 'Preferências' }).click()
      await page
        .getByRole('dialog', { name: 'Preferências' })
        .getByRole('button', { name: 'Abrir releases' })
        .click()

      const opened = await handle.app.evaluate(
        () =>
          (globalThis as unknown as { __openedRelease: string | null }).__openedRelease
      )
      expect(opened).toBe(
        'https://github.com/PedroHenriquePdR/reado/releases/latest'
      )
    } finally {
      await closeApp(handle)
    }
  })

  test('bloqueia rede e não carrega recursos externos', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const blocked = await page.evaluate(async () => {
        try {
          await fetch('https://example.com', { mode: 'no-cors' })
          return false
        } catch {
          return true
        }
      })
      expect(blocked).toBe(true)

      const externalResources = await page.evaluate(() =>
        Array.from(document.querySelectorAll('[src], [href]'))
          .flatMap((element) => [
            element.getAttribute('src'),
            element.getAttribute('href')
          ])
          .filter(
            (value): value is string =>
              typeof value === 'string' && /^https?:/i.test(value)
          )
      )
      expect(externalResources).toEqual([])
    } finally {
      await closeApp(handle)
    }
  })

  test('restore inválido não altera os dados existentes', async () => {
    const profile = createProfile()
    let handle = await launchApp(profile)
    try {
      const { page } = handle
      await addTask(page, 'Sobrevive ao restore inválido')
      await closeApp(handle, true)

      const corrupt = path.join(profile, 'corrupt-backup.json')
      writeFileSync(corrupt, '{ isso não é json', 'utf8')
      expect(runBackupImportExpectFailure(profile, corrupt)).not.toBe(0)

      const incompatible = path.join(profile, 'future-backup.json')
      writeFileSync(
        incompatible,
        JSON.stringify({ formatVersion: 999, tables: {} }),
        'utf8'
      )
      expect(runBackupImportExpectFailure(profile, incompatible)).not.toBe(0)

      handle = await launchApp(profile)
      await expect(
        handle.page.getByText('Sobrevive ao restore inválido', { exact: true })
      ).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('mescla backup sem substituir dados e reutiliza etiquetas', async () => {
    const profile = createProfile()
    let handle = await launchApp(profile)
    try {
      const { page } = handle
      await addTask(page, 'Tarefa atual')
      await createLabel(page, 'etiqueta-existente')

      await page.getByText('Tarefa atual', { exact: true }).click()
      const panel = page.locator('aside[aria-label="Detalhes da tarefa"]')
      const labelInput = panel.getByRole('textbox', { name: 'Adicionar etiqueta' })
      await labelInput.fill('etiqueta-existente')
      await labelInput.press('Enter')
      await panel.getByRole('button', { name: 'Fechar detalhes' }).click()

      await page.evaluate(async () => {
        const rea = (window as unknown as {
          rea: { settings: { update: (input: unknown) => Promise<unknown> } }
        }).rea
        await rea.settings.update({ patch: { theme: 'dark' } })
      })

      await closeApp(handle, true)
      const backupPath = path.join(profile, 'merge-backup.json')
      writeMergeBackup(backupPath)
      runBackupMerge(profile, backupPath)

      handle = await launchApp(profile)
      await expect(
        handle.page.getByText('Tarefa atual', { exact: true })
      ).toBeVisible()
      const sidebar = handle.page.getByRole('complementary')
      await expect(
        sidebar.getByRole('button', { name: /Projeto Mesclado/ })
      ).toHaveCount(1)
      await expect(
        sidebar.getByRole('button', { name: /etiqueta-existente/ })
      ).toHaveCount(1)
      await expect(
        sidebar.getByRole('button', { name: /etiqueta-nova/ })
      ).toHaveCount(1)
      expect(
        await handle.page.evaluate(() => document.documentElement.dataset.theme)
      ).toBe('dark')

      await sidebar.getByRole('button', { name: /etiqueta-existente/ }).click()
      await expect(
        handle.page.getByText('Tarefa atual', { exact: true })
      ).toBeVisible()
      await expect(
        handle.page.getByText('Tarefa mesclada', { exact: true })
      ).toBeVisible()

      await sidebar.getByRole('button', { name: /Projeto Mesclado/ }).click()
      await expect(
        handle.page.getByText('Tarefa mesclada', { exact: true })
      ).toBeVisible()

      await closeApp(handle, true)
      runBackupMerge(profile, backupPath)
      handle = await launchApp(profile)
      await expect(
        handle.page.getByRole('complementary').getByRole('button', { name: /Projeto Mesclado/ })
      ).toHaveCount(1)
      await expect(
        handle.page.getByText('Tarefa atual', { exact: true })
      ).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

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

  test('reordena tarefas por arrastar e desfaz/refaz', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await addTask(page, 'Alpha reorder')
      await addTask(page, 'Beta reorder')
      const first = page.getByText('Alpha reorder', { exact: true })
      const second = page.getByText('Beta reorder', { exact: true })
      expect(await y(first)).toBeLessThan(await y(second))

      await dragTo(
        page,
        page.getByRole('button', { name: 'Mover tarefa' }).first(),
        second
      )
      await expect.poll(async () => (await y(first)) > (await y(second))).toBe(true)

      const undo = page.getByRole('button', { name: 'Desfazer' })
      await expect(undo).toBeEnabled()
      await undo.click()
      await expect.poll(async () => (await y(first)) < (await y(second))).toBe(true)

      const redo = page.getByRole('button', { name: 'Refazer' })
      await expect(redo).toBeEnabled()
      await redo.click()
      await expect.poll(async () => (await y(first)) > (await y(second))).toBe(true)
    } finally {
      await closeApp(handle)
    }
  })

  test('cria projeto, arquiva com tarefas e desfaz/refaz', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Projeto E2E')
      const project = page.getByText('Projeto E2E', { exact: true })

      await page.getByRole('button', { name: 'Desfazer' }).click()
      await expect(project).toBeHidden()
      await page.getByRole('button', { name: 'Refazer' }).click()
      await expect(project).toBeVisible()

      await page.getByRole('button', { name: /Projeto E2E/ }).first().click()
      await addTask(page, 'Tarefa do projeto E2E')
      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Arquivar projeto' }).click()
      await expect(project).toBeHidden()

      await page.getByRole('button', { name: 'Desfazer' }).click()
      await expect(project).toBeVisible()
      await page.getByRole('button', { name: /Projeto E2E/ }).first().click()
      await expect(page.getByText('Tarefa do projeto E2E', { exact: true })).toBeVisible()

      await page.getByRole('button', { name: 'Refazer' }).click()
      await expect(project).toBeHidden()
    } finally {
      await closeApp(handle)
    }
  })

  test('exclui projeto com tarefas e desfaz', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Projeto Excluir E2E')
      await page.getByRole('button', { name: /Projeto Excluir E2E/ }).first().click()
      await addTask(page, 'Tarefa do projeto excluído')

      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Excluir projeto' }).click()
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Excluir projeto' })
        .click()
      await expect(page.getByText('Projeto Excluir E2E', { exact: true })).toBeHidden()

      await page.getByRole('button', { name: 'Desfazer' }).click()
      await expect(page.getByText('Projeto Excluir E2E', { exact: true })).toBeVisible()
      await page.getByRole('button', { name: /Projeto Excluir E2E/ }).first().click()
      await expect(page.getByText('Tarefa do projeto excluído', { exact: true })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('edita projeto e desfaz/refaz', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Projeto Renomear')
      await page.getByRole('button', { name: /Projeto Renomear/ }).first().click()
      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Editar projeto' }).click()

      const dialog = page.getByRole('dialog', { name: 'Editar projeto' })
      await dialog.getByLabel('Nome').fill('Projeto Renomeado')
      await dialog.getByRole('button', { name: 'Salvar' }).click()
      await expect(page.getByRole('heading', { name: 'Projeto Renomeado' })).toBeVisible()

      await page.getByRole('button', { name: 'Desfazer' }).click()
      await expect(page.getByRole('heading', { name: 'Projeto Renomear' })).toBeVisible()
      await page.getByRole('button', { name: 'Refazer' }).click()
      await expect(page.getByRole('heading', { name: 'Projeto Renomeado' })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('cria, edita e reordena etiquetas com undo/redo', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createLabel(page, 'etiqueta-alfa')
      const alpha = page.getByText('etiqueta-alfa', { exact: true })

      await page.getByRole('button', { name: 'Desfazer' }).click()
      await expect(alpha).toBeHidden()
      await page.getByRole('button', { name: 'Refazer' }).click()
      await expect(alpha).toBeVisible()

      await createLabel(page, 'etiqueta-beta')
      const beta = page.getByText('etiqueta-beta', { exact: true })
      expect(await y(alpha)).toBeLessThan(await y(beta))

      await dragTo(
        page,
        page.getByRole('button', { name: 'Reordenar etiqueta' }).first(),
        beta
      )
      await expect.poll(async () => (await y(alpha)) > (await y(beta))).toBe(true)

      await page.getByRole('button', { name: 'Desfazer' }).click()
      await expect.poll(async () => (await y(alpha)) < (await y(beta))).toBe(true)

      await page.getByRole('button', { name: /etiqueta-alfa/ }).first().click()
      await page.getByRole('button', { name: 'Ações da etiqueta' }).click()
      await page.getByRole('menuitem', { name: 'Editar etiqueta' }).click()
      const dialog = page.getByRole('dialog', { name: 'Editar etiqueta' })
      await dialog.getByLabel('Nome').fill('etiqueta-alfa-editada')
      await dialog.getByRole('button', { name: 'Salvar' }).click()
      await expect(
        page.getByRole('heading', { name: 'etiqueta-alfa-editada' })
      ).toBeVisible()

      await page.getByRole('button', { name: 'Desfazer' }).click()
      await expect(page.getByRole('heading', { name: 'etiqueta-alfa' })).toBeVisible()
      await page.getByRole('button', { name: 'Refazer' }).click()
      await expect(
        page.getByRole('heading', { name: 'etiqueta-alfa-editada' })
      ).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('exclui etiqueta vinculada e desfaz restaurando a tarefa', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await addTask(page, 'Tarefa com etiqueta E2E')
      await createLabel(page, 'etiqueta-excluir')

      await page.getByText('Tarefa com etiqueta E2E', { exact: true }).click()
      const panel = page.locator('aside[aria-label="Detalhes da tarefa"]')
      const labelInput = panel.getByRole('textbox', { name: 'Adicionar etiqueta' })
      await labelInput.fill('etiqueta-excluir')
      await labelInput.press('Enter')
      await expect(panel.getByText('etiqueta-excluir', { exact: true })).toBeVisible()
      await panel.getByRole('button', { name: 'Fechar detalhes' }).click()

      await page.getByRole('button', { name: /etiqueta-excluir/ }).first().click()
      await expect(page.getByRole('heading', { name: 'etiqueta-excluir' })).toBeVisible()
      await expect(page.getByText('Tarefa com etiqueta E2E', { exact: true })).toBeVisible()

      await page.getByRole('button', { name: 'Ações da etiqueta' }).click()
      await page.getByRole('menuitem', { name: 'Excluir etiqueta' }).click()
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Excluir etiqueta' })
        .click()
      await expect(page.getByText('etiqueta-excluir', { exact: true })).toBeHidden()

      await page.getByRole('button', { name: 'Desfazer' }).click()
      await expect(page.getByRole('button', { name: /etiqueta-excluir/ }).first()).toBeVisible()
      await page.getByRole('button', { name: /etiqueta-excluir/ }).first().click()
      await expect(page.getByRole('heading', { name: 'etiqueta-excluir' })).toBeVisible()
      await expect(page.getByText('Tarefa com etiqueta E2E', { exact: true })).toBeVisible()
      await expect(
        page.locator('[data-task-id]').getByText('@etiqueta-excluir', { exact: true })
      ).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('reordena projetos e desfaz', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Projeto Ordem A')
      await createProject(page, 'Projeto Ordem B')
      const first = page.getByText('Projeto Ordem A', { exact: true })
      const second = page.getByText('Projeto Ordem B', { exact: true })
      expect(await y(first)).toBeLessThan(await y(second))

      await dragTo(
        page,
        page.getByRole('button', { name: 'Reordenar projeto' }).first(),
        second
      )
      await expect.poll(async () => (await y(first)) > (await y(second))).toBe(true)

      await page.getByRole('button', { name: 'Desfazer' }).click()
      await expect.poll(async () => (await y(first)) < (await y(second))).toBe(true)
    } finally {
      await closeApp(handle)
    }
  })
})
