import { expect, test, type Locator } from '@playwright/test'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import {
  addTask,
  type AppHandle,
  chooseDisplayOption,
  closeApp,
  createLabel,
  createProfile,
  createProject,
  dayInAppZone,
  dragTo,
  setLayout,
  expectToast,
  fixturePath,
  launchApp,
  openPanel,
  pickUpOnBoard,
  openTaskMenu,
  runBackupExport,
  runBackupImport,
  runBackupImportExpectFailure,
  runBackupMerge,
  runCliStatus,
  runTodoistImport,
  openPreferences,
  openProductivity,
  schedule,
  showExtraControls,
  showSidebarFiltersLabels,
  todayInAppZone
} from './helpers'
import {
  writeInvalidRecurrenceBackup,
  writeLegacyP1Backup,
  writeMergeBackup
} from './merge-fixture'

// The row can appear while the disabled editor still has the same text.
// Check the saved row only after the one-shot composer has closed.
async function expectSavedSubtask(panel: Locator, name: string): Promise<void> {
  await expect(panel.locator('[data-inline-composer]')).toHaveCount(0)
  const title = panel.locator('[data-task-id]').getByText(name, { exact: true })
  await expect(title).toHaveCount(1)
  await expect(title).toBeVisible()
}

async function y(locator: Locator): Promise<number> {
  const box = await locator.boundingBox()
  return box?.y ?? Number.POSITIVE_INFINITY
}

function projectBoardProfile(): string {
  const profile = createProfile()
  const backup = new BackupBuilder()
    .project('painel', 'Painel E2E')
    .section('a', 'painel', 'A')
    .section('b', 'painel', 'B')
  for (const name of ['A1', 'A2', 'B1', 'B2', 'B3']) {
    backup.task(name, name, { project_id: 'painel', section_id: name[0].toLowerCase() })
  }
  const file = path.join(profile, 'painel.json')
  writeFileSync(file, backup.toJSON(), 'utf8')
  runBackupImport(profile, file)
  return profile
}

async function openProjectBoard(page: AppHandle['page']): Promise<void> {
  await page.getByRole('complementary').getByRole('button', { name: /^Painel E2E/ }).click()
  await setLayout(page, 'Painel')
  await expect(page.getByRole('article', { name: 'A1' })).toBeVisible()
}

test.describe('ReaDo empacotado', () => {
  test('primeiro uso mostra onboarding e atalhos', { tag: '@windows' }, async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await expect(
        page.getByRole('heading', { name: 'Bem-vindo ao ReaDo' })
      ).toBeVisible()
      await expect(
        page.getByText('Suas tarefas ficam no seu computador: sem conta e sem nuvem.')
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

      await (await openPreferences(page, 'Atualizações'))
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

  test('aplica Content Security Policy no renderer empacotado', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const policy = await page.evaluate(
        () =>
          document
            .querySelector('meta[http-equiv="Content-Security-Policy"]')
            ?.getAttribute('content') ?? ''
      )
      expect(policy).toContain("default-src 'self'")
      expect(policy).toContain("script-src 'self'")
      expect(policy).toContain("object-src 'none'")
      expect(policy).not.toContain('unsafe-eval')

      // A remote image is refused by the policy itself, before any request.
      const violated = await page.evaluate(
        () =>
          new Promise<string>((resolve) => {
            document.addEventListener(
              'securitypolicyviolation',
              (event) => resolve(event.violatedDirective),
              { once: true }
            )
            const image = document.createElement('img')
            image.src = 'https://example.com/pixel.png'
            document.body.appendChild(image)
            setTimeout(() => resolve('none'), 3000)
          })
      )
      expect(violated).toMatch(/^img-src/)
    } finally {
      await closeApp(handle)
    }
  })

  test('bloqueia rede e não carrega recursos externos', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      for (const url of ['https://example.com', 'https://api.github.com/zen']) {
        const blocked = await page.evaluate(async (target) => {
          try {
            await fetch(target, { mode: 'no-cors' })
            return false
          } catch {
            return true
          }
        }, url)
        expect(blocked, `a interface não pode acessar ${url}`).toBe(true)
      }

      // The GitHub allowlist belongs to the updater partition only, and it
      // still rejects any host outside the allowlist.
      const updaterOutcome = await handle.app.evaluate(async ({ session }) => {
        try {
          await session
            .fromPartition('electron-updater', { cache: false })
            .fetch('https://example.com')
          return 'reached'
        } catch {
          return 'blocked'
        }
      })
      expect(updaterOutcome).toBe('blocked')

      // Only elements that load something (plan E19d): an <a> in a
      // description or comment is opened outside the app, never loaded.
      const externalResources = await page.evaluate(() =>
        Array.from(
          document.querySelectorAll('img[src], script[src], iframe[src], video[src], audio[src], source[src], link[href]')
        )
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

  test('importar backup preserva preferências desta máquina e guarda cópia antes', async () => {
    const profile = createProfile()
    let handle = await launchApp(profile)
    try {
      await addTask(handle.page, 'Tarefa antes do import')
      await handle.page.evaluate(async () => {
        const rea = (window as unknown as {
          rea: { settings: { update: (input: unknown) => Promise<unknown> } }
        }).rea
        await rea.settings.update({
          patch: { theme: 'light', backupFolder: '/meu/backup', checkUpdatesOnStartup: false }
        })
      })
      await closeApp(handle, true)

      const exportPath = path.join(profile, 'export.json')
      runBackupExport(profile, exportPath)
      const backup = JSON.parse(readFileSync(exportPath, 'utf8')) as {
        formatVersion: number
        schemaVersion: number
        tables: Record<string, unknown[]>
      }
      expect(backup.formatVersion).toBe(2)
      expect(Number.isInteger(backup.schemaVersion)).toBe(true)

      // Another machine's preferences inside the backup.
      backup.tables.settings = [
        { key: 'theme', value: '"dark"' },
        { key: 'backupFolder', value: '"/outra/maquina"' },
        { key: 'checkUpdatesOnStartup', value: 'true' }
      ]
      const importPath = path.join(profile, 'import.json')
      writeFileSync(importPath, JSON.stringify(backup))
      runBackupImport(profile, importPath)

      const copies = readdirSync(path.join(profile, 'backups', 'pre-import'))
      expect(copies).toHaveLength(1)

      handle = await launchApp(profile)
      const settings = await handle.page.evaluate(async () => {
        const rea = (window as unknown as {
          rea: { bootstrap: () => Promise<{ data?: { settings: Record<string, unknown> } }> }
        }).rea
        return (await rea.bootstrap()).data?.settings
      })
      expect(settings).toMatchObject({
        theme: 'dark',
        backupFolder: '/meu/backup',
        checkUpdatesOnStartup: false
      })
      await expect(handle.page.getByText('Tarefa antes do import', { exact: true })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('banco de uma versão mais nova faz a CLI sair com código 3 sem alterá-lo', async () => {
    const profile = createProfile()
    const handle = await launchApp(profile)
    try {
      await closeApp(handle, true)
      const databasePath = path.join(profile, 'reado.db')
      const database = new Database(databasePath, { fileMustExist: true })
      try {
        database.pragma('user_version = 999')
      } finally {
        database.close()
      }

      const before = readFileSync(databasePath)
      const destination = path.join(profile, 'x.json')
      expect(runCliStatus(profile, [`--export-backup=${destination}`])).toBe(3)
      expect(existsSync(destination)).toBe(false)
      expect(readFileSync(databasePath).equals(before)).toBe(true)
      const reopened = new Database(databasePath, { readonly: true })
      try {
        expect(reopened.pragma('user_version', { simple: true })).toBe(999)
      } finally {
        reopened.close()
      }
    } finally {
      await closeApp(handle)
    }
    expect(existsSync(profile)).toBe(false)
  })

  test('anexa arquivo escolhido no diálogo do app e recusa token inventado', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      const filePath = path.join(handle.profile, 'nota-e2e.txt')
      writeFileSync(filePath, 'conteúdo do anexo')
      await app.evaluate(({ dialog }, target) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [target] })
      }, filePath)

      await addTask(page, 'Tarefa com anexo E2E')
      const panel = await openPanel(page, 'Tarefa com anexo E2E')
      await panel.getByRole('button', { name: 'Anexar arquivo' }).click()
      await expect(panel.getByText('nota-e2e.txt', { exact: true })).toBeVisible()
      await panel.getByRole('textbox', { name: 'Adicionar comentário' }).fill('Veja o anexo')
      await panel.getByRole('button', { name: 'Comentar', exact: true }).click()
      await expect(panel.getByText('Veja o anexo', { exact: true })).toBeVisible()
      await expect(panel.getByText('nota-e2e.txt', { exact: true })).toBeVisible()

      const forged = await page.evaluate(async () => {
        const rea = (window as unknown as {
          rea: {
            bootstrap: () => Promise<{ data?: { tasks: Array<{ id: string; content: string }> } }>
            comments: {
              create: (input: unknown) => Promise<{ ok: boolean; code?: string }>
            }
          }
        }).rea
        const task = (await rea.bootstrap()).data?.tasks.find(
          (item) => item.content === 'Tarefa com anexo E2E'
        )
        return rea.comments.create({
          taskId: task?.id,
          content: 'tentativa',
          attachments: [{ token: 'inventado', name: 'passwd', size: 1, mimeType: 'text/plain' }]
        })
      })
      expect(forged).toMatchObject({ ok: false, code: 'attachment.expired' })
    } finally {
      await closeApp(handle)
    }
  })

  test('assistente de P1 muda só as escolhidas para P4 e o desfazer volta', async () => {
    const profile = createProfile()
    const backupPath = path.join(profile, 'p1-antigas.json')
    writeLegacyP1Backup(backupPath)
    runBackupImport(profile, backupPath)
    const handle = await launchApp(profile)
    try {
      const { page } = handle
      const preferences = await openPreferences(page, 'Backups')
      const review = page.getByRole('dialog', { name: 'Revisar prioridades P1' })

      // Esc closes only the assistant, not the Preferences under it.
      await preferences.getByRole('button', { name: 'Revisar…' }).click()
      await expect(review).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(review).toBeHidden()
      await expect(preferences).toBeVisible()

      await preferences.getByRole('button', { name: 'Revisar…' }).click()
      await expect(review.getByRole('checkbox')).toHaveCount(2)
      await review.getByRole('checkbox', { name: /P1 de propósito/ }).uncheck()
      await review.getByRole('button', { name: 'Mudar 1 tarefa para P4' }).click()
      await expect(review).toBeHidden()
      await page.keyboard.press('Escape')
      await expect(preferences).toBeHidden()

      const converted = page.locator('[data-task-id]').filter({ hasText: 'P1 antiga A' })
      const kept = page.locator('[data-task-id]').filter({ hasText: 'P1 de propósito' })
      await expect(converted.getByRole('img', { name: /Prioridade/ })).toHaveCount(0)
      await expect(kept.getByRole('img', { name: 'Prioridade 1' })).toBeVisible()

      await page.keyboard.press('Control+z')
      await expect(converted.getByRole('img', { name: 'Prioridade 1' })).toBeVisible()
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

  test('mescla backup sem substituir dados e reutiliza etiquetas', { tag: '@windows' }, async () => {
    const profile = createProfile()
    let handle = await launchApp(profile)
    try {
      const { page } = handle
      await showSidebarFiltersLabels(page)
      await addTask(page, 'Tarefa atual')
      await createLabel(page, 'etiqueta-existente')

      const panel = await openPanel(page, 'Tarefa atual')
      // E61: "Etiquetas +" opens the search, as the original.
      await panel.getByRole('button', { name: 'Etiquetas', exact: true }).click()
      const labelInput = page.getByRole('combobox', { name: 'Adicionar etiqueta' })
      await labelInput.fill('etiqueta-existente')
      await labelInput.press('Enter')
      await page.keyboard.press('Escape')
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
        sidebar.getByRole('button', { name: /^Projeto Mesclado/ })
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

      await sidebar.getByRole('button', { name: /^Projeto Mesclado/ }).click()
      await expect(
        handle.page.getByText('Tarefa mesclada', { exact: true })
      ).toBeVisible()

      await closeApp(handle, true)
      runBackupMerge(profile, backupPath)
      handle = await launchApp(profile)
      await expect(
        handle.page.getByRole('complementary').getByRole('button', { name: /^Projeto Mesclado/ })
      ).toHaveCount(1)
      await expect(
        handle.page.getByText('Tarefa atual', { exact: true })
      ).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('abre em inglês com READO_LANGUAGE=en (E37g)', { tag: '@windows' }, async () => {
    const handle = await launchApp(undefined, { language: 'en' })
    try {
      const { page } = handle
      // launchApp already waited for lang="en" and "Main navigation › Inbox".
      await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toHaveCount(0)
    } finally {
      await closeApp(handle)
    }
  })

  test('cria, conclui e desfaz uma tarefa', { tag: '@windows' }, async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await showExtraControls(page)
      const content = 'Comprar café da E2E'
      await addTask(page, content)
      const task = page.getByText(content, { exact: true })

      await page.getByRole('button', { name: 'Concluir tarefa' }).click()
      await expect(task).toBeHidden()

      const undo = page.getByRole('button', { name: 'Desfazer', exact: true })
      await expect(undo).toBeEnabled()
      await undo.click()
      await expect(task).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('recorrente concluída aparece em Concluídas do Hoje e conta na Produtividade', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.keyboard.press('q')
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      await dialog.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Remédio E2E todo dia')
      await dialog.getByRole('button', { name: 'Adicionar tarefa' }).click()
      await expect(dialog).toBeHidden()

      const nav = page.getByRole('navigation', { name: 'Navegação principal' })
      await nav.getByRole('button', { name: /^Hoje/ }).click()
      const row = page.locator('[data-task-id]').filter({ hasText: 'Remédio E2E' })
      await expect(row).toBeVisible()
      await row.getByRole('button', { name: 'Concluir tarefa' }).click()
      // It advanced to tomorrow: out of today's list, into "Concluídas",
      // shown with "Tarefas concluídas" on (plan E44b, as in the original).
      await expect(row).toBeHidden()
      await page.getByRole('button', { name: /^Mostrar(: \d+)?$/ }).click()
      await page.getByRole('switch', { name: 'Tarefas concluídas' }).check()
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: /^Concluídas/ }).click()
      await expect(
        page.getByRole('button', { name: /Remédio E2E/ }).filter({ hasText: 'recorrente' })
      ).toBeVisible()

      await openProductivity(page)
      await expect(page.getByRole('heading', { name: 'Produtividade' })).toBeVisible()
      // The original's summary (E26): the recurring completion counts.
      const summary = page.getByText(/^1 tarefa concluída desde/)
      await expect(summary).toBeVisible()

      // E69: Productivity is a modal; undo with it closed, then open it again.
      await page.keyboard.press('Escape')
      await page.keyboard.press('Control+z')
      await openProductivity(page)
      await expect(page.getByText('Nenhuma tarefa concluída ainda.')).toBeVisible()
      await expect(summary).toBeHidden()
    } finally {
      await closeApp(handle)
    }
  })

  test('filtro em português mostra avisos no diálogo e no cabeçalho', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await showSidebarFiltersLabels(page)
      await addTask(page, 'Revisar orçamento E2E')

      await page.getByRole('button', { name: 'Adicionar filtro' }).click()
      const dialog = page.getByRole('dialog', { name: 'Novo filtro' })
      await dialog.getByLabel('Nome').fill('Sem data ou inexistente')
      await dialog.getByLabel('Consulta').fill('sem data | @inexistente')
      await expect(dialog.getByText('1 tarefa em aberto corresponde')).toBeVisible()
      await expect(dialog.getByText('A etiqueta @inexistente não existe')).toBeVisible()
      await dialog.getByRole('button', { name: 'Criar filtro' }).click()
      await expect(dialog).toBeHidden()

      await page.getByRole('button', { name: /^Sem data ou inexistente/ }).click()
      await expect(page.getByRole('heading', { name: 'Sem data ou inexistente' })).toBeVisible()
      await expect(page.getByText('Revisar orçamento E2E', { exact: true })).toBeVisible()
      await expect(
        page.getByRole('status', { name: 'Avisos da consulta' }).getByText(
          'A etiqueta @inexistente não existe'
        )
      ).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('seletor de data: texto, atalho, "sem data" e Esc que fecha só o seletor', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await addTask(page, 'Consulta E2E')
      const panel = await openPanel(page, 'Consulta E2E')
      // E61: an empty date is the label with "+"; a set one, the value.
      const trigger = panel.getByRole('button', { name: /^Data:/ })
      const picker = page.getByRole('dialog', { name: 'Escolher data' })
      await expect(trigger).toHaveText('Data')

      await trigger.click()
      await picker.getByLabel('Digite a data').fill('amanhã 15h')
      await expect(picker.getByText('Amanhã 15:00')).toBeVisible()
      await page.keyboard.press('Enter')
      await expect(picker).toBeHidden()
      await expect(trigger).toHaveText('Amanhã 15:00')

      // A quick option moves the day and keeps the time.
      await trigger.click()
      await picker.getByRole('button', { name: /^Hoje/ }).click()
      await expect(trigger).toHaveText('Hoje 15:00')

      // Esc closes the picker only; the panel stays and the focus returns.
      await trigger.click()
      await expect(picker).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(picker).toBeHidden()
      await expect(panel).toBeVisible()
      await expect(trigger).toBeFocused()

      await trigger.click()
      await picker.getByLabel('Digite a data').fill('sem data')
      await expect(picker.getByText('Remove a data')).toBeVisible()
      await page.keyboard.press('Enter')
      await expect(trigger).toHaveText('Data')
    } finally {
      await closeApp(handle)
    }
  })

  test('painel: Esc no título descarta, clique fora salva e o foco volta à linha', { tag: '@windows' }, async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await addTask(page, 'Título original E2E')
      const row = page.getByText('Título original E2E', { exact: true })
      await row.click()
      const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
      const title = panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })
      await expect(panel.getByRole('button', { name: 'Fechar detalhes' })).toBeFocused()

      // Esc in the title: back to the saved text, the panel stays (E31a).
      await title.fill('Título descartado E2E')
      await page.keyboard.press('Escape')
      await expect(title).toHaveJSProperty('textContent', 'Título original E2E')
      await expect(panel).toBeVisible()

      // A click outside the panel saves what was typed and closes it (E31b).
      await title.fill('Título salvo ao fechar E2E')
      await page.mouse.click(20, 300)
      await expect(panel).toBeHidden()
      await expect(page.getByText('Título salvo ao fechar E2E', { exact: true })).toBeVisible()
      await expect(page.getByText('Título descartado E2E', { exact: true })).toHaveCount(0)

      // Esc outside the fields closes; the list gets the focus back.
      await page.getByText('Título salvo ao fechar E2E', { exact: true }).click()
      await expect(panel).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()
      // The focus comes back right after React re-renders (lib/useFocusTrap).
      await expect
        .poll(() => page.evaluate(() => Boolean(document.activeElement?.closest('[data-task-id]'))))
        .toBe(true)
    } finally {
      await closeApp(handle)
    }
  })

  test('toast "Desfazer" desfaz a própria ação e recusa se outra veio depois', { tag: '@windows' }, async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await addTask(page, 'Concluir pelo toast E2E')
      const row = page.locator('[data-task-id]').filter({ hasText: 'Concluir pelo toast E2E' })
      await row.getByRole('button', { name: 'Concluir tarefa' }).click()
      await expect(row).toBeHidden()
      await page.getByRole('button', { name: 'Desfazer: Tarefa concluída' }).click()
      await expect(row).toBeVisible()

      // Complete again, then make another change: the old toast refuses.
      await row.getByRole('button', { name: 'Concluir tarefa' }).click()
      await expect(row).toBeHidden()
      const stale = page.getByRole('button', { name: 'Desfazer: Tarefa concluída' })
      await expect(stale).toBeVisible()
      await addTask(page, 'Outra alteração E2E')
      await stale.click()
      await expectToast(page, 'Outra alteração veio depois', 'alert')
      await expect(row).toBeHidden()
      await expect(page.getByText('Outra alteração E2E', { exact: true })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('menu da tarefa: clique direito, agendar, copiar link, duplicar, adicionar abaixo e mover', { tag: '@windows' }, async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      await createProject(page, 'Destino E2E')
      await page
        .getByRole('navigation', { name: 'Navegação principal' })
        .getByRole('button', { name: /^Entrada/ })
        .click()
      await addTask(page, 'Menu E2E')
      const rows = page.locator('[data-task-id]').filter({ hasText: 'Menu E2E' })
      const row = rows.first()
      const menu = page.getByRole('menu', { name: 'Ações da tarefa' })

      // Right click → Agendar ▸ Amanhã (E11a, E11f).
      await schedule(page, 'Menu E2E', /^Amanhã/)
      await expect(row).toContainText('Amanhã')

      // Copiar link (E11d).
      await openTaskMenu(page, 'Menu E2E')
      // E64: the link and the text are under "Conteúdo", as the original.
      await menu.getByRole('menuitem', { name: 'Conteúdo' }).click()
      await page.getByRole('menu', { name: 'Conteúdo' }).getByRole('menuitem', { name: 'Copiar link' }).click()
      const id = await row.getAttribute('data-task-id')
      await expect
        .poll(() => app.evaluate(({ clipboard }) => clipboard.readText()))
        .toBe(`reado://task/${id}`)

      // Duplicar: the copy goes right below (E11c).
      await openTaskMenu(page, 'Menu E2E')
      await menu.getByRole('menuitem', { name: 'Duplicar' }).click()
      await expect(rows).toHaveCount(2)

      // Shift+F10 on the focused row, then "Adicionar tarefa abaixo" (E11e/f).
      await row.locator('[data-row-focus]').focus()
      await page.keyboard.press('Shift+F10')
      await expect(menu).toBeVisible()
      await menu.getByRole('menuitem', { name: 'Adicionar tarefa abaixo' }).click()
      await page.getByRole('textbox', { name: 'Nova tarefa' }).fill('Logo abaixo E2E')
      await page.keyboard.press('Enter')
      // The draft and the saved task can coexist during IPC. Measure
      // the actual row only after the composer has cleared its text.
      const below = page.locator('main [data-task-id] [data-row-focus]').getByText('Logo abaixo E2E', { exact: true })
      await expect(page.locator('main [data-inline-composer]').getByText('Logo abaixo E2E', { exact: true })).toHaveCount(0)
      await expect(below).toBeVisible()
      const first = await row.boundingBox()
      const added = await below.boundingBox()
      const copy = await rows.nth(1).boundingBox()
      expect(first!.y).toBeLessThan(added!.y)
      expect(added!.y).toBeLessThan(copy!.y)

      // Mover para… with the search box (E11b).
      await openTaskMenu(page, 'Menu E2E')
      await menu.getByRole('menuitem', { name: 'Mover para…' }).click()
      const dialog = page.getByRole('dialog', { name: 'Mover tarefa' })
      await dialog.getByRole('combobox').fill('destino')
      await page.keyboard.press('Enter')
      await expect(dialog).toBeHidden()
      await expect(rows).toHaveCount(1)
    } finally {
      await closeApp(handle)
    }
  })

  test('reagendar: atrasadas, dias do Em breve, lote e calendário (E12, E23b)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await showExtraControls(page)
      const nav = page.getByRole('navigation', { name: 'Navegação principal' })
      const group = (id: string) => page.locator(`[data-group="${id}"]`)
      const quickAdd = async (text: string): Promise<void> => {
        await page.keyboard.press('q')
        const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
        await dialog.getByRole('textbox', { name: 'Adicionar tarefa' }).fill(text)
        await dialog.getByRole('button', { name: 'Adicionar tarefa' }).click()
        await expect(dialog).toBeHidden()
      }
      await quickAdd('Atrasada E2E ontem')
      await quickAdd('Mover E2E amanhã')

      // "Reagendar" on the overdue group (E12a).
      await nav.getByRole('button', { name: /^Hoje/ }).click()
      await expect(group('overdue')).toContainText('Atrasada E2E')
      await group('overdue').getByRole('button', { name: 'Reagendar' }).click()
      await page.getByRole('dialog', { name: 'Escolher data' }).getByRole('button', { name: /^Hoje/ }).click()
      await expect(group('overdue')).toHaveCount(0)
      await expect(group('today')).toContainText('Atrasada E2E')

      // Em breve: "Hoje" on top (E23f; no overdue left after the reschedule
      // above) + the first 4 weeks (27 days, E65; more load on scroll) = 28
      // groups; add on an empty day (E23b).
      await nav.getByRole('button', { name: /^Em breve/ }).click()
      await expect(page.locator('[data-group]')).toHaveCount(28)
      const empty = group(dayInAppZone(3))
      await empty.getByRole('button', { name: /Adicionar tarefa/ }).click()
      await page.getByRole('textbox', { name: 'Nova tarefa' }).fill('No dia vazio E2E')
      await page.keyboard.press('Enter')
      await expect(empty).toContainText('No dia vazio E2E')
      await page.keyboard.press('Escape')

      // Drag from tomorrow to another day reschedules it (E12b).
      const grip = group(dayInAppZone(1))
        .locator('[data-task-id]')
        .filter({ hasText: 'Mover E2E' })
        .getByRole('button', { name: 'Mover tarefa' })
      // Day 2, not further: with "Hoje" on top (E23f), the view title (E51
      // adjustment) and the week strip (E59) above the list, later days sit in
      // the auto-scroll band at the bottom of the window during the drag.
      await dragTo(page, grip, group(dayInAppZone(2)))
      await expect(group(dayInAppZone(2))).toContainText('Mover E2E')

      // Bulk "Data" (E12d).
      await page.getByRole('button', { name: 'Selecionar tarefas' }).click()
      for (const content of ['Mover E2E', 'No dia vazio E2E']) {
        await page.locator('[data-task-id]').filter({ hasText: content }).getByRole('button', { name: 'Selecionar tarefa' }).click()
      }
      await page.getByRole('toolbar', { name: 'Ações em lote' }).getByRole('button', { name: 'Data' }).click()
      await page.getByRole('dialog', { name: 'Escolher data' }).getByRole('button', { name: /^Amanhã/ }).click()
      await expect(group(dayInAppZone(1))).toContainText('Mover E2E')
      await expect(group(dayInAppZone(1))).toContainText('No dia vazio E2E')

      // Calendar: drag a chip to another day (E12c).
      await setLayout(page, 'Calendário')
      // The week is the default since E99: tomorrow or the day after can fall outside it.
      await page.getByRole('button', { name: 'Mês', exact: true }).click()
      const chip = page.locator(`[data-day="${dayInAppZone(1)}"]`).getByRole('button', { name: /Mover E2E/ })
      const target = page.locator(`[data-day="${dayInAppZone(2)}"]`)
      // All six weeks fit. Centering the new window with the wheel would change the day.
      await expect(target).toBeInViewport()
      await expect(chip).toBeInViewport()
      await dragTo(page, chip, target)
      await expect(target).toContainText('Mover E2E')
    } finally {
      await closeApp(handle)
    }
  })

  test('editor de recorrência: semanal, n-ésimo dia do mês, remover e regra inválida (E13, E8f)', async () => {
    const profile = createProfile()
    const backupPath = path.join(profile, 'regra-invalida.json')
    writeInvalidRecurrenceBackup(backupPath)
    runBackupImport(profile, backupPath)
    const handle = await launchApp(profile)
    try {
      const { page } = handle
      const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
      // E61: the repetition lives in the date, as the original: "Repetir"
      // at the foot of the date picker; the date's title says the rule.
      const due = panel.getByRole('button', { name: /^Data:/ })
      const picker = page.getByRole('dialog', { name: 'Escolher data' })
      const editor = page.getByRole('dialog', { name: 'Repetição personalizada' })
      const repeat = {
        click: async (): Promise<void> => {
          await due.click()
          await picker.getByRole('button').last().click()
          await page.getByRole('menuitem', { name: 'Personalizar…' }).click()
        }
      }

      // An invalid stored rule is shown as such (E8f).
      await page.getByText('Regra quebrada', { exact: true }).click()
      await expect(panel.getByText('Recorrência inválida')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()

      await addTask(page, 'Academia E2E')
      await page.getByText('Academia E2E', { exact: true }).click()
      await expect(due).not.toHaveAttribute('title')

      // Weekly on Monday and Wednesday.
      await repeat.click()
      await editor.getByRole('combobox', { name: 'Frequência' }).click()
      await editor.getByRole('option', { name: 'Semana', exact: true }).click()
      for (const pressed of await editor.getByRole('group', { name: 'Dias da semana' }).getByRole('button', { pressed: true }).all()) {
        await pressed.click()
      }
      await editor.getByRole('button', { name: 'segunda-feira' }).click()
      await editor.getByRole('button', { name: 'quarta-feira' }).click()
      await expect(editor).toContainText('Toda semana: seg, qua')
      await editor.getByRole('button', { name: 'Salvar' }).click()
      await expect(editor).toBeHidden()
      await expect(due).toHaveAttribute('title', 'Toda semana: seg, qua')
      await expect(due).not.toHaveText('Data')

      // Monthly on the second Tuesday; Esc closes only the editor.
      await repeat.click()
      await editor.getByRole('combobox', { name: 'Frequência' }).click()
      await editor.getByRole('option', { name: 'Mês', exact: true }).click()
      await editor.getByRole('radio', { name: /^Na / }).check()
      await editor.getByLabel('Qual').selectOption('2')
      await editor.getByLabel('Dia da semana').selectOption('TU')
      await expect(editor).toContainText('Todo mês, na segunda terça-feira')
      await page.keyboard.press('Escape')
      await expect(editor).toBeHidden()
      await expect(panel).toBeVisible()
      await expect(due).toHaveAttribute('title', 'Toda semana: seg, qua')

      await repeat.click()
      await editor.getByRole('combobox', { name: 'Frequência' }).click()
      await editor.getByRole('option', { name: 'Mês', exact: true }).click()
      await editor.getByRole('radio', { name: /^Na / }).check()
      await editor.getByLabel('Qual').selectOption('2')
      await editor.getByLabel('Dia da semana').selectOption('TU')
      await editor.getByRole('button', { name: 'Salvar' }).click()
      await expect(due).toHaveAttribute('title', 'Todo mês, na segunda terça-feira')

      await due.click()
      await picker.getByRole('button').last().click()
      await page.getByRole('menuitem', { name: 'Não repetir' }).click()
      await expect(due).not.toHaveAttribute('title')
    } finally {
      await closeApp(handle)
    }
  })

  test('consistência: etiqueta nova na barra, criar dentro de filtro, aviso fora dele e Esc na seleção (E32)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await showExtraControls(page)
      await showSidebarFiltersLabels(page)
      const quickAdd = async (text: string): Promise<void> => {
        await page.keyboard.press('q')
        const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
        await dialog.getByRole('textbox', { name: 'Adicionar tarefa' }).fill(text)
        await dialog.getByRole('button', { name: 'Adicionar tarefa' }).click()
        await expect(dialog).toBeHidden()
      }

      // "@casa" creates the label: it shows in the sidebar right away (E32.1).
      await quickAdd('Varrer a sala @casa')
      await expect(page.getByRole('button', { name: /^casa/ })).toBeVisible()

      // A filter view gives its query to new tasks (E32.5).
      await page.getByRole('button', { name: 'Adicionar filtro' }).click()
      const filterDialog = page.getByRole('dialog', { name: 'Novo filtro' })
      await filterDialog.getByLabel('Nome').fill('Casa hoje')
      await filterDialog.getByLabel('Consulta').fill('@casa & hoje')
      await filterDialog.getByRole('button', { name: 'Criar filtro' }).click()
      await page.getByRole('button', { name: /^Casa hoje/ }).click()
      await quickAdd('Lavar a louça')
      await expect(page.getByText('Lavar a louça', { exact: true })).toBeVisible()

      // Created outside the filter: the toast says so and opens it.
      await quickAdd('Lavar o carro amanhã')
      await expect(page.getByText('Tarefa criada, mas fora deste filtro')).toBeVisible()
      await page.getByRole('button', { name: 'Abrir: Tarefa criada, mas fora deste filtro' }).click()
      await expect(page.getByRole('dialog', { name: 'Detalhes da tarefa' })).toBeVisible()
      await page.keyboard.press('Escape')

      // Esc leaves selection mode (E32.12).
      await page.getByRole('button', { name: 'Selecionar tarefas' }).click()
      await expect(page.getByRole('button', { name: 'Selecionar tarefa' }).first()).toBeVisible()
      await page.locator('[data-task-id]').first().getByRole('button', { name: 'Selecionar tarefa' }).click()
      await expect(page.getByRole('toolbar', { name: 'Ações em lote' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('toolbar', { name: 'Ações em lote' })).toBeHidden()
      await expect(page.getByRole('button', { name: 'Selecionar tarefa', exact: true })).toHaveCount(0)
    } finally {
      await closeApp(handle)
    }
  })

  test('quadro fora de projeto: "Mostrar mais" depois de 50 cartões, sem sumir tarefas (E103)', async () => {
    const profile = createProfile()
    const backup = new BackupBuilder()
    const today = todayInAppZone()
    for (let index = 1; index <= 101; index++) {
      backup.task(`hoje-${index}`, `Entrega ${index}`, { due_date: today })
    }
    const file = path.join(profile, 'hoje.json')
    writeFileSync(file, backup.toJSON(), 'utf8')
    runBackupImport(profile, file)
    const handle = await launchApp(profile)
    try {
      const { page } = handle
      await page.keyboard.press('g')
      await page.keyboard.press('t')
      await setLayout(page, 'Painel')
      const column = page.locator('[data-board-column]').filter({ has: page.getByRole('article') })
      const cards = column.getByRole('article')
      await expect(cards).toHaveCount(50)
      await pickUpOnBoard(page, cards.first())
      const overlay = page.locator('[data-board-overlay]')
      await expect(overlay).toHaveAttribute('aria-hidden', 'true')
      await expect(overlay).toContainText('Entrega')
      await page.keyboard.press('Escape')
      await expect(overlay).toHaveCount(0)
      await expect(cards).toHaveCount(50)
      await pickUpOnBoard(page, cards.first())
      await expect(overlay).toBeVisible()
      await page.keyboard.press('Enter')
      await expect(overlay).toHaveCount(0)
      await expect(page.getByRole('dialog', { name: 'Detalhes da tarefa' })).toHaveCount(0)

      await column.getByRole('button', { name: 'Mostrar mais 51', exact: true }).click()
      await expect(cards).toHaveCount(100)
      await column.getByRole('button', { name: 'Mostrar mais 1', exact: true }).click()
      await expect(cards).toHaveCount(101)
      const names = await cards.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('aria-label')))
      expect(names.sort()).toEqual(Array.from({ length: 101 }, (_, index) => `Entrega ${index + 1}`).sort())
      await expect(column.getByRole('button', { name: /Mostrar mais/ })).toHaveCount(0)
    } finally {
      await closeApp(handle)
    }
  })

  test('quadro: soltar o cartão na posição de outro cartão da coluna de destino (E103)', async () => {
    const handle = await launchApp(projectBoardProfile())
    try {
      const { page } = handle
      await openProjectBoard(page)
      const b = page.getByRole('region', { name: 'B', exact: true })
      const moveTo = async (locator: Locator): Promise<void> => {
        const box = await locator.boundingBox()
        if (!box) throw new Error('Alvo do arrasto sem posição')
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 20 })
      }
      const source = page.getByRole('article', { name: 'A1' })
      await pickUpOnBoard(page, source)
      await expect(page.locator('[data-board-overlay]')).toBeVisible()
      await page.keyboard.press('ArrowRight')
      await expect(page.locator('[aria-live]').filter({ hasText: 'A1 está sobre' })).toContainText(/A1 está sobre B/)
      await page.keyboard.press('Escape')
      await expect(page.locator('[data-board-overlay]')).toHaveCount(0)
      await moveTo(source)
      await page.mouse.down()
      await moveTo(b.getByRole('button', { name: 'Adicionar tarefa', exact: true }))
      await expect(b).toHaveClass(/columnDragOver/)
      await expect(page.locator('[data-board-column][class*="columnDragOver"]')).toHaveCount(1)
      const overlay = page.locator('[data-board-overlay]')
      await expect(overlay).toHaveAttribute('aria-hidden', 'true')
      await expect(overlay).toHaveAttribute('inert', '')
      await expect(overlay).toContainText('A1')
      await expect(page.locator('[data-board-card]')).toHaveCount(5)
      await moveTo(b.getByRole('article', { name: 'B2' }))
      await expect(page.locator('[aria-live]').filter({ hasText: /A1 está sobre B2/ })).toBeAttached()
      await expect(b).toHaveClass(/columnDragOver/)
      await expect(page.locator('[data-board-column][class*="columnDragOver"]')).toHaveCount(1)
      await page.mouse.up()
      await expect(overlay).toHaveCount(0)
      await expect(b.getByRole('article')).toHaveCount(4)
      await expect(b.getByRole('article')).toContainText(['B1', 'A1', 'B2', 'B3'])
    } finally {
      await closeApp(handle)
    }
  })

  test('quadro: reordenar coluna por mouse e por teclado (E103)', async () => {
    const handle = await launchApp(projectBoardProfile())
    try {
      const { page } = handle
      await openProjectBoard(page)
      const grip = (name: string) => page.getByRole('button', { name: `Mover a coluna ${name}`, exact: true })
      const order = () => page.locator('[data-board-column]').evaluateAll((cols) => cols.map((col) => col.getAttribute('aria-label')))
      const from = await grip('A').boundingBox()
      const to = await grip('B').boundingBox()
      if (!from || !to) throw new Error('Alça da coluna sem posição')
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
      await page.mouse.down()
      await page.mouse.move(from.x + from.width / 2 + 50, from.y + from.height / 2, { steps: 12 })
      // The actual column must follow the pointer even before reaching the next column.
      await expect(page.locator('[aria-live]').filter({ hasText: 'A está sobre A.' })).toBeAttached()
      await expect.poll(async () => (await grip('A').boundingBox())?.x ?? 0).toBeCloseTo(from.x + 50, 0)
      await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 25 })
      await expect(page.locator('[aria-live]').filter({ hasText: 'A está sobre B.' })).toBeAttached()
      await page.mouse.up()
      await expect.poll(order).toEqual(['(Nenhuma seção)', 'B', 'A'])

      const moveColumn = async (name: string, target: string, key: 'ArrowLeft' | 'ArrowRight'): Promise<void> => {
        await pickUpOnBoard(page, grip(name))
        const live = page.locator('[aria-live]').filter({ hasText: `${name} está sobre` })
        await expect(live).toContainText(`${name} está sobre ${name}.`)
        await expect(page.locator('[data-board-overlay]')).toHaveCount(0)
        await page.keyboard.press(key)
        await expect(live).toContainText(`${name} está sobre ${target}.`)
        await page.keyboard.press('Enter')
      }
      await moveColumn('A', 'B', 'ArrowLeft')
      await expect.poll(order).toEqual(['(Nenhuma seção)', 'A', 'B'])
      await moveColumn('A', 'B', 'ArrowRight')
      await expect.poll(order).toEqual(['(Nenhuma seção)', 'B', 'A'])
    } finally {
      await closeApp(handle)
    }
  })

  test('quadro: cartão solto vai para o fim da coluna com as subtarefas, e o desfazer volta (E34a)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Quadro E2E')
      await page.getByRole('complementary').getByRole('button', { name: /^Quadro E2E/ }).click()
      for (const name of ['Fazer', 'Feito']) {
        await page.getByRole('button', { name: 'Ações do projeto' }).click()
        await page.getByRole('menuitem', { name: 'Adicionar seção' }).click()
        const dialog = page.getByRole('dialog', { name: 'Adicionar seção' })
        await dialog.getByLabel('Nome da seção').fill(name)
        await dialog.getByRole('button', { name: 'Adicionar seção' }).click()
        await expect(dialog).toBeHidden()
      }
      await setLayout(page, 'Painel')

      const column = (name: string) => page.getByRole('region', { name, exact: true })
      const addCard = async (name: string, content: string): Promise<void> => {
        await column(name).getByRole('button', { name: 'Adicionar tarefa', exact: true }).click()
        const input = column(name).getByRole('textbox').first()
        await input.fill(content)
        await input.press('Enter')
        await expect(column(name).getByText(content, { exact: true })).toBeVisible()
      }
      await addCard('Feito', 'Já feito')
      await addCard('Feito', 'Também feito')
      await addCard('Fazer', 'Arrastar E2E')

      // A subtask from the details panel: the card counts it, with a label.
      await column('Fazer').getByText('Arrastar E2E', { exact: true }).click()
      const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
      await panel.getByRole('button', { name: 'Adicionar subtarefa' }).click()
      const subtaskInput = panel.locator('[aria-placeholder="Adicionar subtarefa…"]')
      await subtaskInput.fill('Filha E2E')
      await subtaskInput.press('Enter')
      await expectSavedSubtask(panel, 'Filha E2E')
      await panel.getByRole('button', { name: 'Fechar detalhes' }).click()
      await expect(panel).toBeHidden()
      // As the original (E76): "0/1" on the card and the subtask listed inside it, collapsible.
      const subtasksToggle = column('Fazer').getByRole('button', { name: '0 de 1 subtarefas concluídas' })
      // The last column adds a section (E76).
      await page.getByRole('button', { name: 'Adicionar seção', exact: true }).last().click()
      await page.getByPlaceholder('Nome da seção').fill('Revisar E76')
      await page.getByPlaceholder('Nome da seção').press('Enter')
      await expect(column('Revisar E76')).toBeVisible()
      await expect(subtasksToggle).toHaveText('0/1')
      await expect(column('Fazer').getByText('Filha E2E', { exact: true })).toBeVisible()
      await subtasksToggle.click()
      await expect(column('Fazer').getByText('Filha E2E', { exact: true })).toBeHidden()

      // dnd-kit needs pointer moves on the way (plan E34b): the suite's helper.
      await dragTo(
        page,
        column('Fazer').getByRole('article', { name: 'Arrastar E2E' }),
        column('Feito').getByRole('button', { name: 'Adicionar tarefa', exact: true })
      )
      // Exactly three cards, in this order: the dropped one is last.
      await expect(column('Feito').getByRole('article')).toHaveCount(3)
      await expect(column('Feito').getByRole('article')).toContainText([
        'Já feito',
        'Também feito',
        'Arrastar E2E'
      ])
      const sectionOf = async (content: string): Promise<string | null> =>
        page.evaluate(async (text) => {
          const rea = (window as unknown as {
            rea: {
              bootstrap: () => Promise<{
                data: {
                  tasks: Array<{ content: string; sectionId: string | null }>
                  sections: Array<{ id: string; name: string }>
                }
              }>
            }
          }).rea
          const { data } = await rea.bootstrap()
          const task = data.tasks.find((item) => item.content === text)
          return data.sections.find((section) => section.id === task?.sectionId)?.name ?? null
        }, content)
      expect(await sectionOf('Arrastar E2E')).toBe('Feito')
      expect(await sectionOf('Filha E2E')).toBe('Feito')

      await page.keyboard.press('Control+z')
      await expect(column('Fazer').getByText('Arrastar E2E', { exact: true })).toBeVisible()
      expect(await sectionOf('Filha E2E')).toBe('Fazer')
    } finally {
      await closeApp(handle)
    }
  })

  test('importa uma exportação CSV do Todoist pelo app empacotado', { tag: '@windows' }, async () => {
    const profile = createProfile()
    runTodoistImport(profile, 'todoist-import-sample.csv')
    const handle = await launchApp(profile)
    try {
      const { page } = handle
      await page.getByRole('button', { name: /^todoist-import-sample/ }).click()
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

  test('importa o JSON do Todoist pelas Preferências, mostra o que ficou de fora e desfaz num passo (E35a)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      await app.evaluate(({ dialog }, target) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [target] })
      }, fixturePath('todoist-sync-sample.json'))
      const preferences = await openPreferences(page, 'Backups')
      await preferences.getByRole('button', { name: 'Backup (.zip), CSV ou JSON' }).click()

      const report = page.getByRole('dialog', { name: 'Importação do Todoist' })
      await expect(report).toBeVisible()
      // E35b: the Inbox goes to ReaDo's Inbox; the archived section comes archived.
      await expect(report.getByText('1 projeto, 2 seções, 7 tarefas, 2 etiquetas')).toBeVisible()
      await expect(report.getByText('1 tarefa concluída não importada')).toBeVisible()
      await expect(report.getByText('2 itens excluídos ignorados')).toBeVisible()
      await expect(report.getByText('3 itens arquivados ignorados')).toBeVisible()
      await expect(report.getByText(/repetição .* não reconhecida/)).toHaveCount(0)
      await report.getByRole('button', { name: 'Fechar' }).click()
      await expect(report).toBeHidden()
      await preferences.getByRole('button', { name: 'Fechar' }).click()
      await expect(preferences).toBeHidden()

      const sidebar = page.getByRole('complementary')
      await sidebar.getByRole('button', { name: /^Casa Todoist/ }).click()
      await expect(page.getByText('Limpar a cozinha', { exact: true })).toBeVisible()
      await expect(page.getByText('Regar as plantas', { exact: true })).toBeVisible()
      await expect(sidebar.getByRole('button', { name: /^Projeto antigo/ })).toHaveCount(0)

      await page.keyboard.press('Control+z')
      await expect(sidebar.getByRole('button', { name: /^Casa Todoist/ })).toHaveCount(0)
      await expect(page.getByText('Desfeito: Importar do Todoist')).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('lembrete na hora notifica e o painel aberto mostra; com notificações desligadas não acumula (E21)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      // Notification mocked in the main process: what would show is recorded.
      await app.evaluate(({ Notification }) => {
        const shown: string[] = []
        ;(globalThis as { __shownNotifications?: string[] }).__shownNotifications = shown
        Notification.isSupported = () => true
        Notification.prototype.show = function (this: { title: string; body: string }) {
          shown.push(`${this.title} | ${this.body}`)
        }
      })
      const shown = (): Promise<string[]> =>
        app.evaluate(() => (globalThis as { __shownNotifications?: string[] }).__shownNotifications ?? [])
      const minutesAgo = (minutes: number): Promise<string> =>
        page.evaluate((offset) => {
          const date = new Date(Date.now() - offset * 60_000)
          const pad = (value: number): string => String(value).padStart(2, '0')
          return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
        }, minutes)

      await addTask(page, 'Tomar remédio E2E')
      const panel = await openPanel(page, 'Tomar remédio E2E')
      // E61: "Lembretes +" opens the form in a popover, as the original.
      await panel.getByRole('button', { name: 'Lembretes', exact: true }).click()
      await page.getByLabel('Data do lembrete').fill(await minutesAgo(1))
      await page.getByRole('button', { name: 'Adicionar lembrete' }).click()
      await page.keyboard.press('Escape')
      // Goes off at once (not at the next 30 s tick) and the open panel hears it.
      await expect(panel.getByText('já passou')).toBeVisible()
      expect(await shown()).toEqual(['Tomar remédio E2E | Lembrete de tarefa'])

      // Notifications off: marked as gone off, nothing shows, nothing piles up.
      await page.evaluate(async () => {
        const rea = (window as unknown as {
          rea: { settings: { update: (input: unknown) => Promise<unknown> } }
        }).rea
        await rea.settings.update({ patch: { notifications: false } })
      })
      await panel.getByRole('button', { name: 'Lembretes', exact: true }).click()
      await page.getByLabel('Data do lembrete').fill(await minutesAgo(2))
      await page.getByRole('button', { name: 'Adicionar lembrete' }).click()
      await page.keyboard.press('Escape')
      await expect(panel.getByText('já passou')).toHaveCount(2)
      expect(await shown()).toHaveLength(1)
    } finally {
      await closeApp(handle)
    }
  })

  test('arquiva e restaura uma tarefa', { tag: '@windows' }, async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const content = 'Arquivar pela E2E'
      await addTask(page, content)

      await page.getByRole('button', { name: 'Mais ações da tarefa' }).click()
      await page.getByRole('menuitem', { name: 'Arquivar tarefa' }).click()
      const inboxTask = page.getByText(content, { exact: true })
      await expect(inboxTask).toBeHidden()

      await page.getByRole('button', { name: 'Projetos arquivados' }).click()
      await expect(page.getByRole('heading', { name: 'Arquivados' })).toBeVisible()
      const archivedTask = page.getByText(content, { exact: true })
      await expect(archivedTask).toBeVisible()

      await archivedTask.locator('..').getByRole('button', { name: 'Restaurar' }).click()
      await expect(page.getByRole('heading', { name: 'Nada arquivado' })).toBeVisible()

      await page.getByRole('button', { name: /Entrada/ }).click()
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
      // The help lists the command registry (E15c).
      await expect(dialog.getByText('Próxima tarefa', { exact: true })).toBeVisible()
      await expect(dialog.getByText('Concluir a tarefa', { exact: true })).toBeVisible()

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

  test('teclado na lista: setas, uma parada de Tab e ações na tarefa focada (E15)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      for (const content of ['Teclado A', 'Teclado B', 'Teclado C']) await addTask(page, content)
      const row = (content: string) => page.locator('[data-task-id]').filter({ hasText: content }).first()
      const button = (content: string) => row(content).locator('[data-row-focus]')

      // ↑/↓, J/K, Home/End move between rows; only one row is a Tab stop.
      await button('Teclado A').focus()
      await page.keyboard.press('ArrowDown')
      await expect(button('Teclado B')).toBeFocused()
      await page.keyboard.press('j')
      await expect(button('Teclado C')).toBeFocused()
      await page.keyboard.press('k')
      await expect(button('Teclado B')).toBeFocused()
      await page.keyboard.press('Home')
      await expect(button('Teclado A')).toBeFocused()
      await page.keyboard.press('End')
      await expect(button('Teclado C')).toBeFocused()
      await expect(button('Teclado C')).toHaveAttribute('tabindex', '0')
      await expect(button('Teclado A')).toHaveAttribute('tabindex', '-1')

      // 1–4 set the priority; Ctrl+Enter (alias of e) completes.
      await button('Teclado B').focus()
      await page.keyboard.press('1')
      await expect(row('Teclado B').getByRole('img', { name: 'Prioridade 1' })).toBeVisible()
      await button('Teclado C').focus()
      await page.keyboard.press('Control+Enter')
      await expect(page.getByText('Teclado C', { exact: true })).toBeHidden()

      // Ctrl+E edits the focused row (decision 18, E120).
      await button('Teclado A').focus()
      await page.keyboard.press('Control+e')
      const editor = page.getByRole('form', { name: 'Editar tarefa' })
      await expect(editor.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toBeFocused()
      await expect(page.getByRole('dialog', { name: 'Detalhes da tarefa' })).toBeHidden()
      await page.keyboard.press('Escape')
      await expect(editor).toBeHidden()
      await expect(button('Teclado A')).toBeFocused()

      // t, v and Shift+Delete (and Delete) open their dialogs on the row.
      await button('Teclado A').focus()
      await page.keyboard.press('t')
      await expect(page.getByRole('dialog', { name: 'Escolher data' })).toBeVisible()
      await page.keyboard.press('Escape')
      await button('Teclado A').focus()
      await page.keyboard.press('v')
      await expect(page.getByRole('dialog', { name: 'Mover tarefa' })).toBeVisible()
      await page.keyboard.press('Escape')
      await button('Teclado A').focus()
      await page.keyboard.press('Shift+Delete')
      await expect(page.getByRole('alertdialog', { name: 'Excluir tarefa?' })).toBeVisible()
      await page.keyboard.press('Escape')

      // x selects (Space is an alias).
      await button('Teclado A').focus()
      await page.keyboard.press('x')
      await expect(page.getByRole('toolbar', { name: 'Ações em lote' })).toContainText('1 selecionada')
      await page.getByRole('button', { name: 'Sair da seleção' }).click()

      // The palette offers the focused task's actions.
      await button('Teclado B').focus()
      await page.keyboard.press('Control+Shift+P')
      const palette = page.getByRole('dialog', { name: 'Paleta de comandos' })
      await expect(palette.getByText('Tarefa: Teclado B')).toBeVisible()
      await palette.getByRole('option', { name: 'Concluir a tarefa' }).click()
      await expect(page.getByText('Teclado B', { exact: true })).toBeHidden()
    } finally {
      await closeApp(handle)
    }
  })

  test('menu do projeto funciona pelo teclado e devolve o foco', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Projeto Teclado')
      await page.getByRole('button', { name: /Projeto Teclado/ }).first().click()
      const trigger = page.getByRole('button', { name: 'Ações do projeto' })
      const menu = page.getByRole('menu', { name: 'Ações do projeto' })
      const item = (name: string) => menu.getByRole('menuitem', { name })

      await trigger.focus()
      await page.keyboard.press('Enter')
      // E83: the top menu starts with "Editar", as the original's (add above/below only from the sidebar).
      await expect(item('Editar')).toBeFocused()
      await page.keyboard.press('ArrowDown')
      await expect(item('Adicionar aos favoritos')).toBeFocused()
      await page.keyboard.press('End')
      await expect(item('Excluir')).toBeFocused()
      await page.keyboard.press('s')
      await expect(item('Salvar como modelo')).toBeFocused()

      // Esc closes only the menu and gives the focus back to its button.
      await page.keyboard.press('Escape')
      await expect(menu).toBeHidden()
      await expect(trigger).toBeFocused()
      await expect(page.getByRole('heading', { name: 'Projeto Teclado' })).toBeVisible()

      // Enter chooses the focused item.
      await page.keyboard.press('Enter')
      await expect(item('Editar')).toBeFocused()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('dialog', { name: 'Editar projeto' })
      await expect(dialog).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      // The dialog gives the focus back to the menu button (E31e).
      await expect(trigger).toBeFocused()
    } finally {
      await closeApp(handle)
    }
  })

  test('Preferências mostram o atalho global que está valendo, e o selo diz Local (E10)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      const active = await app.evaluate(
        ({ globalShortcut }) =>
          ['Control+Space', 'Control+Shift+Space'].find((accelerator) => globalShortcut.isRegistered(accelerator)) ??
          null
      )
      await expect(page.getByRole('complementary').getByText('Local', { exact: true })).toBeVisible()
      const preferences = await openPreferences(page, 'Desktop')
      // The quick add field (E27a) shows the shortcut in effect.
      const field = preferences.getByRole('button', { name: /^Adicionar tarefa de qualquer lugar/ })
      if (active === null) {
        await expect(preferences.getByRole('alert')).toHaveText('Esse atalho já está em uso por outro aplicativo.')
      } else {
        await expect(field.locator('kbd')).toHaveText(
          active === 'Control+Space' ? ['Ctrl', 'Espaço'] : ['Ctrl', 'Shift', 'Espaço']
        )
      }
      await expect(preferences.getByText(/\(M8\)/)).toHaveCount(0)
    } finally {
      await closeApp(handle)
    }
  })

  test('o processo principal grava log em arquivo e as Preferências abrem a pasta (E2d)', async () => {
    const handle = await launchApp()
    try {
      const { page, app, profile } = handle
      const logs = path.join(profile, 'logs')
      const logFile = path.join(logs, 'main.log')
      await expect.poll(() => existsSync(logFile)).toBe(true)
      expect(readFileSync(logFile, 'utf8')).toMatch(/\[info\] --- .* start \(pid \d+\)/)

      await app.evaluate(({ shell }) => {
        const opened: string[] = []
        ;(globalThis as { __openedPaths?: string[] }).__openedPaths = opened
        shell.openPath = async (target: string) => {
          opened.push(target)
          return ''
        }
      })
      const preferences = await openPreferences(page, 'Backups')
      await preferences
        .locator('div', { has: page.getByText('Registros do app', { exact: true }) })
        .last()
        .getByRole('button', { name: 'Abrir pasta' })
        .click()
      await expect
        .poll(() => app.evaluate(() => (globalThis as { __openedPaths?: string[] }).__openedPaths ?? []))
        .toEqual([logs])
    } finally {
      await closeApp(handle)
    }
  })

  test('Preferências: Esc fecha só a confirmação e atalhos não fecham o diálogo', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const file = path.join(handle.profile, 'teclado.json')
      writeFileSync(file, new BackupBuilder().task('nova', 'Para conferir').toJSON())
      await handle.app.evaluate(({ dialog }, target) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [target] })
      }, file)
      const preferences = await openPreferences(page, 'Backups')
      await preferences.getByRole('button', { name: 'Importar' }).click()
      const confirm = page.getByRole('alertdialog', { name: 'Importar backup?' })
      await expect(confirm).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(confirm).toBeHidden()
      await expect(preferences).toBeVisible()

      // "g i" (go to Inbox) must not close the dialog (E31c).
      await preferences.getByRole('button', { name: 'Fechar' }).focus()
      await page.keyboard.press('g')
      await page.keyboard.press('i')
      await page.keyboard.press('Control+z')
      await expect(preferences).toBeVisible()

      await page.keyboard.press('Escape')
      await expect(preferences).toBeHidden()
    } finally {
      await closeApp(handle)
    }
  })

  test('arrastar pelo teclado é anunciado em português (E31i)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await addTask(page, 'Arrastar pelo teclado E2E')
      const row = page.locator('[data-task-id]').filter({ hasText: 'Arrastar pelo teclado E2E' })
      const grip = row.getByRole('button', { name: 'Mover tarefa' })

      const describedBy = await grip.getAttribute('aria-describedby')
      expect(describedBy).toBeTruthy()
      await expect(page.locator(`[id="${describedBy}"]`)).toContainText('Espaço ou Enter')

      await grip.focus()
      await page.keyboard.press('Space')
      // One live region per drag list; "sobre" follows "Pegou" right away.
      const live = page
        .locator('[id^="DndLiveRegion"]')
        .filter({ hasText: 'Arrastar pelo teclado E2E' })
      await expect(live).toHaveText(/Pegou Arrastar pelo teclado E2E\.|está sobre/)
      // dnd-kit's keyboard sensor starts listening a tick after the drag
      // starts; under load an early Esc can be missed, so retry it.
      await expect(async () => {
        await page.keyboard.press('Escape')
        await expect(live).toContainText('Arrasto cancelado', { timeout: 500 })
      }).toPass({ timeout: 5_000 })
    } finally {
      await closeApp(handle)
    }
  })

  test('subtarefas: Ctrl+] e Ctrl+[, recolher que persiste, arrasto horizontal e árvore no painel', async () => {
    const profile = createProfile()
    let handle = await launchApp(profile)
    const rowOf = (content: string) =>
      handle.page.locator('[data-task-id]').filter({ hasText: content }).first()
    const depthOf = (content: string) =>
      handle.page.locator(`[data-depth]:has(> [data-task-id]:has-text("${content}"))`)
    try {
      const { page } = handle
      await createProject(page, 'Árvore E2E')
      await page.getByRole('button', { name: /Árvore E2E/ }).first().click()
      await addTask(page, 'Pai E2E')
      await addTask(page, 'Filha E2E')
      await addTask(page, 'Neta E2E')

      // Ctrl+] puts "Filha" under "Pai"; Ctrl+Z undoes; Ctrl+] again. The list
      // re-renders after the last add: wait until the row really has the focus.
      await expect(async () => {
        await rowOf('Filha E2E').locator('[data-row-focus]').focus()
        await expect(rowOf('Filha E2E').locator('[data-row-focus]')).toBeFocused({ timeout: 200 })
      }).toPass()
      await page.keyboard.press('Control+BracketRight')
      await expect(depthOf('Filha E2E')).toHaveAttribute('data-depth', '1')
      await page.keyboard.press('Control+z')
      await expect(depthOf('Filha E2E')).toHaveAttribute('data-depth', '0')
      await rowOf('Filha E2E').locator('[data-row-focus]').focus()
      await page.keyboard.press('Control+BracketRight')
      await expect(depthOf('Filha E2E')).toHaveAttribute('data-depth', '1')

      // Dragging "Neta" to the right puts it under "Filha" (tree pattern).
      const grip = rowOf('Neta E2E').getByRole('button', { name: 'Mover tarefa' })
      const box = await grip.boundingBox()
      if (!box) throw new Error('no drag handle')
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      for (let step = 1; step <= 10; step += 1) {
        await page.mouse.move(box.x + box.width / 2 + step * 7, box.y + box.height / 2 + 1)
      }
      await page.mouse.up()
      await expect(depthOf('Neta E2E')).toHaveAttribute('data-depth', '2')

      // Ctrl+[ takes it one level up again.
      await rowOf('Neta E2E').locator('[data-row-focus]').focus()
      await page.keyboard.press('Control+BracketLeft')
      await expect(depthOf('Neta E2E')).toHaveAttribute('data-depth', '1')
      await rowOf('Neta E2E').locator('[data-row-focus]').focus()
      await page.keyboard.press('Control+BracketRight')
      await expect(depthOf('Neta E2E')).toHaveAttribute('data-depth', '2')

      // dnd-kit captures document clicks for 50 ms after the drag. As
      // in E111, finish this independent click outside that interval.
      await rowOf('Pai E2E').locator('[data-row-focus]').click({ delay: 80 })
      const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
      await expect(panel.getByText('Filha E2E', { exact: true })).toBeVisible()
      await expect(panel.getByText('Neta E2E', { exact: true })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()

      // Collapsing hides the subtasks and survives a restart.
      await rowOf('Pai E2E').getByRole('button', { name: 'Recolher subtarefas' }).click()
      await expect(page.getByText('Filha E2E', { exact: true })).toBeHidden()
      await closeApp(handle, true)
      handle = await launchApp(profile)
      await handle.page.getByRole('button', { name: /Árvore E2E/ }).first().click()
      await expect(handle.page.getByText('Pai E2E', { exact: true })).toBeVisible()
      await expect(handle.page.getByText('Filha E2E', { exact: true })).toBeHidden()
      await rowOf('Pai E2E').getByRole('button', { name: 'Expandir subtarefas' }).click()
      await expect(handle.page.getByText('Neta E2E', { exact: true })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('reordena tarefas por arrastar e desfaz/refaz', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await showExtraControls(page)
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

      const undo = page.getByRole('button', { name: 'Desfazer', exact: true })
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
      await showExtraControls(page)
      await createProject(page, 'Projeto E2E')
      const project = page.getByText('Projeto E2E', { exact: true })

      await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
      await expect(project).toBeHidden()
      await page.getByRole('button', { name: 'Refazer' }).click()
      await expect(project).toBeVisible()

      await page.getByRole('button', { name: /Projeto E2E/ }).first().click()
      await addTask(page, 'Tarefa do projeto E2E')
      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Arquivar', exact: true }).click()
      await expect(project).toBeHidden()

      await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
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
      await showExtraControls(page)
      await createProject(page, 'Projeto Excluir E2E')
      await page.getByRole('button', { name: /Projeto Excluir E2E/ }).first().click()
      await addTask(page, 'Tarefa do projeto excluído')

      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Excluir', exact: true }).click()
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Excluir projeto' })
        .click()
      await expect(page.getByText('Projeto Excluir E2E', { exact: true })).toBeHidden()

      await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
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
      await showExtraControls(page)
      await createProject(page, 'Projeto Renomear')
      await page.getByRole('button', { name: /Projeto Renomear/ }).first().click()
      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Editar', exact: true }).click()

      const dialog = page.getByRole('dialog', { name: 'Editar projeto' })
      await dialog.getByLabel('Nome').fill('Projeto Renomeado')
      await dialog.getByRole('button', { name: 'Salvar' }).click()
      await expect(page.getByRole('heading', { name: 'Projeto Renomeado' })).toBeVisible()

      await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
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
      await showExtraControls(page)
      await showSidebarFiltersLabels(page)
      await createLabel(page, 'etiqueta-alfa')
      const alpha = page.getByText('etiqueta-alfa', { exact: true })

      await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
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

      await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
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

      await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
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
      await showExtraControls(page)
      await showSidebarFiltersLabels(page)
      await addTask(page, 'Tarefa com etiqueta E2E')
      await createLabel(page, 'etiqueta-excluir')

      const panel = await openPanel(page, 'Tarefa com etiqueta E2E')
      // E61: "Etiquetas +" opens the search, as the original.
      await panel.getByRole('button', { name: 'Etiquetas', exact: true }).click()
      const labelInput = page.getByRole('combobox', { name: 'Adicionar etiqueta' })
      await labelInput.fill('etiqueta-excluir')
      await labelInput.press('Enter')
      await page.keyboard.press('Escape')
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
      // Deleting the open label switches the view to the Inbox; clicking
      // "Desfazer" while that header re-renders was occasionally lost.
      await expect(
        page.getByRole('heading', { name: 'Entrada', exact: true })
      ).toBeVisible()

      await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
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

  test('editar e reordenar etiqueta vinculada e desfazer mantém o vínculo', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await showExtraControls(page)
      await showSidebarFiltersLabels(page)
      await addTask(page, 'Tarefa vinculada E2E')
      await createLabel(page, 'etiqueta-vinculo')
      await createLabel(page, 'etiqueta-outra')

      const panel = await openPanel(page, 'Tarefa vinculada E2E')
      // E61: "Etiquetas +" opens the search, as the original.
      await panel.getByRole('button', { name: 'Etiquetas', exact: true }).click()
      const labelInput = page.getByRole('combobox', { name: 'Adicionar etiqueta' })
      await labelInput.fill('etiqueta-vinculo')
      await labelInput.press('Enter')
      await page.keyboard.press('Escape')
      await expect(panel.getByText('etiqueta-vinculo', { exact: true })).toBeVisible()
      await panel.getByRole('button', { name: 'Fechar detalhes' }).click()

      await page.getByRole('button', { name: /etiqueta-vinculo/ }).first().click()
      const chip = (name: string) =>
        page.locator('[data-task-id]').getByText(`@${name}`, { exact: true })
      await expect(chip('etiqueta-vinculo')).toBeVisible()

      await page.getByRole('button', { name: 'Ações da etiqueta' }).click()
      await page.getByRole('menuitem', { name: 'Editar etiqueta' }).click()
      const dialog = page.getByRole('dialog', { name: 'Editar etiqueta' })
      await dialog.getByLabel('Nome').fill('etiqueta-vinculo-2')
      await dialog.getByRole('button', { name: 'Salvar' }).click()
      await expect(chip('etiqueta-vinculo-2')).toBeVisible()

      // Older versions removed the label from every task on undo/redo here.
      await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
      await expect(chip('etiqueta-vinculo')).toBeVisible()
      await page.getByRole('button', { name: 'Refazer' }).click()
      await expect(chip('etiqueta-vinculo-2')).toBeVisible()

      const sidebar = page.getByRole('complementary')
      const renamed = sidebar.getByText('etiqueta-vinculo-2', { exact: true })
      const other = sidebar.getByText('etiqueta-outra', { exact: true })
      await dragTo(page, sidebar.getByRole('button', { name: 'Reordenar etiqueta' }).first(), other)
      // A hidden label has no position (y returns Infinity); neither order is valid then.
      const relativeY = async (): Promise<number> => {
        const [a, b] = await Promise.all([y(renamed), y(other)])
        return Number.isFinite(a) && Number.isFinite(b) ? a - b : Number.NaN
      }
      // Wait for the reorder: undoing too early reverts the rename instead (E98 flake).
      await expect.poll(relativeY).toBeGreaterThan(0)
      await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
      await expect.poll(relativeY).toBeLessThan(0)
      await expect(chip('etiqueta-vinculo-2')).toBeVisible()
      await expect(page.getByText('Tarefa vinculada E2E', { exact: true })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('recusa ciclo de subtarefas e continua respondendo', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await addTask(page, 'Pai ciclo E2E')
      await addTask(page, 'Filha ciclo E2E')

      const outcome = await page.evaluate(async () => {
        type Result = { ok: boolean; error?: string; data?: unknown }
        const rea = (window as unknown as {
          rea: {
            bootstrap: () => Promise<
              Result & { data?: { tasks: Array<{ id: string; content: string }> } }
            >
            tasks: {
              update: (input: { id: string; parentId: string | null }) => Promise<Result>
              delete: (id: string) => Promise<Result>
            }
          }
        }).rea
        const snapshot = await rea.bootstrap()
        const find = (content: string): string => {
          const found = snapshot.data?.tasks.find((task) => task.content === content)
          if (!found) throw new Error(`tarefa não encontrada: ${content}`)
          return found.id
        }
        const parent = find('Pai ciclo E2E')
        const child = find('Filha ciclo E2E')
        const nest = await rea.tasks.update({ id: child, parentId: parent })
        const cycle = await rea.tasks.update({ id: parent, parentId: child })
        const removed = await rea.tasks.delete(parent)
        return { nest: nest.ok, cycle: cycle.ok, cycleError: cycle.error ?? '', removed: removed.ok }
      })

      expect(outcome.nest).toBe(true)
      expect(outcome.cycle).toBe(false)
      expect(outcome.cycleError).toContain('subtarefas')
      expect(outcome.removed).toBe(true)

      // The main process is still responsive after the refused cycle.
      await addTask(page, 'Depois do ciclo E2E')
    } finally {
      await closeApp(handle)
    }
  })

  test('tarefa nova sem prioridade nasce sem bandeira (P4)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await addTask(page, 'Sem prioridade E2E')
      // "p2" is consumed by the parser, so addTask() cannot wait for the raw text.
      await page.keyboard.press('q')
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      await dialog.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Com prioridade E2E p2')
      await dialog.getByRole('button', { name: 'Adicionar tarefa' }).click()
      await expect(dialog).toBeHidden()
      await expect(page.getByText('Com prioridade E2E', { exact: true })).toBeVisible()

      const plain = page.locator('[data-task-id]').filter({ hasText: 'Sem prioridade E2E' })
      await expect(plain.getByRole('img', { name: /Prioridade/ })).toHaveCount(0)

      const urgent = page.locator('[data-task-id]').filter({ hasText: 'Com prioridade E2E' })
      await expect(urgent.getByRole('img', { name: 'Prioridade 2' })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('restaura só o que foi arquivado junto e tira tarefas de projeto arquivado da invisibilidade', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const outcome = await page.evaluate(async () => {
        const rea = (window as unknown as { rea: any }).rea
        const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
        const project = (await rea.projects.create({ name: 'Projeto Arquivo E2E' })).data
        const create = async (content: string) =>
          (await rea.tasks.create({ content, projectId: project.id })).data.id as string
        const before = await create('Arquivada antes E2E')
        const together = await create('Arquivada com o projeto E2E')
        const alone = await create('Restaurada sozinha E2E')

        await rea.archive.archiveTasks({ ids: [before] })
        await wait(20)
        await rea.archive.archiveProject(project.id)

        // Restoring one task while its project stays archived.
        const restored = (await rea.archive.restoreTasks({ ids: [alone] })).data
        await rea.archive.restoreProject(project.id)

        const tasks = (await rea.bootstrap()).data.tasks as Array<{
          id: string
          projectId: string | null
        }>
        const archived = (await rea.archive.list()).data.tasks as Array<{ id: string }>
        return {
          movedToInbox: restored.movedToInbox as number,
          aloneProject: tasks.find((task) => task.id === alone)?.projectId,
          togetherActive: tasks.some((task) => task.id === together),
          beforeActive: tasks.some((task) => task.id === before),
          beforeArchived: archived.some((task) => task.id === before)
        }
      })

      expect(outcome.movedToInbox).toBe(1)
      expect(outcome.aloneProject).toBeNull()
      expect(outcome.togetherActive).toBe(true)
      expect(outcome.beforeActive).toBe(false)
      expect(outcome.beforeArchived).toBe(true)

      await page.reload()
      // The app reopens on its start page (Today, E50c): to the Inbox, as a person.
      await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Entrada/ }).click()
      await expect(page.getByRole('heading', { name: 'Entrada', exact: true })).toBeVisible()
      await expect(page.getByText('Restaurada sozinha E2E', { exact: true })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('desfazer a exclusão da seção e depois a edição mantém a tarefa visível na seção (E29.7, E24a)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const sectionId = await page.evaluate(async () => {
        const rea = (window as unknown as { rea: any }).rea
        const project = (await rea.projects.create({ name: 'Projeto Seções E2E' })).data
        const doomed = (await rea.sections.create({ projectId: project.id, name: 'Seção excluída' }))
          .data
        await rea.sections.create({ projectId: project.id, name: 'Seção que fica' })
        const task = (
          await rea.tasks.create({
            content: 'Tarefa na seção E2E',
            projectId: project.id,
            sectionId: doomed.id
          })
        ).data
        await rea.tasks.update({ id: task.id, content: 'Tarefa na seção E2E editada' })
        await rea.sections.delete(doomed.id)
        // Since E24a the deletion takes the task and is undone first; then
        // the edit. The section is back, so the task stays in it.
        await rea.history.undo()
        await rea.history.undo()
        const restored = ((await rea.bootstrap()).data.tasks as Array<{
          id: string
          sectionId: string | null
          content: string
        }>).find((item) => item.id === task.id)
        return restored?.content === 'Tarefa na seção E2E' && restored.sectionId === doomed.id ? 'ok' : JSON.stringify(restored)
      })
      expect(sectionId).toBe('ok')

      await page.reload()
      await page.getByRole('button', { name: /Projeto Seções E2E/ }).first().click()
      await expect(page.getByText('Tarefa na seção E2E', { exact: true })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('reordena projetos e desfaz', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await showExtraControls(page)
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

      await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
      await expect.poll(async () => (await y(first)) < (await y(second))).toBe(true)
    } finally {
      await closeApp(handle)
    }
  })

  test('opções de visão: ordem do dia no Hoje sem mexer na caixa de entrada; ordenar por nome tira o arrastar (E17)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const nav = page.getByRole('navigation', { name: 'Navegação principal' })
      const quickAdd = async (text: string): Promise<void> => {
        await page.keyboard.press('q')
        const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
        await dialog.getByRole('textbox', { name: 'Adicionar tarefa' }).fill(text)
        await dialog.getByRole('button', { name: 'Adicionar tarefa' }).click()
        await expect(dialog).toBeHidden()
      }
      await quickAdd('Dia Alfa hoje')
      await quickAdd('Dia Beta hoje')
      const alfa = page.getByText('Dia Alfa', { exact: true })
      const beta = page.getByText('Dia Beta', { exact: true })

      // Reordenar no Hoje muda só a ordem do dia (E17b).
      await nav.getByRole('button', { name: /^Hoje/ }).click()
      await expect(alfa).toBeVisible()
      expect(await y(alfa)).toBeLessThan(await y(beta))
      await dragTo(page, page.getByRole('button', { name: 'Mover tarefa' }).first(), beta)
      await expect.poll(async () => (await y(alfa)) > (await y(beta))).toBe(true)

      await nav.getByRole('button', { name: /^Entrada/ }).click()
      await expect(alfa).toBeVisible()
      expect(await y(alfa)).toBeLessThan(await y(beta))

      // Ordenar por nome, decrescente: sem alça de arrastar (E17a).
      await expect(page.getByRole('button', { name: 'Mover tarefa' }).first()).toBeVisible()
      const options = page.getByRole('button', { name: /^Mostrar(: \d+)?$/ })
      await options.click()
      const box = page.getByRole('dialog', { name: 'Opções de visão' })
      await chooseDisplayOption(box, 'Classificar', 'Nome')
      await chooseDisplayOption(box, 'Direção', 'Decrescente')
      await expect.poll(async () => (await y(alfa)) > (await y(beta))).toBe(true)
      await expect(page.getByRole('button', { name: 'Mover tarefa' })).toHaveCount(0)
      await page.keyboard.press('Escape')

      // A escolha fica guardada por visão: o Hoje continua na ordem do dia.
      await nav.getByRole('button', { name: /^Hoje/ }).click()
      await expect(page.getByRole('button', { name: 'Mover tarefa' }).first()).toBeVisible()
      await nav.getByRole('button', { name: /^Entrada/ }).click()
      await expect(options).toHaveAttribute('data-active', 'true')
      expect(await y(alfa)).toBeGreaterThan(await y(beta))

      await options.click()
      await box.getByRole('button', { name: 'Redefinir tudo' }).click()
      await expect.poll(async () => (await y(alfa)) < (await y(beta))).toBe(true)
      await expect(options).toHaveAttribute('data-active', 'false')
    } finally {
      await closeApp(handle)
    }
  })

  test('favoritos de etiqueta e filtro, e ordem dos filtros que fica depois de reiniciar (E18)', async () => {
    const profile = createProfile()
    let handle = await launchApp(profile)
    try {
      const { page } = handle
      await showSidebarFiltersLabels(page)
      const sidebar = page.getByRole('complementary')
      const createFilter = async (name: string, query: string): Promise<void> => {
        await sidebar.getByRole('button', { name: 'Adicionar filtro' }).click()
        const dialog = page.getByRole('dialog', { name: 'Novo filtro' })
        await dialog.getByLabel('Nome').fill(name)
        await dialog.getByLabel('Consulta').fill(query)
        await dialog.getByRole('button', { name: 'Criar filtro' }).click()
        await expect(dialog).toBeHidden()
      }
      await createLabel(page, 'etiqueta-fav')
      await createFilter('Filtro Um', 'hoje')
      await createFilter('Filtro Dois', 'p1')
      const one = sidebar.getByText('Filtro Um', { exact: true })
      const two = sidebar.getByText('Filtro Dois', { exact: true })
      expect(await y(one)).toBeLessThan(await y(two))

      // Favoritar pelo menu da etiqueta e do filtro (E18a).
      await sidebar.getByRole('button', { name: 'etiqueta-fav', exact: true }).click()
      await page.getByRole('button', { name: 'Ações da etiqueta' }).click()
      await page.getByRole('menuitem', { name: 'Adicionar aos favoritos' }).click()
      await sidebar.getByRole('button', { name: 'Filtro Dois', exact: true }).first().click()
      await page.getByRole('button', { name: 'Ações do filtro' }).click()
      await page.getByRole('menuitem', { name: 'Adicionar aos favoritos' }).click()
      // Favoritos fica no topo: cada item aparece ali e na própria lista.
      await expect(sidebar.getByText('etiqueta-fav', { exact: true })).toHaveCount(2)
      await expect(two).toHaveCount(2)

      // Arrastar "Filtro Um" para baixo de "Filtro Dois" (E18b).
      await dragTo(page, sidebar.getByRole('button', { name: 'Reordenar filtro' }).first(), two.last())
      await expect.poll(async () => (await y(one)) > (await y(two.last()))).toBe(true)

      await closeApp(handle, true)
      handle = await launchApp(profile)
      const again = handle.page.getByRole('complementary')
      await expect(again.getByText('etiqueta-fav', { exact: true })).toHaveCount(2)
      await expect(again.getByText('Filtro Dois', { exact: true })).toHaveCount(2)
      expect(await y(again.getByText('Filtro Um', { exact: true }))).toBeGreaterThan(
        await y(again.getByText('Filtro Dois', { exact: true }).last())
      )
    } finally {
      await closeApp(handle)
    }
  })

  test('subprojetos: criar pelo menu, recolher, caminho, mover pelo diálogo e para o lado, excluir em cascata (E16)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await showExtraControls(page)
      const sidebar = page.getByRole('complementary')
      const rowOf = (name: string) =>
        sidebar.locator('[data-depth]').filter({ has: page.getByText(name, { exact: true }) })

      await createProject(page, 'Casa E2E')
      await sidebar.getByRole('button', { name: 'Casa E2E', exact: true }).click()
      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Adicionar subprojeto' }).click()
      const create = page.getByRole('dialog', { name: 'Novo subprojeto' })
      await expect(create.getByLabel('Projeto pai')).toHaveValue(/.+/)
      await create.getByLabel('Nome').fill('Cozinha E2E')
      await create.getByRole('button', { name: 'Criar projeto' }).click()
      await expect(rowOf('Cozinha E2E')).toHaveAttribute('data-depth', '1')

      // Recolher esconde o subprojeto; mostrar traz de volta.
      await sidebar.getByRole('button', { name: 'Esconder subprojetos de Casa E2E' }).click()
      await expect(sidebar.getByText('Cozinha E2E', { exact: true })).toBeHidden()
      await sidebar.getByRole('button', { name: 'Mostrar subprojetos de Casa E2E' }).click()
      await expect(rowOf('Cozinha E2E')).toBeVisible()

      // O cabeçalho do subprojeto mostra o caminho, que leva ao pai.
      await sidebar.getByRole('button', { name: 'Cozinha E2E', exact: true }).click()
      const path = page.getByRole('navigation', { name: 'Caminho do projeto' })
      await expect(path.getByRole('button', { name: 'Casa E2E', exact: true })).toBeVisible()

      // Diálogo: sem pai vira projeto principal; o desfazer devolve.
      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Editar', exact: true }).click()
      const edit = page.getByRole('dialog', { name: 'Editar projeto' })
      await edit.getByLabel('Projeto pai').selectOption('')
      await edit.getByRole('button', { name: 'Salvar' }).click()
      await expect(rowOf('Cozinha E2E')).toHaveAttribute('data-depth', '0')
      // E55: a top project's path is just "Meus projetos /", as the original.
      await expect(path).toHaveText('Meus projetos/')
      await expect(path.getByRole('button', { name: 'Casa E2E', exact: true })).toHaveCount(0)
      await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
      await expect(rowOf('Cozinha E2E')).toHaveAttribute('data-depth', '1')

      // Arrastar para a direita põe o projeto dentro do de cima. Com Casa
      // recolhida, ele só pode descer um nível e vai para o fim dela.
      await createProject(page, 'Trabalho E2E')
      await expect(rowOf('Trabalho E2E')).toHaveAttribute('data-depth', '0')
      await sidebar.getByRole('button', { name: 'Esconder subprojetos de Casa E2E' }).click()
      const grip = rowOf('Trabalho E2E').getByRole('button', { name: 'Reordenar projeto' })
      const box = await grip.boundingBox()
      if (!box) throw new Error('no drag handle')
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      for (let step = 1; step <= 10; step += 1) {
        await page.mouse.move(box.x + box.width / 2 + step * 7, box.y + box.height / 2 + 1)
      }
      await page.mouse.up()
      await expect(sidebar.getByText('Trabalho E2E', { exact: true })).toBeHidden()
      // dnd-kit swallows document clicks for 50 ms after a drag ends.
      await page.waitForTimeout(150)
      await sidebar.getByRole('button', { name: 'Mostrar subprojetos de Casa E2E' }).click()
      await expect(rowOf('Trabalho E2E')).toHaveAttribute('data-depth', '1')
      expect(await y(sidebar.getByText('Cozinha E2E', { exact: true }))).toBeLessThan(
        await y(sidebar.getByText('Trabalho E2E', { exact: true }))
      )

      // Excluir o pai leva os dois subprojetos; um desfazer traz tudo.
      await sidebar.getByRole('button', { name: 'Casa E2E', exact: true }).click()
      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Excluir', exact: true }).click()
      const confirm = page.getByRole('alertdialog')
      await expect(confirm).toContainText('os 2 subprojetos')
      await confirm.getByRole('button', { name: 'Excluir projeto' }).click()
      for (const name of ['Casa E2E', 'Cozinha E2E', 'Trabalho E2E']) {
        await expect(sidebar.getByText(name, { exact: true })).toBeHidden()
      }
      await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
      await expect(rowOf('Casa E2E')).toHaveAttribute('data-depth', '0')
      await expect(rowOf('Cozinha E2E')).toHaveAttribute('data-depth', '1')
      await expect(rowOf('Trabalho E2E')).toHaveAttribute('data-depth', '1')
    } finally {
      await closeApp(handle)
    }
  })

  test('sintaxe de filtros (E22): aviso único no upgrade e uma lista por parte da vírgula', async () => {
    const profile = createProfile()
    const today = todayInAppZone()
    const backup = new BackupBuilder()
      .task('e22-today', 'Lista hoje E2E', { due_date: today })
      .task('e22-p1', 'Lista p1 E2E', { priority: 1 })
      .filter('e22-filter', 'Duas listas E2E', 'hoje, p1')
    const backupPath = path.join(profile, 'e22-backup.json')
    writeFileSync(backupPath, backup.toJSON(), 'utf8')
    runBackupImport(profile, backupPath)

    let handle = await launchApp(profile)
    try {
      const { page } = handle
      await showSidebarFiltersLabels(page)
      // First launch after the change: one notice naming the affected filter.
      await expectToast(page, /A sintaxe de filtros mudou.*Duas listas E2E/)

      await page.getByRole('complementary').getByRole('button', { name: /^Duas listas E2E/ }).first().click()
      const todayHeader = page.getByRole('button', { name: /^hoje/, expanded: true })
      const p1Header = page.getByRole('button', { name: /^p1/, expanded: true })
      await expect(todayHeader).toBeVisible()
      await expect(p1Header).toBeVisible()
      const todayTask = page.getByText('Lista hoje E2E', { exact: true })
      const p1Task = page.getByText('Lista p1 E2E', { exact: true })
      await expect(todayTask).toBeVisible()
      await expect(p1Task).toBeVisible()
      expect(await y(todayHeader)).toBeLessThan(await y(todayTask))
      expect(await y(todayTask)).toBeLessThan(await y(p1Header))
      expect(await y(p1Header)).toBeLessThan(await y(p1Task))
    } finally {
      await closeApp(handle, true)
    }

    handle = await launchApp(profile)
    try {
      const { page } = handle
      await page.getByRole('complementary').getByRole('button', { name: /^Duas listas E2E/ }).first().click()
      await expect(page.getByText('Lista p1 E2E', { exact: true })).toBeVisible()
      // The notice does not come back.
      await expect(page.getByRole('status').filter({ hasText: 'A sintaxe de filtros mudou' })).toHaveCount(0)
    } finally {
      await closeApp(handle)
    }
  })

  test('lembrete antes da tarefa: aba no painel, 30 min antes e aviso sem hora (E21a)', async () => {
    const profile = createProfile()
    const backup = new BackupBuilder()
      .task('e21-timed', 'Reunião com hora E2E', { due_date: dayInAppZone(30), due_datetime: `${dayInAppZone(30)}T18:00:00.000Z` })
      .task('e21-allday', 'Dia inteiro E2E', { due_date: dayInAppZone(31) })
    const backupPath = path.join(profile, 'e21-backup.json')
    writeFileSync(backupPath, backup.toJSON(), 'utf8')
    runBackupImport(profile, backupPath)

    const handle = await launchApp(profile)
    try {
      const { page } = handle
      let panel = await openPanel(page, 'Reunião com hora E2E')
      await panel.getByRole('button', { name: 'Lembretes', exact: true }).click()
      await page.getByRole('tab', { name: 'Antes da tarefa' }).click()
      await expect(page.getByRole('tab', { name: 'Antes da tarefa' })).toHaveAttribute('aria-selected', 'true')
      await expect(page.getByRole('combobox', { name: 'Antecedência' })).toHaveText('30 min antes')
      await page.getByRole('button', { name: 'Adicionar lembrete' }).click()
      await page.keyboard.press('Escape')
      // The list item (the select has an option with the same text); its title is the real time.
      await expect(panel.locator('span[title]', { hasText: '30 min antes' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()

      panel = await openPanel(page, 'Dia inteiro E2E')
      await panel.getByRole('button', { name: 'Lembretes', exact: true }).click()
      await page.getByRole('tab', { name: 'Antes da tarefa' }).click()
      await expect(page.getByText('Dê uma hora à tarefa para lembrar antes dela')).toBeVisible()
      await expect(page.getByRole('combobox', { name: 'Antecedência' })).toHaveCount(0)
    } finally {
      await closeApp(handle)
    }
  })

  test('lembrete automático: ligado nas Preferências, a tarefa com hora já nasce com "30 min antes" (E21b)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const preferences = await openPreferences(page, 'Lembretes')
      const select = preferences.getByRole('combobox', { name: 'Lembrete automático' })
      await expect(select).toHaveValue('off')
      await select.selectOption('30')
      // Applied at once, as the original (E50): just close.
      await preferences.getByRole('button', { name: 'Fechar' }).click()
      await expect(preferences).toBeHidden()

      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Automático E2E amanhã às 10h')
      await quickAdd.getByRole('button', { name: 'Adicionar tarefa' }).click()
      await expect(quickAdd).toBeHidden()

      const panel = await openPanel(page, 'Automático E2E')
      await expect(panel.locator('span[title]', { hasText: '30 min antes' })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('Preferências: "Enviar lembrete de teste" mostra uma notificação (E21d)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      await app.evaluate(({ Notification }) => {
        const shown: string[] = []
        ;(globalThis as { __shownNotifications?: string[] }).__shownNotifications = shown
        Notification.isSupported = () => true
        Notification.prototype.show = function (this: { title: string; body: string }) {
          shown.push(`${this.title} | ${this.body}`)
        }
      })
      const preferences = await openPreferences(page, 'Lembretes')
      await preferences.getByRole('button', { name: 'Testar notificação' }).click()
      await expect
        .poll(() => app.evaluate(() => (globalThis as { __shownNotifications?: string[] }).__shownNotifications ?? []))
        .toEqual(['Lembrete de teste do ReaDo | Se você está vendo isto, os lembretes vão aparecer aqui.'])
    } finally {
      await closeApp(handle)
    }
  })

  test('quick add do original: %etiqueta e lembrete !30ma; sem hora, a prévia avisa (E20)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const input = quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' })

      // Without a time, "!30ma" is refused and the preview says why.
      await input.fill('Sem hora E2E amanhã !30ma')
      await expect(quickAdd.getByText('lembrete antes só com hora')).toBeVisible()

      await input.fill('Reunião E2E amanhã às 15h %etiqueta-e2e !30ma')
      await expect(quickAdd.getByText('30 min antes', { exact: true })).toBeVisible()
      await quickAdd.getByRole('button', { name: 'Adicionar tarefa' }).click()
      await expect(quickAdd).toBeHidden()

      const panel = await openPanel(page, 'Reunião E2E')
      await expect(panel.locator('span[title]', { hasText: '30 min antes' })).toBeVisible()
      await expect(panel.getByText('etiqueta-e2e')).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('quick add: seta para baixo abre a descrição; clicar na data a mantém no título (E20b, E20h)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.keyboard.press('q')
      let quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const title = quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' })
      await title.fill('Com descrição E2E')
      await title.press('ArrowDown')
      const description = quickAdd.getByRole('textbox', { name: 'Descrição' })
      await expect(description).toBeFocused()
      await description.fill('Detalhes da tarefa E2E')
      await description.press('Enter')
      await expect(quickAdd).toBeHidden()
      const panel = await openPanel(page, 'Com descrição E2E')
      await expect(panel.getByText('Detalhes da tarefa E2E')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()

      await page.keyboard.press('q')
      quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Reunião de sexta E2E')
      await quickAdd.getByRole('button', { name: /^Manter .* no título$/ }).click()
      await expect(quickAdd.getByRole('button', { name: /^Manter .* no título$/ })).toHaveCount(0)
      await quickAdd.getByRole('button', { name: 'Adicionar tarefa' }).click()
      await expect(quickAdd).toBeHidden()
      // The whole text is the title, and the task has no date (it stays in the Inbox list without a date chip).
      await expect(page.getByText('Reunião de sexta E2E', { exact: true })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('quick add: seletor de #projeto e /seção com "Criar"; Esc fecha só a lista (E20a)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Trabalho E2E')
      await page
        .getByRole('navigation', { name: 'Navegação principal' })
        .getByRole('button', { name: /^Entrada/ })
        .click()

      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const title = quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' })
      const list = quickAdd.getByRole('listbox', { name: 'Sugestões' })

      // Esc closes the list, not the dialog.
      await title.pressSequentially('Pauta E2E @ur')
      await expect(list.getByRole('option', { name: 'Criar “ur”' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(list).toBeHidden()
      await expect(quickAdd).toBeVisible()

      await title.fill('')
      await title.pressSequentially('Pauta E2E #Tra')
      await expect(list.getByRole('option', { name: 'Trabalho E2E' })).toHaveAttribute('aria-selected', 'true')
      await title.press('Enter')
      await expect(title).toHaveJSProperty('textContent', 'Pauta E2E #"Trabalho E2E" ')
      await title.pressSequentially('/Reuniões')
      await expect(list.getByRole('option', { name: 'Criar “Reuniões”' })).toBeVisible()
      await title.press('Tab')
      await expect(title).toHaveJSProperty('textContent', 'Pauta E2E #"Trabalho E2E" /Reuniões ')
      await expect(quickAdd.getByText('/Reuniões (nova)')).toBeVisible()
      await quickAdd.getByRole('button', { name: 'Adicionar tarefa' }).click()
      await expect(quickAdd).toBeHidden()

      await page.getByRole('complementary').getByRole('button', { name: /^Trabalho E2E/ }).first().click()
      await expect(page.getByRole('button', { name: /^Reuniões/ }).first()).toBeVisible()
      await expect(page.getByText('Pauta E2E', { exact: true })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('ações do original: adiar atrasada, tarefa não concluível e concluir para sempre (E40)', async () => {
    const profile = createProfile()
    const today = todayInAppZone()
    const backup = new BackupBuilder()
      .task('e40-late', 'Atrasada E2E', { due_date: dayInAppZone(-1) })
      .task('e40-idea', '* Ideias E2E')
      .task('e40-rec', 'Recorrente E2E', { due_date: today, is_recurring: 1, recurrence: 'FREQ=DAILY' })
    const backupPath = path.join(profile, 'e40-backup.json')
    writeFileSync(backupPath, backup.toJSON(), 'utf8')
    runBackupImport(profile, backupPath)

    const handle = await launchApp(profile)
    try {
      const { page } = handle
      await showExtraControls(page)
      // Uncompletable: no checkbox, shown without "* ".
      const idea = page.locator('[data-task-id="e40-idea"]')
      await expect(idea.getByText('Ideias E2E', { exact: true })).toBeVisible()
      await expect(idea.getByRole('button', { name: 'Concluir tarefa' })).toHaveCount(0)

      // Complete forever: the recurring task leaves the list instead of advancing.
      await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Hoje/ }).click()
      const menu = await openTaskMenu(page, 'Recorrente E2E')
      await menu.getByRole('menuitem', { name: 'Concluir tarefa recorrente' }).click()
      const recurring = page.getByText('Recorrente E2E', { exact: true })
      await expect(recurring).toBeHidden()
      await page.keyboard.press('Control+z')
      await expectToast(page, 'Desfeito: Concluir tarefa recorrente')
      await expect(recurring).toBeVisible()
      const again = await openTaskMenu(page, 'Recorrente E2E')
      await again.getByRole('menuitem', { name: 'Concluir tarefa recorrente' }).click()
      await expect(recurring).toBeHidden()

      // Postpone the overdue block: the task goes to tomorrow.
      await expect(page.getByText('Atrasada E2E', { exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Adiar', exact: true }).click()
      await expectToast(page, '1 tarefa adiada')
      await expect(page.getByText('Atrasada E2E', { exact: true })).toBeHidden()
    } finally {
      await closeApp(handle)
    }
  })

  test('colar várias linhas cria uma tarefa por linha num passo; copiar como texto e Shift+Ctrl+C (E40e, E40f)', async () => {
    const profile = createProfile()
    const backup = new BackupBuilder().task('e40-text', 'Pagar conta E2E', { description: 'Boleto no e-mail' })
    const backupPath = path.join(profile, 'e40f-backup.json')
    writeFileSync(backupPath, backup.toJSON(), 'utf8')
    runBackupImport(profile, backupPath)

    const handle = await launchApp(profile)
    try {
      const { page, app } = handle
      const clipboard = (): Promise<string> => app.evaluate(({ clipboard }) => clipboard.readText())

      // Copy as text: title and description.
      const menu = await openTaskMenu(page, 'Pagar conta E2E')
      // E64: the link and the text are under "Conteúdo", as the original.
      await menu.getByRole('menuitem', { name: 'Conteúdo' }).click()
      await page.getByRole('menu', { name: 'Conteúdo' }).getByRole('menuitem', { name: 'Copiar como texto' }).click()
      await expect.poll(clipboard).toBe('Pagar conta E2E\n\nBoleto no e-mail')

      // Shift+Ctrl+C on the focused row copies its link.
      await page.locator('[data-task-id="e40-text"] [data-row-focus]').focus()
      await page.keyboard.press('Control+Shift+C')
      await expect.poll(clipboard).toBe('reado://task/e40-text')

      // Paste three lines: one task per line, with the label already typed, in one undo step.
      await app.evaluate(({ clipboard }) => clipboard.writeText('Pão E2E\nLeite E2E\n- Café E2E'))
      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const title = quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' })
      await title.fill('@mercado-e2e ')
      await title.press('Control+V')
      const confirm = page.getByRole('alertdialog', { name: 'Adicionar 3 tarefas?' })
      await confirm.getByRole('button', { name: 'Uma por linha' }).click()
      await expect(quickAdd).toBeHidden()
      for (const name of ['Pão E2E', 'Leite E2E', 'Café E2E']) {
        await expect(page.getByText(name, { exact: true })).toBeVisible()
      }
      await expectToast(page, '3 tarefas criadas')
      await page.keyboard.press('Control+z')
      for (const name of ['Pão E2E', 'Leite E2E', 'Café E2E']) {
        await expect(page.getByText(name, { exact: true })).toBeHidden()
      }
    } finally {
      await closeApp(handle)
    }
  })

  test('Em breve: Atrasada e Hoje no topo, títulos "dez 5 · Amanhã · Sábado" (E23f, E23g)', async () => {
    const profile = createProfile()
    const today = todayInAppZone()
    const backup = new BackupBuilder()
      .task('e23-late', 'Atrasada no Em breve E2E', { due_date: dayInAppZone(-1) })
      .task('e23-today', 'Hoje no Em breve E2E', { due_date: today })
    const backupPath = path.join(profile, 'e23-backup.json')
    writeFileSync(backupPath, backup.toJSON(), 'utf8')
    runBackupImport(profile, backupPath)

    const handle = await launchApp(profile)
    try {
      const { page } = handle
      await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Em breve/ }).click()
      const overdue = page.getByRole('button', { name: /^Atrasada/, expanded: true })
      const todayHeader = page.getByRole('button', { name: /^[a-zç]{3} \d{1,2} · Hoje · /, expanded: true })
      const tomorrow = page.getByRole('button', { name: /^[a-zç]{3} \d{1,2}(?: \d{4})? · Amanhã · /, expanded: true })
      await expect(overdue).toBeVisible()
      await expect(todayHeader).toBeVisible()
      await expect(tomorrow).toBeVisible()
      expect(await y(overdue)).toBeLessThan(await y(page.getByText('Atrasada no Em breve E2E', { exact: true })))
      expect(await y(page.getByText('Atrasada no Em breve E2E', { exact: true }))).toBeLessThan(await y(todayHeader))
      expect(await y(todayHeader)).toBeLessThan(await y(page.getByText('Hoje no Em breve E2E', { exact: true })))
      expect(await y(page.getByText('Hoje no Em breve E2E', { exact: true }))).toBeLessThan(await y(tomorrow))
    } finally {
      await closeApp(handle)
    }
  })

  test('calendário: semana que fica salva, Shift+→, "+N mais" e "+" num dia (E23a, E23c, E23e)', async () => {
    const profile = createProfile()
    const today = todayInAppZone()
    const backup = new BackupBuilder()
    for (let index = 1; index <= 5; index += 1) backup.task(`e23-cal-${index}`, `Calendário ${index} E2E`, { due_date: today })
    const backupPath = path.join(profile, 'e23-cal-backup.json')
    writeFileSync(backupPath, backup.toJSON(), 'utf8')
    runBackupImport(profile, backupPath)

    let handle = await launchApp(profile)
    try {
      const { page } = handle
      const nav = page.getByRole('navigation', { name: 'Navegação principal' })
      await nav.getByRole('button', { name: /^Em breve/ }).click()
      await setLayout(page, 'Calendário')
      // The week is the default since E99: this part is about the month.
      await page.getByRole('button', { name: 'Mês', exact: true }).click()
      const cell = page.locator(`[data-day="${today}"]`)

      // Month: 3 tasks and "+2 mais", which opens the whole day.
      await expect(cell.getByRole('button', { name: /^Calendário \d E2E$/ })).toHaveCount(3)
      await cell.getByRole('button', { name: '+2 mais' }).click()
      await expect(cell.getByRole('button', { name: /^Calendário \d E2E$/ })).toHaveCount(5)

      // "+" on the day opens "Adicionar tarefa" with that date.
      await cell.hover()
      await cell.getByRole('button', { name: /^Adicionar tarefa em / }).click()
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Novo no dia E2E')
      await quickAdd.getByRole('button', { name: 'Adicionar tarefa' }).click()
      await expect(cell.getByText('Novo no dia E2E')).toBeVisible()

      // Week: all of the day, and Shift+→ goes to the next week.
      await setLayout(page, 'Semana')
      await expect(cell.getByRole('button', { name: /E2E$/ })).toHaveCount(6)
      // Shift+→ goes to the next week: today's cell leaves the grid (the title is the month, E99).
      await cell.getByRole('button', { name: 'Calendário 1 E2E' }).focus()
      await page.keyboard.press('Shift+ArrowRight')
      await expect(cell).toHaveCount(0)
    } finally {
      await closeApp(handle, true)
    }

    // The week mode is kept.
    handle = await launchApp(profile)
    try {
      const { page } = handle
      await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Em breve/ }).click()
      await setLayout(page, 'Calendário')
      await expect(page.getByRole('button', { name: 'Semana', exact: true })).toHaveAttribute('aria-pressed', 'true')
    } finally {
      await closeApp(handle)
    }
  })

  test('calendário acessível: grade com setas e Enter, barra "Sem data" e ocorrências futuras (E23d, E23a, E23h)', async () => {
    const profile = createProfile()
    const today = todayInAppZone()
    const backup = new BackupBuilder()
      .task('e23-dated', 'Com data E2E', { due_date: today })
      .task('e23-undated', 'Sem data E2E')
      .task('e23-daily', 'Diária E2E', { due_date: today, is_recurring: 1, recurrence: 'FREQ=DAILY' })
    const backupPath = path.join(profile, 'e23d-backup.json')
    writeFileSync(backupPath, backup.toJSON(), 'utf8')
    runBackupImport(profile, backupPath)

    const handle = await launchApp(profile)
    try {
      const { page } = handle
      await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Em breve/ }).click()
      await setLayout(page, 'Calendário')
      // The week is the default since E99: tomorrow or the day after can fall outside it.
      await page.getByRole('button', { name: 'Mês', exact: true }).click()
      const grid = page.getByRole('grid')
      await expect(grid).toBeVisible()

      // Grid: today is the cell in the Tab order; ArrowRight moves to tomorrow; Enter adds on that day.
      const todayCell = grid.locator(`[data-day="${today}"]`)
      await expect(todayCell).toHaveAttribute('aria-current', 'date')
      await expect(todayCell).toHaveAttribute('tabindex', '0')
      await todayCell.focus()
      await page.keyboard.press('ArrowRight')
      await expect(grid.locator(`[data-day="${dayInAppZone(1)}"]`)).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('dialog', { name: 'Adicionar tarefa' })).toBeVisible()
      await page.keyboard.press('Escape')

      // "Sem data": lists the undated task; dropping a dated one removes its date.
      await page.getByRole('button', { name: 'Sem data', exact: true }).click()
      const noDate = page.getByRole('region', { name: 'Sem data' })
      await expect(noDate.getByRole('button', { name: 'Sem data E2E' })).toBeVisible()
      await dragTo(page, todayCell.getByRole('button', { name: 'Com data E2E' }), noDate)
      await expectToast(page, '“Com data E2E” ficou sem data')
      await expect(noDate.getByRole('button', { name: 'Com data E2E' })).toBeVisible()

      // Future occurrences of the daily task, without actions.
      const future = page.getByTitle('Próxima ocorrência de “Diária E2E”')
      await expect(future).toHaveCount(0)
      await page.getByRole('button', { name: /^Mostrar(: \d+)?$/ }).click()
      await page.getByRole('switch', { name: 'Ocorrências futuras' }).check()
      await page.keyboard.press('Escape')
      await expect(future.first()).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('comentários: editar com Ctrl+Enter, Esc descarta, excluir e desfazer pelo toast (E19a, E19f)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await addTask(page, 'Tarefa com comentário E2E')
      const panel = await openPanel(page, 'Tarefa com comentário E2E')
      // E63: the comment field opens from its "Comentar" pill, as the original.
      await panel.getByRole('button', { name: 'Comentar', exact: true }).click()
      const composer = panel.getByRole('textbox', { name: 'Adicionar comentário' })
      await composer.fill('Primeira versão E2E')
      await composer.press('Enter')
      await expect(panel.getByText('Primeira versão E2E')).toBeVisible()

      // E63, as the original: "···" → Editar opens a box with "Cancelar" and
      // "Atualizar"; "Atualizar" saves and marks it edited.
      const openCommentMenu = async (): Promise<void> => {
        await panel.locator('article').first().hover()
        await panel.getByRole('button', { name: 'Mais ações do comentário' }).click()
      }
      await openCommentMenu()
      await page.getByRole('menuitem', { name: 'Editar comentário' }).click()
      const editor = panel.getByRole('textbox', { name: 'Texto do comentário' })
      await editor.fill('Segunda versão E2E')
      await panel.getByRole('button', { name: 'Atualizar' }).click()
      await expect(panel.getByText('Segunda versão E2E')).toBeVisible()
      await expect(panel.getByText('(editado)')).toBeVisible()

      // Ctrl+Enter also saves.
      await openCommentMenu()
      await page.getByRole('menuitem', { name: 'Editar comentário' }).click()
      await editor.fill('Terceira versão E2E')
      await editor.press('Control+Enter')
      await expect(panel.getByText('Terceira versão E2E')).toBeVisible()

      // "Cancelar" and Esc give up the edit; the panel stays open.
      await openCommentMenu()
      await page.getByRole('menuitem', { name: 'Editar comentário' }).click()
      await editor.fill('Descartada E2E')
      await panel.locator('article').first().getByRole('button', { name: 'Cancelar', exact: true }).click()
      await expect(panel.getByText('Descartada E2E')).toHaveCount(0)
      await openCommentMenu()
      await page.getByRole('menuitem', { name: 'Editar comentário' }).click()
      await editor.fill('Descartada E2E')
      await page.keyboard.press('Escape')
      await expect(panel).toBeVisible()
      await expect(panel.getByText('Terceira versão E2E')).toBeVisible()
      await expect(panel.getByText('Descartada E2E')).toHaveCount(0)

      // Delete from "···" (no attachment: no confirmation) and undo from the toast.
      await openCommentMenu()
      await page.getByRole('menuitem', { name: 'Excluir comentário' }).click()
      await expect(panel.getByText('Terceira versão E2E')).toBeHidden()
      await page.getByRole('button', { name: 'Desfazer: Comentário excluído' }).click()
      await expect(panel.getByText('Terceira versão E2E')).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('busca global acha a tarefa pelo texto de um comentário, com o trecho (E19c)', async () => {
    const profile = createProfile()
    const backup = new BackupBuilder()
      .task('e19-task', 'Reunião de equipe E2E')
      .comment('e19-comment', 'e19-task', 'Lembrar de combinar o cardápio do almoço')
    const backupPath = path.join(profile, 'e19c-backup.json')
    writeFileSync(backupPath, backup.toJSON(), 'utf8')
    // An older backup (schema 13): the import fills the search text (v14 backfill).
    const old = JSON.parse(backup.toJSON()) as { schemaVersion: number; tables: { comments: Array<Record<string, unknown>> } }
    old.schemaVersion = 13
    for (const row of old.tables.comments) delete row.search_text
    writeFileSync(backupPath, JSON.stringify(old), 'utf8')
    runBackupImport(profile, backupPath)

    const handle = await launchApp(profile)
    try {
      const { page } = handle
      await page.keyboard.press('Control+k')
      const search = page.getByRole('dialog', { name: 'Buscar' })
      await search.getByRole('combobox', { name: 'Buscar tarefas, projetos e etiquetas' }).fill('cardapio')
      await expect(search.getByText('Reunião de equipe E2E')).toBeVisible()
      await expect(search.getByText(/combinar o cardápio/)).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('Markdown: título com negrito, comentário com link e lista, descrição renderizada (E19d)', async () => {
    const profile = createProfile()
    const backup = new BackupBuilder()
      .task('e19d', 'Revisar **contrato** E2E', { description: '# Passos\n- ler\n- assinar' })
      .comment('e19d-c', 'e19d', 'Veja [o modelo](https://exemplo.com/modelo) e `<b>código</b>`')
    const backupPath = path.join(profile, 'e19d-backup.json')
    writeFileSync(backupPath, backup.toJSON(), 'utf8')
    runBackupImport(profile, backupPath)

    const handle = await launchApp(profile)
    try {
      const { page } = handle
      const row = page.locator('[data-task-id="e19d"]')
      await expect(row.locator('strong', { hasText: 'contrato' })).toBeVisible()
      // The row is a button: no <a> inside it.
      await expect(row.locator('a')).toHaveCount(0)

      const panel = await openPanel(page, 'Revisar contrato E2E')
      await expect(panel.getByRole('heading', { name: 'Passos' })).toBeVisible()
      await expect(panel.getByRole('listitem').filter({ hasText: 'assinar' })).toBeVisible()
      const link = panel.getByRole('link', { name: 'o modelo' })
      await expect(link).toHaveAttribute('href', 'https://exemplo.com/modelo')
      // Code stays text: no <b> element is created from a comment.
      await expect(panel.locator('code', { hasText: '<b>código</b>' })).toBeVisible()
      await expect(panel.locator('b')).toHaveCount(0)

      // A click on the description (not on a link) edits it.
      await panel.getByRole('button', { name: 'Editar descrição' }).click()
      await expect(panel.getByRole('textbox', { name: 'Descrição da tarefa' })).toBeFocused()
    } finally {
      await closeApp(handle)
    }
  })

  test('colar imagem: no comentário vira anexo; na lista vira tarefa com o anexo (E19b)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      // A real image in the system clipboard (1×1 PNG). Electron 45's clipboard
      // is async and takes ClipboardItem entries (writeImage is gone).
      const putImage = (): Promise<void> =>
        app.evaluate(async ({ clipboard, ClipboardItem }) => {
          const png = Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
            'base64'
          )
          await clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })])
        })

      // In a comment.
      await addTask(page, 'Com imagem E2E')
      const panel = await openPanel(page, 'Com imagem E2E')
      await putImage()
      // E63: the comment field opens from its "Comentar" pill, as the original.
      await panel.getByRole('button', { name: 'Comentar', exact: true }).click()
      const composer = panel.getByRole('textbox', { name: 'Adicionar comentário' })
      await composer.focus()
      await page.keyboard.press('Control+V')
      await expect(panel.getByText(/^imagem-colada-.*\.png$/)).toBeVisible()
      await panel.getByRole('button', { name: 'Comentar', exact: true }).click()
      await expect(panel.getByRole('button', { name: /imagem-colada-.*\.png/ })).toBeVisible()
      await expect(panel.getByRole('textbox', { name: 'Adicionar comentário' })).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(panel.getByRole('button', { name: 'Comentar', exact: true })).toBeFocused({ timeout: 1400 })
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()

      // On the Inbox list (focus on a row, not in a field): a new task with the file.
      await putImage()
      await page.locator('[data-task-id] [data-row-focus]').first().focus()
      await page.keyboard.press('Control+V')
      await expectToast(page, '1 tarefa criada')
      const pasted = page.locator('[data-task-id]').filter({ hasText: /imagem-colada-.*\.png/ })
      await expect(pasted).toHaveCount(1)
    } finally {
      await closeApp(handle)
    }
  })

  test('arquivo aberto com o ReaDo abre o quick add com o anexo (E19b)', async () => {
    const profile = createProfile()
    const file = path.join(profile, 'proposta-e2e.txt')
    writeFileSync(file, 'conteúdo', 'utf8')
    // The quick add opens over the start page (Today, E50c): stay there.
    const handle = await launchApp(profile, { extraArgs: [file], keepStartPage: true })
    try {
      const { page } = handle
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      await expect(dialog.getByRole('list', { name: 'Anexos da nova tarefa' })).toContainText('proposta-e2e.txt')
      await dialog.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Ler proposta E2E')
      await page.keyboard.press('Enter')
      await expect(dialog).toBeHidden()

      // The task went to the Inbox (no date): open it there.
      await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Entrada/ }).click()
      const panel = await openPanel(page, 'Ler proposta E2E')
      await expect(panel.getByRole('button', { name: /proposta-e2e\.txt/ })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('teclas do original: e conclui, z desfaz, g u, m, y, Shift+G e a ajuda (E41)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Projeto Teclas E2E')
      await page.getByRole('button', { name: /Projeto Teclas E2E/ }).first().click()
      await addTask(page, 'Tecla E E2E')
      const row = page.locator('[data-task-id]').filter({ hasText: 'Tecla E E2E' })
      const focusRow = () => row.locator('[data-row-focus]').focus()

      // y: only the priorities, under the task.
      await focusRow()
      await page.keyboard.press('y')
      const priorities = page.getByRole('menu', { name: 'Prioridade' })
      await priorities.getByRole('menuitem', { name: /Prioridade 2/ }).click()
      await expect(row.getByRole('img', { name: 'Prioridade 2' })).toBeVisible()

      // e completes, z undoes.
      await focusRow()
      await page.keyboard.press('e')
      await expect(row).toBeHidden()
      await page.locator('body').focus()
      await page.keyboard.press('z')
      await expect(row).toBeVisible()

      // g u opens Upcoming; a lone u does not navigate any more.
      await page.keyboard.press('u')
      await expect(page.getByRole('heading', { level: 1, name: 'Projeto Teclas E2E' })).toBeVisible()
      await page.keyboard.press('g')
      await page.keyboard.press('u')
      await expect(page.getByRole('heading', { level: 1, name: 'Em breve' })).toBeVisible()

      // g p: the project picker.
      await page.keyboard.press('g')
      await page.keyboard.press('p')
      const picker = page.getByRole('dialog', { name: 'Abrir um projeto…' })
      await picker.getByRole('textbox').fill('teclas')
      await page.keyboard.press('Enter')
      await expect(page.getByRole('heading', { level: 1, name: 'Projeto Teclas E2E' })).toBeVisible()

      // Shift+G: from Today, the task opens in its project, focused.
      await focusRow()
      await page.keyboard.press('t')
      await page.getByRole('dialog', { name: 'Escolher data' }).getByRole('button', { name: /^Hoje/ }).click()
      await page.keyboard.press('g')
      await page.keyboard.press('t')
      await expect(page.getByRole('heading', { level: 1, name: 'Hoje' })).toBeVisible()
      await focusRow()
      await page.keyboard.press('Shift+G')
      await expect(page.getByRole('heading', { level: 1, name: 'Projeto Teclas E2E' })).toBeVisible()
      await expect(row.locator('[data-row-focus]')).toBeFocused()

      // Shift+T removes the date.
      await page.keyboard.press('Shift+T')
      await page.keyboard.press('g')
      await page.keyboard.press('t')
      await expect(page.getByRole('heading', { level: 1, name: 'Hoje' })).toBeVisible()
      await expect(row).toBeHidden()

      // m hides and shows the sidebar.
      const nav = page.getByRole('navigation', { name: 'Navegação principal' })
      await page.keyboard.press('m')
      await expect(nav).toBeHidden()
      await page.keyboard.press('m')
      await expect(nav).toBeVisible()

      // The help lists the original's groups, with "then" in sequences.
      await page.keyboard.press('?')
      const help = page.getByRole('dialog', { name: 'Atalhos de teclado' })
      await expect(help.getByRole('heading', { name: 'Navegar' })).toBeVisible()
      await expect(help.getByText('Ir para Em breve').locator('..')).toContainText('Gdepois')
      await page.keyboard.press('Escape')
      await expect(help).toBeHidden()
    } finally {
      await closeApp(handle)
    }
  })

  test('a, Shift+A e as teclas do editor: Enter, Ctrl+Enter acima (E41d, E20i)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Projeto Editor E2E')
      await page.getByRole('button', { name: /Projeto Editor E2E/ }).first().click()
      await page.locator('body').focus()
      const composer = page.getByRole('textbox', { name: 'Nova tarefa' })

      // a: a new task at the end of the list.
      await page.keyboard.press('a')
      await expect(composer).toBeFocused()
      await composer.fill('Alfa E2E')
      await composer.press('Enter')
      await composer.fill('Beta E2E')
      // Ctrl+Enter: saved, and the next one goes above it.
      await composer.press('Control+Enter')
      await composer.fill('Gama E2E')
      await composer.press('Enter')
      await expect(page.locator('[data-task-id]')).toHaveCount(3)
      await composer.press('Escape')

      // Shift+A: a new task at the top.
      await page.locator('body').focus()
      await page.keyboard.press('Shift+A')
      await expect(composer).toBeFocused()
      await composer.fill('Topo E2E')
      await composer.press('Enter')
      await expect(page.locator('[data-task-id]')).toHaveText([/Topo E2E/, /Alfa E2E/, /Gama E2E/, /Beta E2E/])
    } finally {
      await closeApp(handle)
    }
  })

  test('seleção do original: x, Shift+↓, Ctrl+A, vírgula, Ctrl+clique e Shift+clique (E41b)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      for (const content of ['Sel A E2E', 'Sel B E2E', 'Sel C E2E', 'Sel D E2E']) await addTask(page, content)
      const button = (content: string) =>
        page.locator('[data-task-id]').filter({ hasText: content }).first().locator('[data-row-focus]')
      const bar = page.getByRole('toolbar', { name: 'Ações em lote' })

      await button('Sel A E2E').focus()
      await page.keyboard.press('x')
      await expect(bar).toContainText(/1 selecionada/)
      await page.keyboard.press('Shift+ArrowDown')
      await expect(bar).toContainText(/2 selecionada/)
      await expect(button('Sel B E2E')).toBeFocused()
      await page.keyboard.press(',')
      await expect(bar.getByRole('button', { name: 'Data', exact: true })).toBeFocused()

      await button('Sel B E2E').focus()
      await page.keyboard.press('Control+a')
      await expect(bar).toContainText(/4 selecionada/)
      await page.getByRole('button', { name: 'Sair da seleção' }).click()

      // Ctrl+click toggles; Shift+click selects the range from there.
      await button('Sel A E2E').click({ modifiers: ['Control'] })
      await expect(bar).toContainText(/1 selecionada/)
      await button('Sel C E2E').click({ modifiers: ['Shift'] })
      await expect(bar).toContainText(/3 selecionada/)
    } finally {
      await closeApp(handle)
    }
  })

  test('teclas de projeto e do calendário sem tarefa em foco: p, s, w, Shift+V, t, Shift+→ (E41e)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Projeto Visão E2E')
      await page.getByRole('button', { name: /Projeto Visão E2E/ }).first().click()
      await addTask(page, 'Baixa E2E')
      await addTask(page, 'Alta E2E')
      const rows = page.locator('[data-task-id]')
      // No task focused: the view's keys work (as in the original).
      const blur = () => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
      await rows.filter({ hasText: 'Alta E2E' }).locator('[data-row-focus]').focus()
      await page.keyboard.press('1')
      await expect(rows).toHaveText([/Baixa E2E/, /Alta E2E/])

      // p: sort by priority (with no task focused).
      await blur()
      await page.keyboard.press('p')
      await expect(rows).toHaveText([/Alta E2E/, /Baixa E2E/])

      // s: add a section; w: the project actions.
      await page.keyboard.press('s')
      const sectionDialog = page.getByRole('dialog', { name: 'Adicionar seção' })
      await expect(sectionDialog).toBeVisible()
      await page.keyboard.press('Escape')
      // A layer still open takes the next key: wait for it to close.
      await expect(sectionDialog).toBeHidden()
      await blur()
      await page.keyboard.press('w')
      const projectMenu = page.getByRole('menu', { name: 'Ações do projeto' })
      await expect(projectMenu).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(projectMenu).toBeHidden()

      // Shift+V: board, and back.
      await blur()
      // Shift+V opens "Mostrar" on the layouts, as the original (plan E45d).
      await page.keyboard.press('Shift+V')
      const display = page.getByRole('dialog', { name: 'Opções de visão' })
      await display.getByRole('radio', { name: 'Painel', exact: true }).click()
      await expect(display.getByRole('radio', { name: 'Painel', exact: true })).toBeChecked()
      await expect(page.locator('[data-board]')).toBeVisible()
      await display.getByRole('radio', { name: 'Lista', exact: true }).click()
      await page.keyboard.press('Escape')
      await expect(page.locator('[data-board]')).toHaveCount(0)

      // Upcoming: Shift+V shows the calendar; Shift+→ moves on, t comes back.
      await page.keyboard.press('g')
      await page.keyboard.press('u')
      await blur()
      await page.keyboard.press('Shift+V')
      await page.getByRole('dialog', { name: 'Opções de visão' }).getByRole('radio', { name: 'Calendário', exact: true }).click()
      await page.keyboard.press('Escape')
      const title = page.locator('[aria-live="polite"]').first()
      await expect(page.getByRole('button', { name: 'Semana', exact: true })).toBeVisible()
      // The week is the default since E99; the month title changes with each Shift+→.
      await page.getByRole('button', { name: 'Mês', exact: true }).click()
      await blur()
      const before = await title.textContent()
      await blur()
      await page.keyboard.press('Shift+ArrowRight')
      await expect(title).not.toHaveText(before ?? '')
      await blur()
      await page.keyboard.press('t')
      await expect(title).toHaveText(before ?? '')
    } finally {
      await closeApp(handle)
    }
  })

  test('arrasto pelo teclado: Shift+Espaço pega, setas movem, Espaço solta, Esc devolve (E41f)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Projeto Arrasto E2E')
      await page.getByRole('button', { name: /Projeto Arrasto E2E/ }).first().click()
      for (const content of ['Arr A E2E', 'Arr B E2E', 'Arr C E2E']) await addTask(page, content)
      const rows = page.locator('[data-task-id]')
      const focusRow = (content: string) => rows.filter({ hasText: content }).locator('[data-row-focus]').focus()

      // The announcements say where the task is; each key waits for the last one.
      const live = page.locator('[aria-live]').filter({ hasText: /E2E/ })
      await focusRow('Arr A E2E')
      await page.keyboard.press('Shift+Space')
      await expect(live).toContainText('Arr A E2E está sobre Arr A E2E')
      // dnd-kit binds the arrow keys a moment after the pick-up, with nothing
      // to wait on: a key lost before that moves nothing, so press until it moves.
      await expect(async () => {
        await page.keyboard.press('ArrowDown')
        await expect(live).toContainText('está sobre Arr B E2E', { timeout: 150 })
      }).toPass()
      await page.keyboard.press('Space')
      await expect(rows).toHaveText([/Arr B E2E/, /Arr A E2E/, /Arr C E2E/])

      // Esc puts it back where it was.
      await focusRow('Arr C E2E')
      await page.keyboard.press('Shift+Space')
      await expect(live).toContainText('Arr C E2E está sobre Arr C E2E')
      await expect(async () => {
        await page.keyboard.press('ArrowUp')
        await expect(live).toContainText('Arr C E2E está sobre Arr A E2E', { timeout: 150 })
      }).toPass()
      await page.keyboard.press('Escape')
      await expect(rows).toHaveText([/Arr B E2E/, /Arr A E2E/, /Arr C E2E/])
    } finally {
      await closeApp(handle)
    }
  })

  test('soltar tarefa na barra lateral: F6 no arrasto pelo teclado e o mouse em Hoje (E41f)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Destino E2E')
      await createProject(page, 'Origem E2E')
      await page.getByRole('button', { name: /Origem E2E/ }).first().click()
      await addTask(page, 'Viajante E2E')
      await addTask(page, 'Lápis E2E')
      const rows = page.locator('[data-task-id]')
      const sidebarLive = page.locator('[data-sidebar-drop-live]')

      // Keyboard: pick up, F6 to the sidebar, arrows to the project, Space.
      await rows.filter({ hasText: 'Viajante E2E' }).locator('[data-row-focus]').focus()
      await page.keyboard.press('Shift+Space')
      await expect(page.locator('[aria-live]').filter({ hasText: /está sobre/ })).toBeVisible()
      await page.keyboard.press('F6')
      await expect(sidebarLive).toContainText('Na barra lateral:')
      for (let step = 0; step < 10; step += 1) {
        if ((await sidebarLive.textContent())?.includes('Destino E2E')) break
        await page.keyboard.press('ArrowDown')
      }
      await expect(sidebarLive).toContainText('Na barra lateral: Destino E2E')
      await page.keyboard.press('Space')
      // The keyboard drag must be over (dnd-kit took the synthetic Escape):
      // a drag left open would stop the mouse drag below (see PLANO, E35b).
      await expect(page.locator('[class*="dragPreview"]'), 'o arrasto pelo teclado terminou').toHaveCount(0)
      await expect(rows.filter({ hasText: 'Viajante E2E' })).toHaveCount(0)
      await page.getByRole('button', { name: /Destino E2E/ }).first().click()
      await expect(rows.filter({ hasText: 'Viajante E2E' })).toHaveCount(1)

      // Mouse: dragging onto Today gives today's date.
      await page.getByRole('button', { name: /Origem E2E/ }).first().click()
      const grip = rows.filter({ hasText: 'Lápis E2E' }).getByRole('button', { name: 'Mover tarefa' })
      const today = page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Hoje/ })
      // Step by step, so a failure says which phase failed (it failed twice
      // in ~20 full runs, never alone; see PLANO, E45).
      const from = await grip.boundingBox()
      const to = await today.boundingBox()
      if (!from || !to) throw new Error('Sem posição para arrastar')
      // hover() waits until the handle is stable and takes the pointer, so
      // the press does not land on a list still being drawn.
      await grip.hover()
      await page.mouse.down()
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2 + 30, { steps: 8 })
      // The drag preview exists only while dnd-kit drags.
      await expect(page.locator('[class*="dragPreview"]').filter({ hasText: 'Lápis E2E' }), 'o arrasto começou').toBeVisible()
      await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 25 })
      await expect(today, 'Hoje marcado como alvo').toHaveAttribute('data-drop-over', 'true')
      await page.mouse.up()
      await expect(sidebarLive, 'o soltar foi anunciado').toContainText('Hoje')
      await today.click()
      await expect(rows.filter({ hasText: 'Lápis E2E' })).toHaveCount(1)
    } finally {
      await closeApp(handle)
    }
  })

  test('prazo: d escolhe só o dia, o selo aparece, o painel mostra e Shift+D remove (E42)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await addTask(page, 'Entrega E2E')
      const row = page.locator('[data-task-id]').filter({ hasText: 'Entrega E2E' })
      await row.locator('[data-row-focus]').focus()

      // d: a date picker without time, "Amanhã" sets the deadline.
      await page.keyboard.press('d')
      const picker = page.getByRole('dialog', { name: 'Escolher o prazo' })
      await expect(picker).toBeVisible()
      await expect(picker.getByLabel('Hora')).toBeHidden()
      await picker.getByRole('button', { name: /^Amanhã/ }).click()
      await expect(row.getByLabel('Prazo: Amanhã')).toBeVisible()
      // The due date is untouched: the task is not in Upcoming's tomorrow by date.
      await expect(row.getByText('Amanhã', { exact: true })).toHaveCount(1)

      // The panel shows it and can remove it.
      await row.locator('[data-row-focus]').click()
      const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
      await expect(panel.getByRole('button', { name: 'Prazo: Amanhã' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()

      // Shift+D removes it; z brings it back.
      await row.locator('[data-row-focus]').focus()
      await page.keyboard.press('Shift+D')
      await expect(row.getByLabel(/^Prazo:/)).toHaveCount(0)
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
      await page.keyboard.press('z')
      await expect(row.getByLabel('Prazo: Amanhã')).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('prazo no quick add com {amanhã} e no filtro "prazo antes de" (E42c, E42d)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await showSidebarFiltersLabels(page)
      // Quick add: {amanhã} is the deadline, shown in the preview.
      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Contrato E2E {amanhã}')
      await expect(quickAdd.getByLabel('Prazo: Amanhã')).toBeVisible()
      await page.keyboard.press('Enter')
      await expect(quickAdd).toBeHidden()
      const row = page.locator('[data-task-id]').filter({ hasText: 'Contrato E2E' })
      await expect(row.getByLabel('Prazo: Amanhã')).toBeVisible()
      await addTask(page, 'Sem prazo E2E nenhum')

      // A filter on the deadline.
      const sidebar = page.getByRole('complementary')
      await sidebar.getByRole('button', { name: 'Adicionar filtro' }).click()
      const dialog = page.getByRole('dialog', { name: 'Novo filtro' })
      await dialog.getByLabel('Nome').fill('Prazos próximos')
      await dialog.getByLabel('Consulta').fill('prazo antes de: daqui a 3 dias')
      await dialog.getByRole('button', { name: 'Criar filtro' }).click()
      await expect(dialog).toBeHidden()
      await sidebar.getByRole('button', { name: /Prazos próximos/ }).click()
      await expect(page.locator('[data-task-id]')).toHaveText([/Contrato E2E/])
    } finally {
      await closeApp(handle)
    }
  })

  test('opções de visão: ordenar e agrupar por prazo (E42e)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      for (const text of ['Tarde E2E {em 30 dias}', 'Sem prazo E2E nenhum', 'Cedo E2E {amanhã}']) {
        await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill(text)
        await page.keyboard.press('Enter')
        await expect(quickAdd).toBeHidden()
        await page.keyboard.press('q')
      }
      await page.keyboard.press('Escape')
      const rows = page.locator('[data-task-id]')

      await page.getByRole('button', { name: /^Mostrar(: \d+)?$/ }).click()
      const box = page.getByRole('dialog', { name: 'Opções de visão' })
      await chooseDisplayOption(box, 'Classificar', 'Prazo')
      await expect(rows).toHaveText([/Cedo E2E/, /Tarde E2E/, /Sem prazo E2E/])
      await chooseDisplayOption(box, 'Agrupar', 'Prazo')
      await expect(page.locator(`[data-group="deadline:${dayInAppZone(1)}"]`)).toContainText('Cedo E2E')
      await expect(page.locator(`[data-group="deadline:${dayInAppZone(30)}"]`)).toContainText('Tarde E2E')
      await expect(page.locator('[data-group="deadline:none"]')).toContainText('Sem prazo E2E')
      await page.keyboard.press('Escape')
    } finally {
      await closeApp(handle)
    }
  })

  test('excluir seção leva as tarefas e Desfazer devolve tudo (E24a)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Projeto Seção E2E')
      await page.getByRole('complementary').getByRole('button', { name: /^Projeto Seção E2E/ }).click()
      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Adicionar seção' }).click()
      const sectionDialog = page.getByRole('dialog', { name: 'Adicionar seção' })
      await sectionDialog.getByLabel('Nome da seção').fill('Malas E2E')
      await sectionDialog.getByRole('button', { name: 'Adicionar seção' }).click()
      await expect(sectionDialog).toBeHidden()

      const group = page.locator('[data-group]').filter({ hasText: 'Malas E2E' })
      await group.getByRole('button', { name: 'Adicionar tarefa' }).click()
      await page.getByRole('textbox', { name: 'Nova tarefa' }).fill('Roupas E2E')
      await page.keyboard.press('Enter')
      await page.keyboard.press('Escape')
      await expect(group).toContainText('Roupas E2E')

      await group.getByRole('button', { name: 'Ações da seção' }).click()
      await page.getByRole('menuitem', { name: 'Excluir seção' }).click()
      const confirm = page.getByRole('alertdialog', { name: 'Excluir seção?' })
      await expect(confirm).toContainText('a 1 tarefa dela serão excluídas')
      await confirm.getByRole('button', { name: 'Excluir seção' }).click()
      await expect(page.getByText('Malas E2E')).toHaveCount(0)
      await expect(page.getByText('Roupas E2E')).toHaveCount(0)

      await expectToast(page, 'Seção excluída')
      await page.getByRole('status').getByRole('button', { name: 'Desfazer' }).click()
      await expect(page.locator('[data-group]').filter({ hasText: 'Malas E2E' })).toContainText('Roupas E2E')
    } finally {
      await closeApp(handle)
    }
  })

  test('excluir filtro e desfazer pelo toast (E24b)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await showSidebarFiltersLabels(page)
      const sidebar = page.getByRole('complementary')
      await sidebar.getByRole('button', { name: 'Adicionar filtro' }).click()
      const dialog = page.getByRole('dialog', { name: 'Novo filtro' })
      await dialog.getByLabel('Nome').fill('Filtro Volta E2E')
      await dialog.getByLabel('Consulta').fill('hoje')
      await dialog.getByRole('button', { name: 'Criar filtro' }).click()
      await expect(dialog).toBeHidden()
      await sidebar.getByRole('button', { name: /^Filtro Volta E2E/ }).click()

      await page.getByRole('button', { name: 'Ações do filtro' }).click()
      await page.getByRole('menuitem', { name: 'Excluir filtro' }).click()
      await page.getByRole('alertdialog', { name: 'Excluir filtro?' }).getByRole('button', { name: 'Excluir' }).click()
      await expect(sidebar.getByRole('button', { name: /^Filtro Volta E2E/ })).toHaveCount(0)

      await expectToast(page, 'Filtro excluído')
      await page.getByRole('status').getByRole('button', { name: 'Desfazer' }).click()
      await expect(sidebar.getByRole('button', { name: /^Filtro Volta E2E/ })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('Mostrar: filtrar por sem vencimento, tarefas concluídas e reabrir, redefinir com Desfazer (E44)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Projeto Mostrar E2E')
      await page.getByRole('complementary').getByRole('button', { name: /^Projeto Mostrar E2E/ }).click()
      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      for (const text of ['Com data E2E amanhã', 'Solta E2E', 'Feita E2E']) {
        await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill(text)
        await page.keyboard.press('Enter')
        await expect(quickAdd).toBeHidden()
        await page.keyboard.press('q')
      }
      await page.keyboard.press('Escape')
      const rows = page.locator('[data-task-id]')
      await rows.filter({ hasText: 'Feita E2E' }).getByRole('button', { name: 'Concluir tarefa' }).click()
      await expect(rows.filter({ hasText: 'Feita E2E' })).toHaveCount(0)

      const display = page.getByRole('button', { name: /^Mostrar(: \d+)?$/ })
      await display.click()
      const box = page.getByRole('dialog', { name: 'Opções de visão' })
      // Filter by "Sem vencimento".
      await chooseDisplayOption(box, 'Data', 'Sem vencimento')
      await expect(rows).toHaveText([/Solta E2E/])
      // Completed tasks shown in the list; reopening one brings it back.
      await box.getByRole('switch', { name: 'Tarefas concluídas' }).check()
      await expect(display).toHaveText('Mostrar: 2')
      const done = rows.filter({ hasText: 'Feita E2E' })
      await expect(done).toBeVisible()
      await page.keyboard.press('Escape')
      await done.getByRole('button', { name: /Reabrir tarefa|Concluir tarefa/ }).click()
      await expect(rows.filter({ hasText: 'Feita E2E' })).toHaveCount(1)

      // "Redefinir tudo", and the toast's Undo puts the options back.
      await display.click()
      await box.getByRole('button', { name: 'Redefinir tudo' }).click()
      await expect(display).toHaveText('Mostrar')
      await expect(rows).toHaveCount(3)
      await page.keyboard.press('Escape')
      await page.getByRole('status').filter({ hasText: 'Opções de visão redefinidas' }).getByRole('button', { name: 'Desfazer' }).click()
      await expect(display).toHaveText('Mostrar: 2')
    } finally {
      await closeApp(handle)
    }
  })

  test('g c abre as Concluídas por dia, com filtro por projeto, sem reabrir (E44f)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Projeto Feitas E2E')
      await addTask(page, 'Feita na entrada E2E')
      await page.getByRole('complementary').getByRole('button', { name: /^Projeto Feitas E2E/ }).click()
      await addTask(page, 'Feita no projeto E2E')
      await page.locator('[data-task-id]').filter({ hasText: 'Feita no projeto E2E' }).getByRole('button', { name: 'Concluir tarefa' }).click()
      await page.getByRole('complementary').getByRole('button', { name: /^Entrada/ }).click()
      await page.locator('[data-task-id]').filter({ hasText: 'Feita na entrada E2E' }).getByRole('button', { name: 'Concluir tarefa' }).click()

      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
      await page.keyboard.press('g')
      await page.keyboard.press('c')
      await expect(page.getByRole('heading', { level: 1, name: 'Concluídas' })).toBeVisible()
      const rows = page.getByRole('listitem').filter({ hasText: 'Você concluiu' })
      await expect(rows).toHaveCount(2)
      await expect(rows.first()).toContainText('Feita na entrada E2E')
      // Not reopened here: there is no checkbox.
      await expect(rows.first().getByRole('button')).toHaveCount(0)

      await page.getByRole('button', { name: 'Projeto: Todos os projetos' }).click()
      await page.getByRole('option', { name: 'Projeto Feitas E2E' }).click()
      await expect(rows).toHaveCount(1)
      await expect(rows.first()).toContainText('Feita no projeto E2E')
    } finally {
      await closeApp(handle)
    }
  })

  test('duração: escolhida no seletor de data, vira intervalo com hora e selo sem hora (E43)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Reunião E2E hoje às 15h')
      await page.keyboard.press('Enter')
      await expect(quickAdd).toBeHidden()
      const row = page.locator('[data-task-id]').filter({ hasText: 'Reunião E2E' })

      await openPanel(page, 'Reunião E2E')
      const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
      await panel.getByRole('button', { name: /^Vencimento:|^Data:/ }).first().click()
      const picker = page.getByRole('dialog', { name: 'Escolher data' })
      await picker.getByRole('button', { name: 'Hora', exact: true }).click()
      await picker.getByRole('combobox', { name: 'Duração', exact: true }).click()
      await picker.getByRole('option', { name: '1h30m', exact: true }).click()
      await picker.getByRole('button', { name: 'Salvar', exact: true }).click()
      await expect(picker).toBeHidden()
      await page.keyboard.press('Escape')
      await expect(row).toContainText('15:00–16:30')

      // Without a time, only the badge.
      await addTask(page, 'Ler E2E')
      await openPanel(page, 'Ler E2E')
      await panel.getByRole('button', { name: /^Vencimento:|^Data:/ }).first().click()
      await picker.getByRole('button', { name: 'Hora', exact: true }).click()
      await picker.getByRole('combobox', { name: 'Duração', exact: true }).click()
      await picker.getByRole('option', { name: '45m', exact: true }).click()
      await picker.getByRole('button', { name: 'Salvar', exact: true }).click()
      await expect(picker).toBeHidden()
      await page.keyboard.press('Escape')
      await expect(page.locator('[data-task-id]').filter({ hasText: 'Ler E2E' }).getByLabel('Duração: 45m')).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('duração no quick add (for 45min, 9:30-10:00) e o bloco na semana, que muda arrastando a borda (E43c, E43d)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Bloco E2E hoje às 14h for 45min')
      await expect(quickAdd.getByLabel('Duração: 45m')).toBeVisible()
      await page.keyboard.press('Enter')
      await expect(quickAdd).toBeHidden()
      await page.keyboard.press('q')
      await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Faixa E2E hoje 9:30-10:00')
      await page.keyboard.press('Enter')
      await expect(quickAdd).toBeHidden()
      await expect(page.locator('[data-task-id]').filter({ hasText: 'Faixa E2E' })).toContainText('09:30–10:00')

      // Upcoming, calendar, week: a block with its range.
      await page.keyboard.press('g')
      await page.keyboard.press('u')
      await setLayout(page, 'Calendário')
      await page.getByRole('button', { name: 'Semana', exact: true }).click()
      const block = page.getByRole('button', { name: /Bloco E2E/ })
      await expect(block).toContainText('14:00–14:45')

      // Dragging the bottom edge 15 px down: 1 h. The hours open near now (E99), so the block is brought into view.
      const edge = page.getByRole('separator', { name: 'Mudar a duração de Bloco E2E' })
      await block.scrollIntoViewIfNeeded()
      const box = await edge.boundingBox()
      if (!box) throw new Error('sem a borda do bloco')
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 15, { steps: 5 })
      await page.mouse.up()
      await expect(block).toContainText('14:00–15:00')
      await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 1500 })
    } finally {
      await closeApp(handle)
    }
  })

  test('Quick Find: comando pelo Ctrl+K, sintaxe de filtro e busca nas concluídas (E46)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'ObraQF')
      await page.getByRole('complementary').getByRole('button', { name: /^ObraQF/ }).click()
      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      for (const text of ['Urgente E2E p1', 'Calma E2E p4', 'Velha E2E']) {
        await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill(text)
        await page.keyboard.press('Enter')
        await expect(quickAdd).toBeHidden()
        await page.keyboard.press('q')
      }
      await page.keyboard.press('Escape')
      await page.locator('[data-task-id]').filter({ hasText: 'Velha E2E' }).getByRole('button', { name: 'Concluir tarefa' }).click()

      // A command from the same menu.
      await page.keyboard.press('Control+k')
      const find = page.getByRole('dialog', { name: 'Buscar' })
      const input = find.getByRole('combobox', { name: 'Buscar tarefas, projetos e etiquetas' })
      await input.fill('ir para em breve')
      await expect(find.getByText('Comandos')).toBeVisible()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('heading', { level: 1, name: 'Em breve' })).toBeVisible()

      // The filter syntax.
      await page.keyboard.press('Control+k')
      await input.fill('#ObraQF & p1')
      await expect(find.getByRole('option', { name: /Urgente E2E/ })).toBeVisible()
      await expect(find.getByRole('option', { name: /Calma E2E/ })).toHaveCount(0)
      await expect(find.getByRole('option', { name: 'Salvar como filtro' })).toBeVisible()

      // Completed tasks: only through "Buscar nas concluídas".
      await input.fill('velha')
      await expect(find.getByRole('option', { name: /Velha E2E/ })).toHaveCount(0)
      await find.getByRole('option', { name: 'Buscar nas concluídas' }).click()
      await expect(find.getByRole('option', { name: /Velha E2E/ })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('quadro pelo teclado: foco entre colunas, Shift+Espaço move o cartão, coluna recolhida persiste (E34b)', async () => {
    const profile = createProfile()
    let handle = await launchApp(profile)
    try {
      const { page } = handle
      await createProject(page, 'QuadroTec')
      await page.getByRole('complementary').getByRole('button', { name: /^QuadroTec/ }).click()
      for (const name of ['Fazer', 'Feito']) {
        await page.getByRole('button', { name: 'Ações do projeto' }).click()
        await page.getByRole('menuitem', { name: 'Adicionar seção' }).click()
        const dialog = page.getByRole('dialog', { name: 'Adicionar seção' })
        await dialog.getByLabel('Nome da seção').fill(name)
        await dialog.getByRole('button', { name: 'Adicionar seção' }).click()
        await expect(dialog).toBeHidden()
      }
      await setLayout(page, 'Painel')
      const column = (name: string) => page.getByRole('region', { name, exact: true })
      // "Sem seção" always first.
      await expect(page.locator('[data-board-column]').first()).toHaveAttribute('aria-label', '(Nenhuma seção)')
      for (const [name, content] of [['Fazer', 'Cartão A'], ['Feito', 'Cartão B']]) {
        await column(name).getByRole('button', { name: 'Adicionar tarefa', exact: true }).click()
        const input = column(name).getByRole('textbox').first()
        await input.fill(content)
        await input.press('Enter')
        await expect(column(name).getByRole('article', { name: content })).toBeVisible()
      }

      // → moves the focus to the neighbour column.
      await column('Fazer').getByRole('article', { name: 'Cartão A' }).focus()
      await page.keyboard.press('ArrowRight')
      await expect(column('Feito').getByRole('article', { name: 'Cartão B' })).toBeFocused()

      // Shift+Space, →, Space: the card moves to the next column.
      await page.keyboard.press('ArrowLeft')
      await page.keyboard.press('Shift+Space')
      await expect(async () => {
        await page.keyboard.press('ArrowRight')
        await expect(page.locator('[aria-live]').filter({ hasText: /sobre/ })).toContainText(/sobre (Feito|Cartão B)/, { timeout: 200 })
      }).toPass()
      await page.keyboard.press('Space')
      await expect(column('Feito').getByRole('article', { name: 'Cartão A' })).toBeVisible()

      // Collapsing a column stays after a restart.
      await page.getByRole('button', { name: 'Recolher a coluna Feito' }).click()
      await expect(column('Feito').getByRole('article')).toHaveCount(0)
      // Keep the profile: the same data after the restart.
      await closeApp(handle, true)
      handle = await launchApp(profile)
      await handle.page.getByRole('complementary').getByRole('button', { name: /^QuadroTec/ }).click()
      await expect(handle.page.getByRole('button', { name: 'Expandir a coluna Feito' })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('layouts em qualquer visão: Hoje em painel por prioridade e um filtro em calendário (E45)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await showSidebarFiltersLabels(page)
      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      for (const text of ['Alta P E2E hoje p1', 'Baixa P E2E hoje p4']) {
        await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill(text)
        await page.keyboard.press('Enter')
        await expect(quickAdd).toBeHidden()
        await page.keyboard.press('q')
      }
      await page.keyboard.press('Escape')

      // Today as a board grouped by priority: dropping changes the priority.
      await page.keyboard.press('g')
      await page.keyboard.press('t')
      await page.getByRole('button', { name: /^Mostrar(: \d+)?$/ }).click()
      const display = page.getByRole('dialog', { name: 'Opções de visão' })
      await chooseDisplayOption(display, 'Agrupar', 'Prioridade')
      await display.getByRole('radio', { name: 'Painel', exact: true }).click()
      await page.keyboard.press('Escape')
      const column = (name: string) => page.getByRole('region', { name, exact: true })
      await expect(column('Prioridade 4').getByRole('article', { name: 'Baixa P E2E' })).toBeVisible()
      await dragTo(page, column('Prioridade 4').getByRole('article', { name: 'Baixa P E2E' }), column('Prioridade 1'))
      await expect(column('Prioridade 1').getByRole('article', { name: 'Baixa P E2E' })).toBeVisible()

      // A filter as a calendar.
      const sidebar = page.getByRole('complementary')
      await sidebar.getByRole('button', { name: 'Adicionar filtro' }).click()
      const dialog = page.getByRole('dialog', { name: 'Novo filtro' })
      await dialog.getByLabel('Nome').fill('Só p1 E2E')
      await dialog.getByLabel('Consulta').fill('p1')
      await dialog.getByRole('button', { name: 'Criar filtro' }).click()
      await sidebar.getByRole('button', { name: /^Só p1 E2E/ }).click()
      await setLayout(page, 'Calendário')
      await expect(page.locator('[data-day]').getByRole('button', { name: /Alta P E2E/ })).toBeVisible()
      await expect(page.locator('[data-day]').getByRole('button', { name: /Baixa P E2E/ })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('arquivar seção com as tarefas, ver em Arquivados e no fim do projeto, desarquivar (E25a)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Obra E2E')
      await page.getByRole('complementary').getByRole('button', { name: /^Obra E2E/ }).click()
      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Adicionar seção' }).click()
      const sectionDialog = page.getByRole('dialog', { name: 'Adicionar seção' })
      await sectionDialog.getByLabel('Nome da seção').fill('Fundação E2E')
      await sectionDialog.getByRole('button', { name: 'Adicionar seção' }).click()
      await expect(sectionDialog).toBeHidden()
      const group = page.locator('[data-group]').filter({ hasText: 'Fundação E2E' })
      await group.getByRole('button', { name: 'Adicionar tarefa' }).click()
      await page.getByRole('textbox', { name: 'Nova tarefa' }).fill('Sapatas E2E')
      await page.keyboard.press('Enter')
      await page.keyboard.press('Escape')
      await expect(group).toContainText('Sapatas E2E')

      // Archive, as the original: Arquivar in the section menu, confirmed.
      await group.getByRole('button', { name: 'Ações da seção' }).click()
      await page.getByRole('menuitem', { name: 'Arquivar', exact: true }).click()
      const confirm = page.getByRole('alertdialog', { name: 'Arquivar seção?' })
      await expect(confirm).toContainText('A seção “Fundação E2E” será arquivada com a sua 1 tarefa.')
      await confirm.getByRole('button', { name: 'Arquivar', exact: true }).click()
      await expect(page.locator('[data-group]').filter({ hasText: 'Fundação E2E' })).toHaveCount(0)
      await expect(page.getByText('Sapatas E2E')).toHaveCount(0)
      await expectToast(page, 'Seção arquivada')

      // In Arquivados, with its project and task count.
      await page.getByRole('button', { name: 'Projetos arquivados' }).click()
      const archived = page.getByRole('region', { name: 'Seções' })
      await expect(archived).toContainText('Fundação E2E')
      await expect(archived).toContainText('Obra E2E · 1 tarefa')

      // At the end of the project, with "Tarefas concluídas" on: unarchive there.
      await page.getByRole('complementary').getByRole('button', { name: /^Obra E2E/ }).click()
      await page.getByRole('button', { name: /^Mostrar(: \d+)?$/ }).click()
      await page.getByRole('dialog', { name: 'Opções de visão' }).getByLabel('Tarefas concluídas').check()
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: '+1 seção arquivada' }).click()
      await page.getByRole('button', { name: 'Desarquivar Fundação E2E' }).click()
      await expect(page.locator('[data-group]').filter({ hasText: 'Fundação E2E' })).toContainText('Sapatas E2E')
      await expect(page.getByRole('button', { name: '+1 seção arquivada' })).toHaveCount(0)
    } finally {
      await closeApp(handle)
    }
  })

  test('mover seção para outro projeto com as tarefas, e desfazer (E25b)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Destino Seção E2E')
      await createProject(page, 'Origem Seção E2E')
      const sidebar = page.getByRole('complementary')
      await sidebar.getByRole('button', { name: /^Origem Seção E2E/ }).click()
      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Adicionar seção' }).click()
      const sectionDialog = page.getByRole('dialog', { name: 'Adicionar seção' })
      await sectionDialog.getByLabel('Nome da seção').fill('Etapa E2E')
      await sectionDialog.getByRole('button', { name: 'Adicionar seção' }).click()
      const group = page.locator('[data-group]').filter({ hasText: 'Etapa E2E' })
      await group.getByRole('button', { name: 'Adicionar tarefa' }).click()
      await page.getByRole('textbox', { name: 'Nova tarefa' }).fill('Tijolos E2E')
      await page.keyboard.press('Enter')
      await page.keyboard.press('Escape')
      await expect(group).toContainText('Tijolos E2E')

      // As the original: "Mover para…", a project, then a confirmation.
      await group.getByRole('button', { name: 'Ações da seção' }).click()
      await page.getByRole('menuitem', { name: 'Mover para…' }).click()
      const picker = page.getByRole('dialog', { name: 'Mover seção' })
      await expect(picker.getByRole('option', { name: /Entrada/ })).toHaveCount(0)
      await picker.getByRole('combobox', { name: 'Digite o nome de um projeto' }).fill('Destino')
      await page.keyboard.press('Enter')
      const confirm = page.getByRole('alertdialog', { name: 'Mover seção?' })
      await expect(confirm).toContainText('a 1 tarefa dela vão para “Destino Seção E2E”')
      await confirm.getByRole('button', { name: 'Mover', exact: true }).click()
      await expect(page.locator('[data-group]').filter({ hasText: 'Etapa E2E' })).toHaveCount(0)
      await expectToast(page, 'Seção movida')

      await sidebar.getByRole('button', { name: /^Destino Seção E2E/ }).click()
      await expect(page.locator('[data-group]').filter({ hasText: 'Etapa E2E' })).toContainText('Tijolos E2E')

      // One undo brings both back to the origin.
      await page.getByRole('button', { name: 'Desfazer' }).first().click()
      await expect(page.locator('[data-group]').filter({ hasText: 'Etapa E2E' })).toHaveCount(0)
      await sidebar.getByRole('button', { name: /^Origem Seção E2E/ }).click()
      await expect(page.locator('[data-group]').filter({ hasText: 'Etapa E2E' })).toContainText('Tijolos E2E')
    } finally {
      await closeApp(handle)
    }
  })

  test('duplicar projeto: Cópia de, logo abaixo, com as tarefas ativas, e desfazer (E25c)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Casa E2E')
      await createProject(page, 'Vizinho E2E')
      const sidebar = page.getByRole('complementary')
      await sidebar.getByRole('button', { name: /^Casa E2E/ }).click()
      await addTask(page, 'Pintar E2E')

      // As the original: "Ações do projeto" → "Duplicar".
      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Duplicar' }).click()
      await expectToast(page, 'Projeto duplicado')

      const names = await sidebar.locator('[data-drop-target^="project:"]').allTextContents()
      const index = names.findIndex((name) => name.startsWith('Casa E2E'))
      expect(names[index + 1]).toMatch(/^Cópia de Casa E2E/)
      await sidebar.getByRole('button', { name: /^Cópia de Casa E2E/ }).click()
      await expect(page.locator('[data-task-id]').filter({ hasText: 'Pintar E2E' })).toHaveCount(1)

      await page.getByRole('status').getByRole('button', { name: 'Desfazer' }).click()
      await expect(sidebar.getByRole('button', { name: /^Cópia de Casa E2E/ })).toHaveCount(0)
    } finally {
      await closeApp(handle)
    }
  })

  test('duplicar seção logo abaixo, com as tarefas, e copiar o link da seção (E25d)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      await createProject(page, 'Reforma E2E')
      await page.getByRole('complementary').getByRole('button', { name: /^Reforma E2E/ }).click()
      for (const name of ['Cozinha E2E', 'Sala E2E']) {
        await page.getByRole('button', { name: 'Ações do projeto' }).click()
        await page.getByRole('menuitem', { name: 'Adicionar seção' }).click()
        const sectionDialog = page.getByRole('dialog', { name: 'Adicionar seção' })
        await sectionDialog.getByLabel('Nome da seção').fill(name)
        await sectionDialog.getByRole('button', { name: 'Adicionar seção' }).click()
        await expect(sectionDialog).toBeHidden()
      }
      const group = page.locator('[data-group]').filter({ hasText: 'Cozinha E2E' }).first()
      await group.getByRole('button', { name: 'Adicionar tarefa' }).click()
      await page.getByRole('textbox', { name: 'Nova tarefa' }).fill('Azulejo E2E')
      await page.keyboard.press('Enter')
      await page.keyboard.press('Escape')

      // As the original's section menu: Duplicar, then the copy right below.
      await group.getByRole('button', { name: 'Ações da seção' }).click()
      await page.getByRole('menuitem', { name: 'Duplicar' }).click()
      await expectToast(page, 'Seção duplicada')
      const copy = page.locator('[data-group]').filter({ hasText: 'Cópia de Cozinha E2E' })
      await expect(copy).toContainText('Azulejo E2E')
      const titles = await page.locator('[data-group]').evaluateAll((groups) =>
        groups.map((group) => group.querySelector('[class*="groupTitle"]')?.textContent?.trim() ?? '')
      )
      const at = titles.findIndex((title) => title.startsWith('Cozinha E2E'))
      expect(titles[at + 1]).toMatch(/^Cópia de Cozinha E2E/)
      expect(titles[at + 2]).toMatch(/^Sala E2E/)

      // Copiar link para a seção.
      await group.getByRole('button', { name: 'Ações da seção' }).click()
      await page.getByRole('menuitem', { name: 'Copiar link para a seção' }).click()
      await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toMatch(/^reado:\/\/section\/[\w-]+$/)
    } finally {
      await closeApp(handle)
    }
  })

  test('atividade: visão do projeto, filtro por ação, exportar e o histórico no painel (E25e)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      await createProject(page, 'Diário E2E')
      await page.getByRole('complementary').getByRole('button', { name: /^Diário E2E/ }).click()
      await addTask(page, 'Ler E2E')
      await addTask(page, 'Escrever E2E')
      await page.locator('[data-task-id]').filter({ hasText: 'Ler E2E' }).getByRole('button', { name: 'Concluir tarefa' }).click()

      // As the original: "Visualizar atividade" in the project menu.
      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Visualizar atividade' }).click()
      await expect(page.getByRole('heading', { level: 1, name: /^Relatórios/ })).toBeVisible()
      const rows = page.locator('[data-activity]')
      await expect(rows.filter({ hasText: 'Você concluiu' }).filter({ hasText: 'Ler E2E' })).toHaveCount(1)
      await expect(rows.filter({ hasText: 'Você adicionou' }).filter({ hasText: 'Escrever E2E' })).toHaveCount(1)
      await expect(rows.filter({ hasText: 'Você adicionou o projeto' })).toHaveCount(1)

      // Filter by action: only completed tasks.
      await page.getByRole('button', { name: 'Todas as ações' }).click()
      await page.getByRole('dialog', { name: 'Filtrar por ação' }).getByLabel('Tarefas concluídas').check()
      await page.keyboard.press('Escape')
      await expect(rows).toHaveCount(1)
      await expect(rows.first()).toHaveAttribute('data-activity', 'task:completed')

      // Exportar: Markdown where the (stubbed) dialog says.
      const target = path.join(handle.profile, 'atividade-e2e.md')
      await app.evaluate(({ dialog }, file) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath: file })
      }, target)
      await page.getByRole('button', { name: 'Exportar' }).click()
      await expectToast(page, 'Atividade exportada')
      await expect.poll(() => (existsSync(target) ? readFileSync(target, 'utf8') : '')).toContain('Você concluiu “Ler E2E”')

      // The task's own history, in its panel.
      await page.getByRole('complementary').getByRole('button', { name: /^Diário E2E/ }).click()
      const panel = await openPanel(page, 'Escrever E2E')
      await panel.getByRole('button', { name: 'Atividade' }).click()
      await expect(panel.locator('[data-activity="task:added"]')).toContainText('Escrever E2E')
    } finally {
      await closeApp(handle)
    }
  })

  test('produtividade do original: objetivo, comemoração, sequência e karma desligado (E26)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      // This scenario expects a working day even when the suite runs on a weekend.
      const preferences = await openPreferences(page, 'Produtividade')
      await preferences.getByRole('checkbox', { name: 'Sáb', exact: true }).uncheck()
      await preferences.getByRole('checkbox', { name: 'Dom', exact: true }).uncheck()
      await preferences.getByLabel('Tarefas diárias').fill('1')
      // Applied at once, as the original (E50): just close.
      await preferences.getByRole('button', { name: 'Fechar' }).click()
      await expect(preferences).toBeHidden()

      await addTask(page, 'Meta E2E')
      await page.locator('[data-task-id]').filter({ hasText: 'Meta E2E' }).getByRole('button', { name: 'Concluir tarefa' }).click()
      await expectToast(page, 'Tarefa concluída · Objetivo diário alcançado!')

      await openProductivity(page)
      await expect(page.getByText('Objetivo diário: 1/1 tarefas')).toBeVisible()
      await expect(page.getByText('Você bateu o objetivo 1 dia seguido.')).toBeVisible()
      await page.getByRole('tab', { name: 'Semanal' }).click()
      await expect(page.getByText('Concluídas nas últimas 4 semanas')).toBeVisible()
      await page.getByRole('tab', { name: 'Karma' }).click()
      await expect(page.getByText(/^Você é Iniciante! \(1\)$/)).toBeVisible()

      // Karma off: the tab and the points leave the screen.
      await page.getByRole('button', { name: 'Objetivos e configurações de karma' }).click()
      const karma = preferences.getByRole('button', { name: 'Karma', exact: true })
      await expect(karma).toHaveAttribute('aria-pressed', 'true')
      await karma.click()
      // Applied at once, as the original (E50): just close.
      await preferences.getByRole('button', { name: 'Fechar' }).click()
      await expect(page.getByRole('tab', { name: 'Karma' })).toHaveCount(0)
      await expect(page.getByRole('tab', { name: 'Diário' })).toHaveAttribute('aria-selected', 'true')
    } finally {
      await closeApp(handle)
    }
  })

  test('colar texto longo no título: o restante vai para a descrição, com o contador (E47b)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      const long = `${'A'.repeat(2_000)} resto E2E`
      await app.evaluate(({ clipboard }, text) => clipboard.writeText(text), long)
      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const title = quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' })
      await title.focus()
      await page.keyboard.press('Control+V')

      await expect(title).toHaveJSProperty('textContent', 'A'.repeat(2_000))
      await expect(quickAdd.getByRole('textbox', { name: 'Descrição' })).toHaveJSProperty('textContent', ' resto E2E')
      await expectToast(page, 'O texto passou do limite do nome; o restante foi para a descrição.')
      await expect(quickAdd.locator('[data-limit-counter]').first()).toHaveText('2000/2000')
    } finally {
      await closeApp(handle)
    }
  })

  test('recorrências do original no Adicionar tarefa e o aviso do que ele recusa (E48)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const input = quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' })
      await input.fill('Rodízio E2E todo trimestre')
      // The preview marks it as recurring, from today.
      await expect(quickAdd).toContainText('recorrente')
      await input.fill('Corrida E2E todo dia exceto domingo')
      await expect(quickAdd.locator('[data-issue="recurrenceUnsupported"]')).toBeVisible()
      await input.fill('Água E2E a cada 3 horas')
      await expect(quickAdd.locator('[data-issue="recurrenceUnsupported"]')).toHaveCount(0)
      await quickAdd.getByRole('button', { name: 'Adicionar tarefa' }).click()
      await expect(quickAdd).toBeHidden()
      const panel = await openPanel(page, 'Água E2E')
      // E61: the rule is the date's title, as the repetition lives in the date.
      await expect(panel.getByRole('button', { name: /^Data:/ })).toHaveAttribute('title', 'A cada 3 horas')
    } finally {
      await closeApp(handle)
    }
  })

  test('exportar o projeto em CSV e importar em outro, com seção, subtarefa, prazo e duração (E49)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      await createProject(page, 'OrigemCSV')
      await createProject(page, 'DestinoCSV')
      const sidebar = page.getByRole('complementary')
      await sidebar.getByRole('button', { name: /^OrigemCSV/ }).click()
      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Adicionar seção' }).click()
      const sectionDialog = page.getByRole('dialog', { name: 'Adicionar seção' })
      await sectionDialog.getByLabel('Nome da seção').fill('Etapa CSV')
      await sectionDialog.getByRole('button', { name: 'Adicionar seção' }).click()
      await expect(sectionDialog).toBeHidden()
      const group = page.locator('[data-group]').filter({ hasText: 'Etapa CSV' })
      await group.getByRole('button', { name: 'Adicionar tarefa' }).click()
      const composer = page.getByRole('textbox', { name: 'Nova tarefa' })
      await composer.fill('Pai CSV {sexta} por 45m')
      await page.keyboard.press('Enter')
      await composer.fill('Filho CSV')
      await page.keyboard.press('Enter')
      await page.keyboard.press('Escape')
      const rows = page.locator('[data-task-id]')
      await rows.filter({ hasText: 'Filho CSV' }).locator('[data-row-focus]').focus()
      await page.keyboard.press('Control+BracketRight')
      await expect(page.locator('[data-depth]:has(> [data-task-id]:has-text("Filho CSV"))')).toHaveAttribute('data-depth', '1')

      // Export, as the original: "Importar e exportar" → "Exportar para CSV".
      const file = path.join(handle.profile, 'origem.csv')
      await app.evaluate(({ dialog }, target) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath: target })
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [target] })
      }, file)
      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Importar e exportar' }).click()
      await page.getByRole('menuitem', { name: 'Exportar para CSV' }).click()
      const exportDialog = page.getByRole('alertdialog', { name: 'Exportar como CSV' })
      await expect(exportDialog.getByLabel('Usar datas relativas')).toBeChecked()
      await exportDialog.getByRole('button', { name: 'Exportar' }).click()
      await expectToast(page, 'Projeto exportado')
      await expect.poll(() => (existsSync(file) ? readFileSync(file, 'utf8') : '')).toContain('task,Pai CSV,,,4,1,')

      // Import into the other project, after the count.
      await sidebar.getByRole('button', { name: /^DestinoCSV/ }).click()
      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Importar e exportar' }).click()
      await page.getByRole('menuitem', { name: 'Importar de CSV' }).click()
      const confirm = page.getByRole('alertdialog', { name: 'Importar no projeto?' })
      await expect(confirm).toContainText('2 tarefas e as seções do arquivo entram em “DestinoCSV”')
      await confirm.getByRole('button', { name: 'Importar' }).click()
      await expectToast(page, 'CSV importado')
      const imported = page.locator('[data-group]').filter({ hasText: 'Etapa CSV' })
      await expect(imported).toContainText('Pai CSV')
      await expect(page.locator('[data-depth]:has(> [data-task-id]:has-text("Filho CSV"))')).toHaveAttribute('data-depth', '1')
      await expect(rows.filter({ hasText: 'Pai CSV' })).toContainText('45m')
    } finally {
      await closeApp(handle)
    }
  })

  test('o "…" do projeto na barra lateral abre o menu do projeto ao lado (passe da v0.8.0)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Lateral E2E')
      await page.getByRole('button', { name: /^Inbox|Entrada/ }).first().click()
      const row = page.getByRole('complementary').getByRole('button', { name: /^Lateral E2E/ })
      await row.hover()
      await page.getByRole('button', { name: 'Mais ações de Lateral E2E' }).click()
      const menu = page.getByRole('menu', { name: 'Ações do projeto' })
      await expect(menu).toBeVisible()
      await expect(page.getByRole('heading', { level: 1, name: 'Lateral E2E' })).toBeVisible()
      // Next to the row, not under the header's button.
      const menuBox = await menu.boundingBox()
      const rowBox = await row.boundingBox()
      // By the row: since E58 the menu is as tall as the original's and, as
      // there, it slides to fit the window, so it spans the row's height.
      const menuTop = menuBox?.y ?? 0
      const menuBottom = menuTop + (menuBox?.height ?? 0)
      const rowTop = rowBox?.y ?? 0
      const rowBottom = rowTop + (rowBox?.height ?? 0)
      expect(menuTop).toBeLessThanOrEqual(rowBottom + 40)
      expect(menuBottom).toBeGreaterThanOrEqual(rowTop - 40)
      expect(Math.abs((menuBox?.x ?? 0) - (rowBox?.x ?? 0))).toBeLessThan(300)
      await page.getByRole('menuitem', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Duplicar' }).click()
      await expectToast(page, 'Projeto duplicado')
    } finally {
      await closeApp(handle)
    }
  })

  test('o app abre em Hoje, a página inicial do original (E50c)', async () => {
    const handle = await launchApp(undefined, { keepStartPage: true })
    try {
      await expect(handle.page.getByRole('heading', { level: 1, name: 'Hoje' })).toBeVisible()
      // g h goes to the start page too.
      await handle.page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Entrada/ }).click()
      await handle.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
      await handle.page.keyboard.press('g')
      await handle.page.keyboard.press('h')
      await expect(handle.page.getByRole('heading', { level: 1, name: 'Hoje' })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('Preferências como no original: dois painéis, busca e aplicar na hora (E50)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const preferences = await openPreferences(page)
      const sections = preferences.getByRole('navigation', { name: 'Seções das preferências' })
      await expect(preferences.getByRole('heading', { level: 3, name: 'Geral' })).toBeVisible()
      await expect(preferences.getByRole('button', { name: 'Salvar' })).toHaveCount(0)

      // The search finds the section of a setting.
      const search = sections.getByRole('combobox', { name: 'Buscar' })
      await search.fill('fim de semana')
      await expect(sections.getByRole('option')).toHaveCount(1)
      await expect(sections.getByRole('option')).toContainText('Geral')
      await expect(sections.getByRole('button', { name: 'Tema', exact: true })).toBeVisible()
      await search.press('Enter')
      await expect(search).toHaveValue('')
      await expect(preferences.getByRole('combobox', { name: 'Fim de semana' })).toBeInViewport()

      // Applied at once: Próxima semana stays after closing and reopening.
      await preferences.getByRole('combobox', { name: 'Próxima semana' }).selectOption('3')
      await preferences.getByRole('button', { name: 'Fechar' }).click()
      await expect(preferences).toBeHidden()
      await openPreferences(page)
      await expect(preferences.getByRole('combobox', { name: 'Próxima semana' })).toHaveValue('3')

      // Hiding a fixed view leaves the sidebar right away.
      await sections.getByRole('button', { name: 'Barra lateral', exact: true }).click()
      const nav = page.getByRole('navigation', { name: 'Navegação principal' })
      await expect(nav.getByRole('button', { name: /^Relatórios/ })).toBeVisible()
      await preferences.getByRole('checkbox', { name: 'Relatórios' }).uncheck()
      await expect(nav.getByRole('button', { name: /^Relatórios/ })).toHaveCount(0)
    } finally {
      await closeApp(handle)
    }
  })

  test('atalho global de mostrar/ocultar gravado nas Preferências, e o conflito (E27a)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      const isRegistered = (accelerator: string) =>
        app.evaluate(({ globalShortcut }, key) => globalShortcut.isRegistered(key), accelerator)
      const preferences = await openPreferences(page, 'Desktop')
      const field = preferences.getByRole('button', { name: /^Mostrar \/ ocultar o ReaDo/ })
      await expect(field).toHaveText('Gravar atalho')

      await field.click()
      await expect(field).toHaveText('Pressione o atalho…')
      // Esc cancels without recording.
      await page.keyboard.press('Escape')
      await expect(field).toHaveText('Gravar atalho')
      await expect(preferences).toBeVisible()

      await field.click()
      await page.keyboard.press('Control+Alt+F9')
      if (await isRegistered('Control+Alt+F9')) {
        await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'F9'])
        await preferences.getByRole('button', { name: 'Limpar o atalho de Mostrar / ocultar o ReaDo' }).click()
        await expect(field).toHaveText('Gravar atalho')
        expect(await isRegistered('Control+Alt+F9')).toBe(false)
      } else {
        // No global shortcuts in this session (no window manager): says why.
        await expect(preferences.getByRole('alert')).toBeVisible()
      }

      // The same keys as the quick add: refused, and the quick add keeps them.
      const quickAdd = await app.evaluate(({ globalShortcut }) =>
        ['Control+Space', 'Control+Shift+Space'].find((key) => globalShortcut.isRegistered(key)) ?? null
      )
      if (quickAdd) {
        await field.click()
        await page.keyboard.press(quickAdd)
        await expect(preferences.getByRole('alert')).toHaveText('Esse atalho já é o de Adicionar tarefa.')
        expect(await isRegistered(quickAdd)).toBe(true)
      }
    } finally {
      await closeApp(handle)
    }
  })

  test('backup agora, a lista dos automáticos e pular quando nada mudou (E27b)', async () => {
    const handle = await launchApp()
    try {
      const { page, app, profile } = handle
      const folder = path.join(profile, 'backups-e2e')
      await page.evaluate(async (backupFolder) => {
        const rea = (window as unknown as { rea: { settings: { update: (input: unknown) => Promise<unknown> } } }).rea
        await rea.settings.update({ patch: { backupFolder } })
      }, folder)
      await app.evaluate(({ shell }) => {
        const shown: string[] = []
        ;(globalThis as { __shownFiles?: string[] }).__shownFiles = shown
        shell.showItemInFolder = (file: string) => {
          shown.push(file)
        }
      })
      const preferences = await openPreferences(page, 'Backups')
      const list = preferences.getByRole('list', { name: 'Backups automáticos' })
      await expect(list).toHaveText('Nenhum backup automático ainda.')
      await preferences.getByRole('combobox', { name: 'Frequência' }).selectOption('24')

      await preferences.getByRole('button', { name: 'Fazer backup agora' }).click()
      await expectToast(page, 'Backup feito.')
      await expect(list.getByRole('listitem')).toHaveCount(1)
      await expect(list.getByRole('listitem')).toContainText(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/)
      const files = () => readdirSync(folder).filter((name) => /^ReaDo-backup-.+Z\.json$/.test(name))
      expect(files()).toHaveLength(1)

      // Turning the automatic backup on runs one: nothing changed, so skipped.
      await preferences.getByRole('button', { name: 'Backup automático' }).click()
      await page.waitForTimeout(1_000)
      expect(files()).toHaveLength(1)

      await list.getByRole('button', { name: 'Mostrar na pasta' }).click()
      await expect
        .poll(() => app.evaluate(() => (globalThis as { __shownFiles?: string[] }).__shownFiles ?? []))
        .toEqual([path.join(folder, files()[0])])
    } finally {
      await closeApp(handle)
    }
  })

  test('links reado:// por uma segunda execução: seção, busca, quick add preenchido e destino que sumiu (E28b)', async () => {
    const handle = await launchApp()
    try {
      const { page, profile } = handle
      const ids = await page.evaluate(async () => {
        type Result<T> = { ok: boolean; data: T }
        const rea = (window as unknown as {
          rea: {
            projects: { create: (input: unknown) => Promise<Result<{ id: string }>> }
            sections: { create: (input: unknown) => Promise<Result<{ id: string }>> }
          }
        }).rea
        const project = (await rea.projects.create({ name: 'Projeto Link E2E' })).data
        const section = (await rea.sections.create({ projectId: project.id, name: 'Seção Link E2E' })).data
        return { project: project.id, section: section.id }
      })
      await page.reload()
      await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible()

      // As the system does: a second run hands its link to the open window.
      const open = (url: string): void => {
        runCliStatus(profile, [url])
      }

      open(`reado://section/${ids.section}`)
      await expect(page.getByRole('heading', { level: 1, name: 'Projeto Link E2E' })).toBeVisible()
      await expect(page.locator(`[data-section-id="${ids.section}"]`)).toBeVisible()

      open('reado://search?query=Link%20E2E')
      const search = page.getByRole('dialog', { name: 'Buscar' })
      await expect(search.getByRole('combobox', { name: 'Buscar tarefas, projetos e etiquetas' })).toHaveValue('Link E2E')
      await page.keyboard.press('Escape')
      await expect(search).toBeHidden()

      open('reado://quick-add?content=Pagar%20conta&date=amanh%C3%A3&priority=1&description=Banco')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      await expect(quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' })).toHaveJSProperty('textContent', 'Pagar conta amanhã')
      await expect(quickAdd.getByRole('textbox', { name: 'Descrição' })).toHaveJSProperty('textContent', 'Banco')
      // With text, closing asks first, as the original.
      await page.keyboard.press('Escape')
      const discard = page.getByRole('alertdialog', { name: 'Descartar a tarefa?' })
      await expect(discard).toBeVisible()
      await discard.getByRole('button', { name: 'Descartar' }).click()
      await expect(quickAdd).toBeHidden()

      open('reado://project/nao-existe')
      await expectToast(page, 'Esse item não existe mais no ReaDo.', 'alert')
      open('reado://nada')
      await expectToast(page, 'Link do ReaDo não reconhecido.', 'alert')
    } finally {
      await closeApp(handle)
    }
  })

  test('menu da aplicação no Linux, Alt+← e Alt+→, zoom e manter no topo persistidos, imprimir (E51)', async () => {
    const profile = createProfile()
    let handle = await launchApp(profile)
    const clickMenu = (app: AppHandle['app'], label: string) =>
      app.evaluate(({ Menu }, wanted) => {
        const find = (items: Electron.MenuItem[]): Electron.MenuItem | undefined => {
          for (const item of items) {
            if (item.label === wanted) return item
            const inner = item.submenu ? find(item.submenu.items) : undefined
            if (inner) return inner
          }
          return undefined
        }
        const item = find(Menu.getApplicationMenu()?.items ?? [])
        if (!item) throw new Error(`menu item not found: ${wanted}`)
        item.click()
      }, label)
    try {
      const { page, app } = handle
      expect(await app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.items.map((item) => item.label))).toEqual([
        'Arquivo',
        'Editar',
        'Exibir',
        'Janela',
        'Ajuda'
      ])

      // Back and forward between views.
      const nav = page.getByRole('navigation', { name: 'Navegação principal' })
      await nav.getByRole('button', { name: /^Hoje/ }).click()
      await nav.getByRole('button', { name: /^Em breve/ }).click()
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
      await page.keyboard.press('Alt+ArrowLeft')
      await expect(page.getByRole('heading', { level: 1, name: 'Hoje' })).toBeVisible()
      await page.keyboard.press('Alt+ArrowLeft')
      await expect(page.getByRole('heading', { level: 1, name: 'Entrada' })).toBeVisible()
      await page.keyboard.press('Alt+ArrowRight')
      await expect(page.getByRole('heading', { level: 1, name: 'Hoje' })).toBeVisible()
      // The menu does the same.
      await clickMenu(app, 'Voltar')
      await expect(page.getByRole('heading', { level: 1, name: 'Entrada' })).toBeVisible()
      // And the original's ‹ › at the top of the view.
      await page.getByRole('button', { name: 'Avançar', exact: true }).click()
      await expect(page.getByRole('heading', { level: 1, name: 'Hoje' })).toBeVisible()
      await page.getByRole('button', { name: 'Voltar', exact: true }).click()
      await expect(page.getByRole('heading', { level: 1, name: 'Entrada' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Avançar', exact: true })).toBeEnabled()

      // Zoom and keep on top.
      await clickMenu(app, 'Aumentar zoom')
      await clickMenu(app, 'Aumentar zoom')
      await clickMenu(app, 'Manter no topo')
      const windowState = () =>
        app.evaluate(({ BrowserWindow }) => {
          const window = BrowserWindow.getAllWindows().find((item) => item.getTitle() === 'ReaDo') ?? BrowserWindow.getAllWindows()[0]
          return { zoom: window.webContents.getZoomLevel(), onTop: window.isAlwaysOnTop() }
        })
      await expect.poll(windowState).toEqual({ zoom: 1, onTop: true })

      // Print asks the window to print (the dialog itself is the system's).
      await app.evaluate(({ BrowserWindow }) => {
        for (const window of BrowserWindow.getAllWindows()) {
          window.webContents.print = () => {
            ;(globalThis as { __printed?: boolean }).__printed = true
          }
        }
      })
      await clickMenu(app, 'Imprimir…')
      await expect.poll(() => app.evaluate(() => (globalThis as { __printed?: boolean }).__printed ?? false)).toBe(true)

      await closeApp(handle, true)
      handle = await launchApp(profile)
      await expect
        .poll(() =>
          handle.app.evaluate(({ BrowserWindow }) => {
            const window = BrowserWindow.getAllWindows().find((item) => item.getTitle() === 'ReaDo') ?? BrowserWindow.getAllWindows()[0]
            return { zoom: window.webContents.getZoomLevel(), onTop: window.isAlwaysOnTop() }
          })
        )
        .toEqual({ zoom: 1, onTop: true })
    } finally {
      await closeApp(handle)
    }
  })

  test('iniciar com o sistema no Linux grava o autostart, minimizado com --hidden (E51f)', async () => {
    const profile = createProfile()
    const xdg = path.join(profile, 'xdg')
    const file = path.join(xdg, 'autostart', 'reado.desktop')
    let handle = await launchApp(profile, { env: { XDG_CONFIG_HOME: xdg } })
    try {
      const preferences = await openPreferences(handle.page, 'Desktop')
      await expect(preferences.getByRole('button', { name: 'Iniciar minimizado' })).toHaveCount(0)
      await preferences.getByRole('button', { name: 'Iniciar com o sistema' }).click()
      await expect.poll(() => existsSync(file)).toBe(true)
      expect(readFileSync(file, 'utf8')).toMatch(/^Exec=".*rea-todoist"$/m)
      await preferences.getByRole('button', { name: 'Iniciar minimizado' }).click()
      await expect.poll(() => readFileSync(file, 'utf8')).toMatch(/^Exec=".*rea-todoist" --hidden$/m)
      await closeApp(handle, true)

      // Started as the autostart file does: the window stays hidden when
      // there is a tray to open it from.
      handle = await launchApp(profile, { env: { XDG_CONFIG_HOME: xdg }, extraArgs: ['--hidden'] })
      const log = readFileSync(path.join(profile, 'logs', 'main.log'), 'utf8')
      const visible = await handle.app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows().some((window) => window.isVisible())
      )
      expect(visible).toBe(!log.includes('[main] tray ready'))

      const again = await openPreferences(handle.page, 'Desktop')
      await again.getByRole('button', { name: 'Iniciar com o sistema' }).click()
      await expect.poll(() => existsSync(file)).toBe(false)
    } finally {
      await closeApp(handle)
    }
  })

  test('bandeja como a do original: tarefas de hoje, navegação e favoritos (E51g)', async () => {
    const handle = await launchApp()
    try {
      const { page, app, profile } = handle
      const log = () => readFileSync(path.join(profile, 'logs', 'main.log'), 'utf8')
      await expect.poll(() => log().includes('[main] tray ready') || log().includes('failed to create tray')).toBe(true)
      test.skip(!log().includes('[main] tray ready'), 'sem bandeja nesta sessão')
      // The tray menu is built from a template: record the last one.
      await app.evaluate(({ Menu }) => {
        const build = Menu.buildFromTemplate.bind(Menu)
        Menu.buildFromTemplate = (template) => {
          const labels = template.map((item) => (item as { label?: string; type?: string }).label ?? (item as { type?: string }).type ?? '')
          if (labels[0] === 'Abrir o ReaDo') (globalThis as { __trayLabels?: string[] }).__trayLabels = labels
          return build(template)
        }
      })
      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      await quickAdd
        .getByRole('textbox', { name: 'Adicionar tarefa' })
        .fill('Pagar a conta de luz da casa antes do vencimento do boleto mensal hoje p1')
      await page.keyboard.press('Enter')
      await expect(quickAdd).toBeHidden()
      const trayLabels = () => app.evaluate(() => (globalThis as { __trayLabels?: string[] }).__trayLabels ?? [])
      // Cut at a word within 50 characters, as the original.
      await expect.poll(trayLabels).toContain('Pagar a conta de luz da casa antes do vencimento…')
      const labels = await trayLabels()
      expect(labels.slice(0, 2)).toEqual(['Abrir o ReaDo', 'Adicionar tarefa'])
      expect(labels).toEqual(expect.arrayContaining(['Hoje', 'Entrada', 'Em breve', 'Concluídas', 'Favoritos', 'Manter na bandeja', 'Sair']))
    } finally {
      await closeApp(handle)
    }
  })

  test('idioma nas Preferências: troca a interface, o menu e as datas; instalação nova segue o sistema (E27c2)', async () => {
    // A new installation follows the system (decision 7).
    const fresh = await launchApp()
    try {
      const language = await fresh.page.evaluate(async () => {
        const rea = (window as unknown as { rea: { bootstrap: () => Promise<{ data: { settings: { language: string } } }> } }).rea
        return (await rea.bootstrap()).data.settings.language
      })
      expect(language).toBe('system')
    } finally {
      await closeApp(fresh)
    }

    // An existing installation in pt-BR, without the suite's language override.
    const profile = createProfile()
    const backupPath = path.join(profile, 'idioma-backup.json')
    writeFileSync(backupPath, new BackupBuilder().setting('language', 'pt-BR').toJSON(), 'utf8')
    runBackupImport(profile, backupPath)
    const handle = await launchApp(profile, { env: { READO_LANGUAGE: '' } })
    try {
      const { page, app } = handle
      const preferences = await openPreferences(page)
      await preferences.getByRole('combobox', { name: 'Idioma' }).selectOption('en')
      await expect(page.locator('html')).toHaveAttribute('lang', 'en')
      await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^Today/ })).toBeVisible()
      await expect
        .poll(() => app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.items.map((item) => item.label)))
        .toEqual(['File', 'Edit', 'View', 'Window', 'Help'])
      await expect(page.getByRole('combobox', { name: 'Language' })).toHaveValue('en')
      // Dates in English: Upcoming groups as "Dec 6 · Today · Sunday".
      await page.keyboard.press('Escape')
      await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^Upcoming/ }).click()
      await expect(page.getByText(/^[A-Z][a-z]{2} \d{1,2} · Today · [A-Z][a-z]+day$/).first()).toBeVisible()
      // And back, from the button now called "Preferences".
      // E66: settings are in the top button's menu.
      await page.getByRole('complementary').getByRole('button', { name: /ReaDo/ }).first().click()
      await page.getByRole('menuitem', { name: 'Settings' }).click()
      await page.getByRole('combobox', { name: 'Language' }).selectOption('pt-BR')
      await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR')
    } finally {
      await closeApp(handle)
    }
  })

  test('smoke em inglês: as telas principais sem português (E27c2)', async () => {
    const handle = await launchApp(undefined, { language: 'en' })
    // Words that only Portuguese text has; task names below are English.
    const portuguese =
      /\b(Adicionar|Tarefas?|Hoje|Amanhã|Excluir|Concluir|Projetos?|Entrada|Etiquetas?|Prioridade|Sem data|Em breve|Seção|Seções|Filtros?|Arquivad[oa]s?|Produtividade|Preferências|Desfazer|Buscar|Nenhum[a]?|Salvar|Cancelar|Fechar|Configura)\b/
    const visibleText = () => handle.page.locator('body').innerText()
    const leftovers: string[] = []
    const check = async (where: string) => {
      const text = await visibleText()
      const found = text.split('\n').filter((line) => portuguese.test(line))
      if (found.length > 0) leftovers.push(`${where}: ${found.slice(0, 5).join(' | ')}`)
    }
    try {
      const { page } = handle
      await page.evaluate(async (today) => {
        const rea = (window as unknown as {
          rea: {
            projects: { create: (input: unknown) => Promise<{ data: { id: string } }> }
            tasks: { create: (input: unknown) => Promise<unknown> }
          }
        }).rea
        const project = (await rea.projects.create({ name: 'Work' })).data
        await rea.tasks.create({ content: 'Write the report', projectId: project.id, priority: 1, dueDate: today })
        await rea.tasks.create({ content: 'Call the bank', projectId: null })
      }, todayInAppZone())
      await page.reload()
      const nav = page.getByRole('navigation', { name: 'Main navigation' })
      await expect(nav).toBeVisible()
      for (const view of ['Inbox', 'Today', 'Upcoming', 'Filters & Labels', 'Reports']) {
        await nav.getByRole('button', { name: new RegExp(`^${view}`) }).click()
        await page.waitForTimeout(300)
        if (view === 'Today') await expect(page.locator('[data-group="today"]')).toContainText('Write the report')
        await check(view)
      }
      await nav.getByRole('button', { name: /^Inbox/ }).click()
      await page.getByText('Call the bank', { exact: true }).click()
      await expect(page.getByRole('dialog', { name: 'Task details' })).toBeVisible()
      await check('task panel')
      await page.keyboard.press('Escape')
      await page.keyboard.press('q')
      await expect(page.getByRole('dialog', { name: 'Add task' })).toBeVisible()
      await check('quick add')
      await page.keyboard.press('Escape')
      // E66: settings are in the top button's menu.
      await page.getByRole('complementary').getByRole('button', { name: /ReaDo/ }).first().click()
      await page.getByRole('menuitem', { name: 'Settings' }).click()
      const preferences = page.getByRole('dialog', { name: 'Settings' })
      for (const section of ['General', 'Desktop', 'Theme', 'Sidebar', 'Quick Add', 'Productivity', 'Reminders', 'Notifications', 'Backups', 'Updates']) {
        await preferences.getByRole('navigation').getByRole('button', { name: section, exact: true }).click()
        await check(`preferences ${section}`)
      }
      expect(leftovers).toEqual([])
    } finally {
      await closeApp(handle)
    }
  })

  test('Filtros e Etiquetas como no original: g v, grupos, "+" e ir ao item (E53)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
      await page.keyboard.press('g')
      await page.keyboard.press('v')
      await expect(page.getByRole('heading', { level: 1, name: 'Filtros e Etiquetas' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Meus filtros', expanded: true })).toBeVisible()
      const labelsGroup = page.getByRole('region', { name: 'Etiquetas' })
      await page.getByRole('main').getByRole('button', { name: 'Adicionar etiqueta', exact: true }).click()
      await page.getByRole('main').getByPlaceholder('Nome da etiqueta').fill('casa E53')
      await page.getByRole('main').getByPlaceholder('Nome da etiqueta').press('Enter')
      await expect(labelsGroup.getByRole('button', { name: /casa E53/ })).toBeVisible()
      await labelsGroup.getByRole('button', { name: /casa E53/ }).click()
      await expect(page.getByRole('heading', { level: 1, name: 'casa E53' })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('barra lateral como a do original: Buscar, Entrada, Hoje, Em breve, Filtros e Etiquetas, Relatórios (E52)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const nav = page.getByRole('navigation', { name: 'Navegação principal' })
      const names = await nav.getByRole('button').evaluateAll((buttons) =>
        buttons.map((button) => (button.textContent ?? '').replace(/\d+$/, '').trim())
      )
      expect(names).toEqual(['Buscar', 'Entrada', 'Hoje', 'Em breve', 'Filtros e Etiquetas', 'Relatórios'])
      await nav.getByRole('button', { name: 'Buscar' }).click()
      await expect(page.getByRole('dialog', { name: 'Buscar' })).toBeVisible()
      await page.keyboard.press('Escape')
      await nav.getByRole('button', { name: /^Relatórios/ }).click()
      await expect(page.getByRole('heading', { level: 1, name: /^Relatórios/ })).toBeVisible()
      // Productivity from the Reports menu; the archive from the Projects header.
      await openProductivity(page)
      await expect(page.getByRole('heading', { level: 1, name: 'Produtividade' })).toBeVisible()
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Projetos arquivados' }).click()
      await expect(page.getByRole('heading', { name: 'Arquivados' })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('painel da tarefa como o do original: modal, ↑ ↓, campos na ordem e Excluir no ··· (E54)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await addTask(page, 'Alfa E54')
      await addTask(page, 'Beta E54')
      const panel = await openPanel(page, 'Alfa E54')
      await expect(panel.getByRole('button', { name: 'Tarefa anterior' })).toBeDisabled()
      const labels = await panel.locator('aside [class*="fieldLabel"]').allTextContents()
      expect(labels.slice(0, 2)).toEqual(['Projeto', 'Data'])
      expect(labels.indexOf('Prioridade')).toBeLessThan(labels.indexOf('Etiquetas'))
      expect(labels.indexOf('Etiquetas')).toBeLessThan(labels.indexOf('Lembretes'))
      await panel.getByRole('button', { name: 'Próxima tarefa' }).click()
      await expect(panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveJSProperty('textContent', 'Beta E54')
      await panel.getByRole('button', { name: 'Tarefa anterior' }).click()
      await expect(panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveJSProperty('textContent', 'Alfa E54')
      await panel.getByRole('button', { name: 'Mais ações' }).click()
      await page.getByRole('menuitem', { name: 'Excluir tarefa' }).click()
      const confirm = page.getByRole('alertdialog', { name: 'Excluir tarefa?' })
      await confirm.getByRole('button', { name: 'Excluir' }).click()
      await expect(page.getByText('Alfa E54', { exact: true })).toHaveCount(0)
    } finally {
      await closeApp(handle)
    }
  })

  test('importa o backup .zip do Todoist inteiro de uma vez, com a Entrada na Entrada (E57)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      await app.evaluate(({ dialog }, target) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [target] })
      }, fixturePath('todoist-backup-sample.zip'))
      const preferences = await openPreferences(page, 'Backups')
      await preferences.getByRole('button', { name: 'Backup (.zip), CSV ou JSON' }).click()
      // No warnings: the summary comes in a toast, without the report dialog.
      await expect(page.getByText(/2 projetos, 2 seções, 6 tarefas/)).toBeVisible()
      await expect(page.getByRole('dialog', { name: 'Importação do Todoist' })).toHaveCount(0)
      await page.keyboard.press('Escape')
      await expect(page.getByRole('button', { name: 'Trabalho 3', exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Casa e jardim 1', exact: true })).toBeVisible()
      await page.getByRole('navigation').getByRole('button', { name: 'Entrada 2', exact: true }).click()
      await expect(page.getByText('Comprar pão', { exact: true })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('projeto como o do original: caminho, descrição com desfazer e "Inspire-se" com template (E55)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Origem E55')
      await page.getByRole('button', { name: 'Origem E55', exact: true }).click()
      await addTask(page, 'Passo do modelo')
      await page.getByRole('main').getByRole('button', { name: 'Ações do projeto', exact: true }).click()
      await page.getByRole('menuitem', { name: 'Salvar como modelo' }).click()
      await page.getByRole('dialog').getByRole('button', { name: 'Salvar template' }).click()

      await createProject(page, 'Destino E55')
      await page.getByRole('button', { name: 'Destino E55', exact: true }).click()
      const main = page.getByRole('main')
      await expect(main.getByRole('navigation', { name: 'Caminho do projeto' })).toContainText('Meus projetos')

      // The description: click, type, leave the field; Ctrl+Z gives it back.
      await main.getByRole('button', { name: 'Adicionar uma descrição' }).click()
      await page.keyboard.type('Metas do trimestre')
      await main.getByRole('heading', { name: 'Destino E55' }).click()
      await expect(main.getByRole('button', { name: 'Editar a descrição do projeto' })).toHaveText('Metas do trimestre')
      await page.keyboard.press('Control+z')
      await expect(main.getByRole('button', { name: 'Adicionar uma descrição' })).toBeVisible()
      // Esc gives up an edit.
      await main.getByRole('button', { name: 'Adicionar uma descrição' }).click()
      await page.keyboard.type('Descartado')
      await page.keyboard.press('Escape')
      await expect(main.getByRole('button', { name: 'Adicionar uma descrição' })).toBeVisible()

      // "Inspire-se" in the empty project puts the template's tasks here.
      const inspire = main.getByRole('region', { name: 'Inspire-se' })
      await inspire.getByRole('button', { name: 'Comece com um modelo' }).click()
      await page.getByRole('menuitem', { name: 'Origem E55' }).click()
      await expect(main.getByText('Passo do modelo', { exact: true })).toBeVisible()
      await expect(main.getByRole('region', { name: 'Inspire-se' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Destino E55 1', exact: true })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('Relatórios como no original: barra no topo, chips de projeto e data com menu, dia "dez 7 · Segunda-feira" (E56)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Projeto E56')
      await addTask(page, 'Na Entrada E56')
      await page.getByRole('navigation').getByRole('button', { name: 'Relatórios', exact: true }).click()
      const main = page.getByRole('main')
      await expect(main.getByRole('heading', { level: 1 })).toContainText('Relatórios: Todas as atividades')
      await expect(main.getByText('Na Entrada E56', { exact: true })).toBeVisible()
      // The day as the original: the month first, then the weekday.
      const day = await main.getByRole('heading', { level: 2 }).first().textContent()
      expect(day).toMatch(/^[a-zç]{3} \d{1,2} · [A-ZÇ][a-zçá-]+/)

      // The project chip: a menu; the project with no events leaves the list empty.
      await main.getByRole('button', { name: 'Projeto: Todos os projetos' }).click()
      await page.getByRole('option', { name: 'Projeto E56' }).click()
      await expect(main.getByRole('button', { name: 'Projeto: Projeto E56' })).toBeVisible()
      await expect(main.getByText('Na Entrada E56', { exact: true })).toHaveCount(0)
      await main.getByRole('button', { name: 'Projeto: Projeto E56' }).click()
      await page.getByRole('option', { name: 'Entrada' }).click()
      await expect(main.getByText('Na Entrada E56', { exact: true })).toBeVisible()

      // The date chip: a menu with the ranges.
      await main.getByRole('button', { name: 'Data: Qualquer data' }).click()
      await page.getByRole('radio', { name: 'Hoje', exact: true }).click()
      await expect(main.getByRole('button', { name: 'Data: Hoje' })).toBeVisible()
      await expect(main.getByText('Na Entrada E56', { exact: true })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('menus como no original: projeto acima, copiar links, aplicar template, hora "dez 7 2026 10:30" nos Relatórios (E58)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      const clipboard = (): Promise<string> => app.evaluate(({ clipboard }) => clipboard.readText())
      await createProject(page, 'Alfa E58')
      await createProject(page, 'Gama E58')
      await page.getByRole('button', { name: 'Gama E58', exact: true }).click()
      const main = page.getByRole('main')
      const openMenu = async (): Promise<void> => {
        await main.getByRole('button', { name: 'Ações do projeto', exact: true }).click()
      }

      // From the sidebar (right click, E83), the original's menu starts with add above/below.
      await page.getByRole('complementary').getByRole('button', { name: 'Gama E58', exact: true }).click({ button: 'right' })
      const items = await page.getByRole('menu').first().getByRole('menuitem').allTextContents()
      expect(items.slice(0, 5)).toEqual([
        'Adicionar projeto acima',
        'Adicionar projeto abaixo',
        'Editar',
        'Adicionar aos favoritos',
        'Adicionar seçãoS'
      ])
      expect(items.indexOf('Salvar como modelo')).toBeLessThan(items.indexOf('Aplicar um modelo'))
      expect(items.indexOf('Aplicar um modelo')).toBeLessThan(items.indexOf('Visualizar atividade'))

      // "Adicionar projeto acima" puts the new one between Alfa and Gama.
      await page.getByRole('menuitem', { name: 'Adicionar projeto acima' }).click()
      const dialog = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: 'Criar projeto' }) })
      await dialog.getByLabel('Nome').fill('Beta E58')
      await dialog.getByRole('button', { name: 'Criar projeto' }).click()
      await expect(dialog).toBeHidden()
      await expect(page.getByText('Beta E58', { exact: true })).toBeVisible()
      const rows = await page.getByRole('complementary').locator('[data-depth]').allTextContents()
      const names = rows.map((text) => /(Alfa|Beta|Gama) E58/.exec(text)?.[0]).filter(Boolean)
      expect(names).toEqual(['Alfa E58', 'Beta E58', 'Gama E58'])

      await openMenu()
      await page.getByRole('menuitem', { name: 'Copiar link para o projeto' }).click()
      await expect.poll(clipboard).toMatch(/^reado:\/\/project\/[\w-]+$/)

      // No saved template yet: the submenu says how to make one.
      await openMenu()
      await page.getByRole('menuitem', { name: 'Aplicar um modelo' }).click()
      await expect(page.getByRole('menuitem', { name: /Nenhum template salvo/ })).toBeVisible()
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')

      // Reports: "···" copies the link; times read as the original's.
      await addTask(page, 'Evento E58')
      await page.getByRole('navigation').getByRole('button', { name: 'Relatórios', exact: true }).click()
      await main.getByRole('button', { name: 'Mais ações', exact: true }).click()
      await page.getByRole('menuitem', { name: 'Copiar link' }).click()
      await expect.poll(clipboard).toBe('reado://activity')
      const time = await main.locator('time').first().textContent()
      expect(time).toMatch(/^[a-zç]{3} \d{1,2} \d{4} \d{2}:\d{2}$/)
    } finally {
      await closeApp(handle)
    }
  })

  test('atalhos do original sem tarefa em foco e no Em breve em lista (E104)', async () => {
    const profile = createProfile()
    const backup = new BackupBuilder()
      .setting('language', 'pt-BR')
      .project('p104', 'Projeto E104')
      .task('a104', 'Primeira E104', { project_id: 'p104', due_date: todayInAppZone() })
      .task('b104', 'Última E104', { project_id: 'p104' })
      .project('tree104', 'Árvore E104')
      .task('parent104', 'Pai E104', { project_id: 'tree104' })
      .task('child104', 'Filha E104', { project_id: 'tree104', parent_id: 'parent104', due_date: todayInAppZone() })
      .project('long104', 'Longo E104')
    for (let i = 1; i <= 201; i += 1) {
      backup.task(`fim104-${i}`, `Linha ${i}`, {
        project_id: 'long104',
        due_date: i === 201 ? todayInAppZone() : null
      })
    }
    const file = path.join(profile, 'atalhos.json')
    writeFileSync(file, backup.toJSON(), 'utf8')
    runBackupImport(profile, file)
    const handle = await launchApp(profile, { env: { READO_LANGUAGE: '' } })
    try {
      const { page, app } = handle
      const sidebar = page.getByRole('complementary')
      const main = page.getByRole('main')
      const clipboard = () => app.evaluate(({ clipboard }) => clipboard.readText())
      const copy = async (target: string): Promise<void> => {
        await page.keyboard.press('Control+Shift+c')
        await expect.poll(clipboard).toBe(`reado://${target}`)
      }
      const comments = async (name: string): Promise<void> => {
        await page.keyboard.press('c')
        const dialog = page.getByRole('dialog', { name: `Comentários de ${name}` })
        await expect(dialog).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(dialog).toBeHidden()
      }

      await sidebar.getByRole('button', { name: /^Projeto E104/ }).click()
      await comments('Projeto E104')
      await main.getByRole('button', { name: 'Ações do projeto' }).click()
      await expect(page.getByRole('menuitem', { name: /Copiar link para o projeto/ })).toContainText('⇧ Ctrl C')
      await expect(page.getByRole('menuitem', { name: /Comentários/ })).toHaveAccessibleName('Comentários C')
      await page.keyboard.press('Escape')
      await copy('project/p104')
      await expectToast(page, 'Link copiado')
      await sidebar.getByRole('button', { name: /^Entrada/ }).click()
      await comments('Entrada')
      await sidebar.getByRole('button', { name: /^Hoje/ }).click()
      await page.keyboard.press('c')
      await copy('today')
      await expect(page.getByRole('dialog')).toHaveCount(0)

      const menu = await openTaskMenu(page, 'Primeira E104')
      await menu.getByRole('menuitem', { name: 'Ir para projeto' }).click()
      const rows = main.locator('[data-row-focus]')
      await expect(rows).toHaveCount(2)
      await expect(rows.first()).toBeFocused()
      await page.keyboard.press('Control+End')
      await expect(rows.last()).toBeFocused()
      await page.keyboard.press('Control+Home')
      await expect(rows.first()).toBeFocused()
      await copy('task/a104')

      // A focused task must not dispatch the view shortcuts on other layouts.
      for (const layout of ['Painel', 'Tabela', 'Calendário'] as const) {
        await setLayout(page, layout)
        const target = layout === 'Painel'
          ? main.getByRole('article', { name: 'Primeira E104' })
          : layout === 'Tabela'
            ? main.getByRole('button', { name: 'Primeira E104', exact: true })
            : main.getByRole('button', { name: /Primeira E104/ }).first()
        await target.focus()
        await expect(target).toBeFocused()
        await page.keyboard.press('Control+Shift+c')
        await page.keyboard.press('c')
        if (layout !== 'Calendário') {
          const taskDialog = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
          await expect(taskDialog.getByRole('textbox', { name: 'Adicionar comentário' })).toBeFocused()
          await expect(page.getByRole('dialog', { name: /Comentários de/ })).toHaveCount(0)
          await page.keyboard.press('Escape')
          await page.keyboard.press('Escape')
        }
        await expect(page.getByRole('dialog')).toHaveCount(0)
        expect(await clipboard()).toBe('reado://task/a104')
      }

      await sidebar.getByRole('button', { name: /^Em breve/ }).click()
      const strip = main.getByRole('grid', { name: 'Dias da semana' })
      const today = strip.locator('[aria-current="date"]')
      const previous = main.getByRole('button', { name: 'Semana anterior' })
      await expect(today).toHaveCount(1)
      const firstWeek = await strip.textContent()
      await page.keyboard.press('Shift+ArrowRight')
      await expect(previous).toBeEnabled()
      await expect(today).toHaveCount(0)
      const todayGroup = main.locator('[data-group="today"]')
      await strip.getByRole('button').last().click()
      await expect(todayGroup).not.toBeInViewport()
      await page.keyboard.press('t')
      await expect(todayGroup).toBeInViewport()
      await expect(today).toHaveCount(1)
      await page.keyboard.press('Shift+ArrowRight')
      await expect(previous).toBeEnabled()
      await page.keyboard.press('Alt+Shift+Y')
      await expect(previous).toBeDisabled()
      await page.keyboard.press('Shift+ArrowRight')
      await expect(previous).toBeEnabled()
      await page.keyboard.press('Shift+ArrowLeft')
      await expect(previous).toBeDisabled()
      await page.keyboard.press('Shift+ArrowLeft')
      await expect(strip).toHaveText(firstWeek ?? '')
      await page.keyboard.press('Shift+ArrowRight')
      await expect(previous).toBeEnabled()

      await page.keyboard.press('g')
      await page.keyboard.press('a')
      await expect(main.getByRole('heading', { level: 1 })).toContainText('Relatórios')
      await copy('activity')
      await main.getByRole('button', { name: 'Projeto: Todos os projetos' }).click()
      await page.getByRole('option', { name: 'Projeto E104' }).click()
      await copy('activity/p104')
      await main.getByRole('button', { name: 'Projeto: Projeto E104' }).click()
      await page.getByRole('option', { name: 'Todos os projetos' }).click()
      await copy('activity')
      await page.keyboard.press('?')
      const help = page.getByRole('dialog', { name: 'Atalhos de teclado' })
      for (const text of ['Imprimir a visão', 'Aumentar zoom', 'Diminuir zoom', 'Tamanho original', 'Manter no topo', 'Ir para Relatórios']) {
        await expect(help.getByText(text, { exact: true })).toBeVisible()
      }
      await page.keyboard.press('Escape')

      // From Reports, this request mounts the project and opens its menu at once.
      await sidebar.getByRole('button', { name: /^Projeto E104/ }).hover()
      await sidebar.getByRole('button', { name: 'Mais ações de Projeto E104' }).click()
      const projectMenu = page.getByRole('menu', { name: 'Ações do projeto' })
      const beside = projectMenu.getByRole('menuitem', { name: 'Adicionar projeto acima' })
      await expect(beside).toBeVisible()
      await main.getByRole('button', { name: 'Ações do projeto' }).click()
      await expect(projectMenu).toBeHidden()
      await page.keyboard.press('w')
      await expect(projectMenu).toBeVisible()
      await expect(beside).toHaveCount(0)
      await page.keyboard.press('Escape')

      // The last task is past the first 200 rows, even after the initial slices.
      const first = main.locator('[data-task-id="fim104-1"] [data-row-focus]')
      const last = main.locator('[data-task-id="fim104-201"] [data-row-focus]')
      await sidebar.getByRole('button', { name: /^Longo E104/ }).click()
      await first.focus()
      await page.keyboard.press('Control+End')
      await expect(last).toBeFocused()
      await expect(last).toBeInViewport()
      await page.keyboard.press('Control+Home')
      await expect(first).toBeFocused()
      await sidebar.getByRole('button', { name: /^Hoje/ }).click()
      await (await openTaskMenu(page, 'Linha 201')).getByRole('menuitem', { name: 'Ir para projeto' }).click()
      await expect(last).toBeFocused()
      await expect(last).toBeInViewport()

      await sidebar.getByRole('button', { name: /^Árvore E104/ }).click()
      const child = main.locator('[data-task-id="child104"] [data-row-focus]')
      await main.getByRole('button', { name: 'Recolher subtarefas' }).click()
      await expect(child).toHaveCount(0)
      const jumpToChild = async (): Promise<void> => {
        await sidebar.getByRole('button', { name: /^Hoje/ }).click()
        await (await openTaskMenu(page, 'Filha E104')).getByRole('menuitem', { name: 'Ir para projeto' }).click()
        await expect(main.getByRole('heading', { level: 1 })).toContainText('Árvore E104')
      }
      await jumpToChild()
      await expect(child).toBeFocused()

      // Keep the user's filter and discard an unreachable focus request.
      const display = page.getByRole('button', { name: /^Mostrar(: \d+)?$/ })
      await display.click()
      const options = page.getByRole('dialog', { name: 'Opções de visão' })
      await chooseDisplayOption(options, 'Data', 'Sem vencimento')
      await expect(child).toHaveCount(0)
      await page.keyboard.press('Escape')
      await jumpToChild()
      await expect(child).toHaveCount(0)
      await display.click()
      await main.evaluate((root) => {
        root.addEventListener('focusin', (event) => {
          if ((event.target as Element).closest('[data-task-id="child104"]')) root.dataset.focusedChild = 'yes'
        })
      })
      await options.getByRole('button', { name: 'Redefinir tudo' }).click()
      await expect(child).toBeVisible()
      await expect(main).not.toHaveAttribute('data-focused-child', 'yes')
      await page.keyboard.press('Escape')

      // A language change must not repeat the last shortcut.
      await sidebar.getByRole('button', { name: /^Entrada/ }).click()
      await comments('Entrada')
      const preferences = await openPreferences(page)
      await preferences.getByRole('combobox', { name: 'Idioma' }).selectOption('en')
      await expect(page.locator('html')).toHaveAttribute('lang', 'en')
      await expect(page.getByRole('combobox', { name: 'Language' })).toBeVisible()
      await expect(page.getByRole('dialog')).toHaveCount(1)
    } finally {
      await closeApp(handle)
    }
  })

  test('Em breve como no original: mês, ‹ Hoje › e a faixa da semana, sem a linha de contagem (E59)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Daqui a duas semanas E59 em 15 dias')
      await page.waitForTimeout(300)
      await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).press('Enter')
      await expect(quickAdd).toBeHidden()
      await page.getByRole('navigation').getByRole('button', { name: /^Em breve/ }).click()
      const main = page.getByRole('main')
      await expect(main.getByText(/^\d+ tarefas?$/)).toHaveCount(0)

      const strip = main.getByRole('grid', { name: 'Dias da semana' })
      await expect(strip.getByRole('button')).toHaveCount(7)
      const today = strip.locator('[aria-current="date"]')
      await expect(today).toHaveCount(1)
      const week = main.getByRole('group', { name: 'Navegar pelas semanas' })
      await expect(week.getByRole('button', { name: 'Semana anterior' })).toBeDisabled()

      // Two weeks ahead: the strip moves; choosing its last day scrolls there.
      await week.getByRole('button', { name: 'Próxima semana' }).click()
      await week.getByRole('button', { name: 'Próxima semana' }).click()
      await expect(strip.locator('[aria-current="date"]')).toHaveCount(0)
      await expect(week.getByRole('button', { name: 'Semana anterior' })).toBeEnabled()
      await strip.getByRole('button').last().click()
      const last = await strip.getByRole('button').last().textContent()
      const dayNumber = (last ?? '').replace(/\D/g, '')
      await expect(main.locator('[data-group]').filter({ hasText: new RegExp(`^\\S+ ${dayNumber}(?: \\d{4})? ·`) }).first()).toBeInViewport()

      // "Hoje" comes back to this week; the month opens a calendar.
      await week.getByRole('button', { name: 'Hoje' }).click()
      await expect(strip.locator('[aria-current="date"]')).toHaveCount(1)
      await main.getByRole('button', { name: /^\p{Lu}\p{Ll}+ \d{4}$/u }).click()
      const picker = page.getByRole('dialog', { name: 'Ir para um dia' })
      const months = picker.locator('[data-picker-months]')
      await expect(months).toBeVisible()
      await picker.getByRole('button', { name: 'Próximo mês' }).click()
      // The last day of next month is never in this week (its first day can be).
      await months.locator('[data-month]').nth(1).getByRole('button').last().click()
      await expect(picker).toBeHidden()
      await expect(strip.locator('[aria-current="date"]')).toHaveCount(0)

      // Filtros e Etiquetas: "···" copies the view's link, as the original.
      await page.keyboard.press('Escape')
      await page.getByRole('navigation').getByRole('button', { name: 'Filtros e Etiquetas', exact: true }).click()
      await main.getByRole('button', { name: 'Mais ações', exact: true }).click()
      await page.getByRole('menuitem', { name: 'Copiar link' }).click()
      await expect.poll(() => handle.app.evaluate(({ clipboard }) => clipboard.readText())).toBe('reado://filters-labels')
    } finally {
      await closeApp(handle)
    }
  })

  test('anexos e subtarefas abrem como no original: visualizador no app, chip da tarefa pai, concluídas por último (E60)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      const imagePath = path.join(handle.profile, 'quadro-e60.png')
      writeFileSync(
        imagePath,
        Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACgAAAAUCAIAAABwJOjsAAAAJElEQVR4nGO442M3IIhh1OJRi0ctHrV41OJRi0ctHrV45FgMAAS5Xv3uDQRIAAAAAElFTkSuQmCC', 'base64')
      )
      const textPath = path.join(handle.profile, 'nota-e60.txt')
      writeFileSync(textPath, 'Linha um do anexo E60')
      await app.evaluate(({ dialog }, targets) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: targets })
      }, [imagePath, textPath])

      await addTask(page, 'Pai E60')
      const panel = await openPanel(page, 'Pai E60')
      // No subtasks yet: no "Subtarefas" title, just the add button (as the original).
      await expect(panel.getByRole('button', { name: 'Subtarefas' })).toHaveCount(0)
      for (const name of ['Filha aberta E60', 'Filha feita E60']) {
        await panel.getByRole('button', { name: 'Adicionar subtarefa' }).click()
        await panel.getByRole('textbox', { name: /Nova tarefa|subtarefa/ }).fill(name)
        await page.keyboard.press('Enter')
        await expectSavedSubtask(panel, name)
      }
      await panel.locator('[data-task-id]').filter({ hasText: 'Filha feita E60' }).getByRole('button', { name: 'Concluir tarefa' }).click()
      await expect(panel.getByText('1/2', { exact: true })).toBeVisible()
      // The done one comes after "Adicionar subtarefa"; "Ocultar concluídos" hides it.
      const order = await panel.locator('[data-task-id], button:has-text("Adicionar subtarefa")').allTextContents()
      expect(order.findIndex((text) => text.includes('Adicionar subtarefa'))).toBeLessThan(
        order.findIndex((text) => text.includes('Filha feita E60'))
      )
      await panel.getByRole('button', { name: 'Ocultar concluídos' }).click()
      await expect(panel.getByText('Filha feita E60', { exact: true })).toHaveCount(0)
      await panel.getByRole('button', { name: 'Mostrar concluídos' }).click()

      // A subtask opens in the same panel, with its parent on top.
      await panel.getByText('Filha aberta E60', { exact: true }).click()
      await expect(panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveJSProperty('textContent', 'Filha aberta E60')
      await panel.getByTitle('Abrir a tarefa pai').click()
      await expect(panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveJSProperty('textContent', 'Pai E60')

      // Attachments open inside the app: the image whole, the text read.
      await panel.getByRole('button', { name: 'Anexar arquivo' }).click()
      await panel.getByRole('textbox', { name: 'Adicionar comentário' }).fill('Com anexos E60')
      await panel.getByRole('button', { name: 'Comentar', exact: true }).click()
      await panel.getByRole('button', { name: 'Abrir o anexo quadro-e60.png' }).click()
      const viewer = page.getByRole('dialog', { name: 'quadro-e60.png' })
      await expect(viewer.getByRole('img', { name: 'quadro-e60.png' })).toBeVisible()
      await viewer.getByRole('button', { name: 'Mais ações do anexo' }).click()
      await expect(page.getByRole('menuitem', { name: 'Baixar imagem' })).toBeVisible()
      await expect(page.getByRole('menuitem', { name: 'Abrir no aplicativo padrão' })).toBeVisible()
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
      await expect(viewer).toBeHidden()
      // Esc closed only the viewer; the panel stays.
      await expect(panel).toBeVisible()
      await panel.getByText('nota-e60.txt', { exact: true }).click()
      const textViewer = page.getByRole('dialog', { name: 'nota-e60.txt' })
      await expect(textViewer.getByText('Linha um do anexo E60')).toBeVisible()
      await textViewer.getByRole('button', { name: 'Fechar o anexo' }).click()
      await expect(textViewer).toBeHidden()
    } finally {
      await closeApp(handle)
    }
  })

  test('coluna direita do painel como no original: valor ou "+", projeto, prioridade e etiquetas em popovers (E61)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await showSidebarFiltersLabels(page)
      await createProject(page, 'Destino E61')
      await createLabel(page, 'casa-e61')
      await addTask(page, 'Campos E61')
      const panel = await openPanel(page, 'Campos E61')
      // Empty fields are the label with "+"; no select boxes left.
      await expect(panel.getByRole('button', { name: 'Prazo: Sem prazo' })).toHaveText('Prazo')
      for (const name of ['Etiquetas', 'Lembretes']) {
        await expect(panel.getByRole('button', { name, exact: true })).toBeVisible()
      }
      await expect(panel.getByRole('button', { name: /^Data:/ })).toHaveText('Data')
      await expect(panel.locator('aside select')).toHaveCount(0)

      // Project: the search popover, as the original.
      await panel.getByRole('button', { name: 'Projeto: Entrada' }).click()
      await page.getByRole('combobox', { name: 'Digite o nome de um projeto' }).fill('Destino')
      await page.keyboard.press('Enter')
      await expect(panel.getByRole('button', { name: 'Projeto: Destino E61' })).toBeVisible()

      // Priority: a list with the four flags.
      await panel.getByRole('button', { name: 'Prioridade: P4' }).click()
      await page.getByRole('option', { name: 'Prioridade 1' }).click()
      await expect(panel.getByRole('button', { name: 'Prioridade: P1' })).toBeVisible()

      // Labels: tick one in the list.
      await panel.getByRole('button', { name: 'Etiquetas', exact: true }).click()
      await page.getByRole('option', { name: 'casa-e61' }).click()
      await page.keyboard.press('Escape')
      await expect(panel.getByRole('button', { name: 'Remover etiqueta casa-e61' })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('linhas e comentar como no original: prioridade na cor do círculo, ações ao passar o mouse, pílula "Comentar" (E63)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Urgente E63 p1')
      await quickAdd.getByRole('button', { name: 'Adicionar tarefa' }).click()
      await expect(quickAdd).toBeHidden()
      const row = page.locator('[data-task-id]').filter({ hasText: 'Urgente E63' })
      // The priority is the circle's color; still said to screen readers.
      await expect(row.getByRole('button', { name: 'Concluir tarefa' })).toHaveAttribute('data-priority', '1')
      await expect(row.getByRole('img', { name: 'Prioridade 1' })).toHaveCount(1)

      // On hover: edit, date, comment.
      await row.hover()
      await row.getByRole('button', { name: 'Comentários da tarefa' }).click()
      const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
      // "c" / the comment action opens the box straight away.
      await expect(panel.getByRole('textbox', { name: 'Adicionar comentário' })).toBeFocused()
      await panel.getByRole('button', { name: 'Cancelar', exact: true }).click()
      await expect(panel.getByRole('textbox', { name: 'Adicionar comentário' })).toHaveCount(0)
      // Closed, it is the "Comentar" pill.
      await panel.getByRole('button', { name: 'Comentar', exact: true }).click()
      await panel.getByRole('textbox', { name: 'Adicionar comentário' }).fill('Primeiro E63')
      await panel.getByRole('button', { name: 'Comentar', exact: true }).click()
      await expect(panel.getByText('Primeiro E63', { exact: true })).toBeVisible()
      await expect(panel.getByRole('textbox', { name: 'Adicionar comentário' })).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(panel.getByRole('button', { name: 'Comentar', exact: true })).toBeFocused({ timeout: 1400 })
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()

      await row.hover()
      await row.getByRole('button', { name: 'Agendar' }).click()
      await expect(page.getByRole('dialog', { name: 'Escolher data' })).toBeVisible()
      await page.keyboard.press('Escape')
      await row.hover()
      await row.getByRole('button', { name: 'Editar tarefa' }).click()
      await expect(panel).toBeHidden()
      const editor = page.getByRole('form', { name: 'Editar tarefa' })
      await expect(editor.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toBeFocused()
    } finally {
      await closeApp(handle)
    }
  })

  test('rodada de comparação: lista vazia, busca e menu da tarefa como no original (E64)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await showExtraControls(page)
      // An empty view: only its red "Adicionar tarefa" button, no extra row.
      await page.getByRole('navigation').getByRole('button', { name: /^Hoje/ }).click()
      await expect(page.getByRole('main').getByRole('button', { name: 'Adicionar tarefa', exact: true })).toHaveCount(2)

      // Search: "Procurar…", navigation first, shortcuts as "G depois I".
      await page.getByRole('navigation').getByRole('button', { name: 'Buscar' }).click()
      const search = page.getByRole('dialog', { name: 'Buscar' })
      await expect(search.getByPlaceholder('Procurar ou digitar um comando…')).toBeVisible()
      await expect(search.getByText('Navegação', { exact: true })).toBeVisible()
      await expect(search.getByText('G depois I', { exact: true })).toBeVisible()
      await page.keyboard.press('Escape')

      // The task menu in the original's order, with the date and priority rows.
      await addTask(page, 'Menu E64')
      const menu = await openTaskMenu(page, 'Menu E64')
      const names = await menu.getByRole('menuitem').evaluateAll((items) =>
        items.map((item) => item.getAttribute('aria-label') ?? item.textContent?.trim() ?? '')
      )
      expect(names.slice(0, 2).map((name) => name.replace(/Ctrl E$/, ''))).toEqual(['Editar', 'Ir para projeto'])
      expect(names.some((name) => name.startsWith('Amanhã'))).toBe(true)
      await menu.getByRole('menuitem', { name: 'Prioridade 1' }).click()
      await expect(page.locator('[data-task-id]').filter({ hasText: 'Menu E64' }).getByRole('button', { name: 'Concluir tarefa' })).toHaveAttribute('data-priority', '1')
      const again = await openTaskMenu(page, 'Menu E64')
      await again.getByRole('menuitem', { name: 'Conteúdo' }).click()
      await expect(page.getByRole('menu', { name: 'Conteúdo' }).getByRole('menuitem', { name: 'Copiar link' })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('Em breve contínuo como no original: dias sem fim, faixa fixa que acompanha a rolagem (E65)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.getByRole('navigation').getByRole('button', { name: /^Em breve/ }).click()
      const main = page.getByRole('main')
      const strip = main.getByRole('grid', { name: 'Dias da semana' })
      const before = await page.locator('[data-group]').count()
      await page.mouse.move(800, 500)
      for (let i = 0; i < 6; i += 1) {
        await page.mouse.wheel(0, 1200)
        await page.waitForTimeout(150)
      }
      // More days loaded, and the strip still in view (sticky).
      await expect.poll(() => page.locator('[data-group]').count()).toBeGreaterThan(before)
      await expect(strip).toBeInViewport()
      // E67: the title, small, in the top bar, with the month under it.
      await expect(page.locator('header [class*="compactTitle"]').first()).toContainText('Em breve')
      // The badge follows the day at the top of the list, not today.
      await expect(strip.locator('[data-selected]')).toHaveCount(1)
      await expect(strip.locator('[aria-current="date"]')).toHaveCount(0)
      // "Hoje" goes back to the top.
      await main.getByRole('group', { name: 'Navegar pelas semanas' }).getByRole('button', { name: 'Hoje' }).click()
      await expect(strip.locator('[aria-current="date"]')).toHaveCount(1)
      await expect(main.locator('[data-group="today"]')).toBeInViewport()
    } finally {
      await closeApp(handle)
    }
  })

  test('topo da barra lateral como no original: botão com nome e o menu do perfil (E66)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const sidebar = page.getByRole('complementary')
      const top = sidebar.getByRole('button', { name: /ReaDo/ }).first()
      await top.click()
      const menu = page.getByRole('menu', { name: 'ReaDo' })
      const items = await menu.getByRole('menuitem').allTextContents()
      expect(items[0]).toMatch(/^ReaDo · 0\/5 tarefas/)
      await expect(menu.getByRole('menuitem', { name: /Configurações/ })).toContainText('O depois S')
      await expect(menu.getByRole('menuitem', { name: /Relatórios/ })).toContainText('G depois A')
      for (const name of ['Configurações', 'Usar tema escuro', 'Paleta de comandos', 'Relatórios', 'Imprimir', 'Novidades']) {
        expect(items.some((item) => item.startsWith(name))).toBe(true)
      }
      await expect(menu.getByRole('menuitem', { name: /^ReaDo \d/ })).toHaveAttribute('aria-disabled', 'true')
      await page.getByRole('menuitem', { name: 'Relatórios' }).click()
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toContainText('Relatórios')

      // The name comes from the preferences.
      const preferences = await openPreferences(page, 'Geral')
      await preferences.getByRole('textbox', { name: 'Nome no topo da barra lateral' }).fill('Casa')
      await page.keyboard.press('Escape')
      await expect(sidebar.getByRole('button', { name: 'Casa' })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('editar comentário: a lixeira tira um anexo, "Atualizar" grava e o desfazer devolve (E68)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      const filePath = path.join(handle.profile, 'remover-e68.txt')
      writeFileSync(filePath, 'anexo para remover')
      await app.evaluate(({ dialog }, target) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [target] })
      }, filePath)
      await addTask(page, 'Tarefa E68')
      const panel = await openPanel(page, 'Tarefa E68')
      await panel.getByRole('button', { name: 'Anexar arquivo' }).click()
      await panel.getByRole('textbox', { name: 'Adicionar comentário' }).fill('Com anexo E68')
      await panel.getByRole('button', { name: 'Comentar', exact: true }).click()
      await expect(panel.getByText('remover-e68.txt', { exact: true })).toBeVisible()

      await panel.locator('article').first().hover()
      await panel.getByRole('button', { name: 'Mais ações do comentário' }).click()
      await page.getByRole('menuitem', { name: 'Editar comentário' }).click()
      await panel.getByRole('button', { name: 'Remover remover-e68.txt' }).click()
      await panel.getByRole('button', { name: 'Atualizar' }).click()
      await expect(panel.getByText('Com anexo E68', { exact: true })).toBeVisible()
      await expect(panel.getByText('remover-e68.txt', { exact: true })).toHaveCount(0)

      // Undo (Ctrl+Z with the panel closed) brings the attachment back.
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()
      await page.keyboard.press('Control+z')
      const reopened = await openPanel(page, 'Tarefa E68')
      await expect(reopened.getByText('remover-e68.txt', { exact: true })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('rodada de comparação 2: "Configurações" e Produtividade em modal sobre a visão (E69)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const preferences = await openPreferences(page)
      await expect(preferences).toBeVisible()
      await page.keyboard.press('Escape')

      // Productivity opens over the current view, which stays below it.
      await page.getByRole('navigation').getByRole('button', { name: /^Hoje/ }).click()
      await page.getByRole('complementary').getByRole('button', { name: /ReaDo/ }).first().click()
      await page.getByRole('menuitem', { name: /tarefas/ }).click()
      const dialog = page.getByRole('dialog', { name: 'Produtividade' })
      await expect(dialog.getByRole('tab', { name: 'Diário' })).toBeVisible()
      await dialog.getByRole('button', { name: 'Fechar a produtividade' }).click()
      await expect(dialog).toBeHidden()
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toContainText('Hoje')
    } finally {
      await closeApp(handle)
    }
  })

  test('abrir em nova janela, como no original: a tarefa noutra janela, e o que muda lá aparece aqui (E70)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      await addTask(page, 'Janela E70')
      const menu = await openTaskMenu(page, 'Janela E70')
      const opened = app.waitForEvent('window')
      await menu.getByRole('menuitem', { name: 'Abrir em nova janela' }).click()
      const second = await opened
      await second.waitForLoadState('domcontentloaded')
      const panel = second.getByRole('dialog', { name: 'Detalhes da tarefa' })
      await expect(panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveJSProperty('textContent', 'Janela E70')

      // Completing it in the second window updates the first one.
      await panel.getByRole('button', { name: 'Concluir tarefa' }).first().click()
      await expect(page.getByText('Janela E70', { exact: true })).toHaveCount(0)
      await second.close()

      // Ctrl+Shift+N opens the current view in another window.
      await page.getByRole('navigation').getByRole('button', { name: /^Hoje/ }).click()
      const third = app.waitForEvent('window')
      await page.keyboard.press('Control+Shift+N')
      const window3 = await third
      await expect(window3.getByRole('main').getByRole('heading', { level: 1 })).toContainText('Hoje')
      await window3.close()
    } finally {
      await closeApp(handle)
    }
  })

  test('comentários de projeto, como no original: o balão no topo abre o modal, comentar e excluir (E71)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Projeto E71')
      await page.getByRole('button', { name: 'Projeto E71', exact: true }).click()
      await page.getByRole('main').getByRole('button', { name: 'Comentários', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: 'Comentários de Projeto E71' })
      await expect(dialog.getByText('Centralize as discussões sobre um projeto nos comentários.')).toBeVisible()
      await dialog.getByRole('textbox', { name: 'Comentário do projeto' }).fill('Plano do trimestre E71')
      await dialog.getByRole('button', { name: 'Comentar', exact: true }).click()
      // The contenteditable already contains this text during submission.
      const published = dialog.getByRole('listitem')
      await expect(published.getByText('Plano do trimestre E71')).toBeVisible()
      await expect(dialog.getByRole('textbox', { name: 'Comentário do projeto' })).toHaveText('')
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)

      // Kept: they come back when the modal opens again; and the Inbox has its own.
      await page.getByRole('main').getByRole('button', { name: 'Comentários', exact: true }).click()
      await expect(dialog.getByText('Plano do trimestre E71')).toBeVisible()
      // E72: editing, as in the task panel; and the activity inside the modal.
      await dialog.locator('li').first().hover()
      await dialog.getByRole('button', { name: 'Mais ações do comentário' }).click()
      await page.getByRole('menuitem', { name: 'Editar comentário' }).click()
      await dialog.getByRole('textbox', { name: 'Texto do comentário' }).fill('Plano revisto E71')
      await dialog.getByRole('button', { name: 'Atualizar' }).click()
      await expect(dialog.getByRole('textbox', { name: 'Texto do comentário' })).toHaveCount(0)
      await expect(published.getByText('Plano revisto E71')).toBeVisible()
      await dialog.getByRole('tab', { name: 'Atividade' }).click()
      await expect(dialog.getByText(/Você adicionou o projeto/)).toBeVisible()
      await dialog.getByRole('tab', { name: 'Comentários' }).click()
      await dialog.locator('li').first().hover()
      await dialog.getByRole('button', { name: 'Mais ações do comentário' }).click()
      await page.getByRole('menuitem', { name: 'Excluir comentário' }).click()
      await expect(dialog.getByText('Plano revisto E71')).toHaveCount(0)
      await page.keyboard.press('Escape')
      await page.getByRole('navigation').getByRole('button', { name: /^Entrada/ }).click()
      await page.getByRole('main').getByRole('button', { name: 'Comentários', exact: true }).click()
      await expect(page.getByRole('dialog', { name: 'Comentários de Entrada' })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('rodada de comparação 3: etiqueta sem "@", caminho de Filtros e Etiquetas e menu de contexto nas linhas (E74, E75, E78)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      await showSidebarFiltersLabels(page)
      await createLabel(page, 'ler E74')
      const nav = page.getByRole('navigation')
      await nav.getByRole('button', { name: 'Filtros e Etiquetas', exact: true }).click()
      const main = page.getByRole('main')
      await main.getByText('ler E74', { exact: true }).click()
      await expect(main.getByRole('heading', { level: 1, name: 'ler E74' })).toBeVisible()
      const path = main.getByRole('navigation', { name: 'Caminho do projeto' })
      await expect(path).toContainText('Filtros e Etiquetas')
      await path.getByRole('button', { name: 'Filtros e Etiquetas' }).click()

      // Right click on the row: the original's menu.
      await main.getByText('ler E74', { exact: true }).click({ button: 'right' })
      await page.getByRole('menuitem', { name: 'Adicionar aos favoritos' }).click()
      await expect(page.getByRole('complementary').getByText('Favoritos')).toBeVisible()
      await main.getByText('ler E74', { exact: true }).click({ button: 'right' })
      await page.getByRole('menuitem', { name: 'Copiar link para a etiqueta' }).click()
      await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toMatch(/^reado:\/\/label\/[\w-]+$/)

      // "Editar" in the row menu opens the label's edit dialog (E75).
      await main.getByText('ler E74', { exact: true }).click({ button: 'right' })
      await page.getByRole('menuitem', { name: 'Editar', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: 'Editar etiqueta' })
      await dialog.getByLabel('Nome').fill('ler E75')
      await dialog.getByRole('button', { name: 'Salvar' }).click()
      await expect(dialog).toHaveCount(0)
      await expect(main.getByText('ler E75', { exact: true })).toBeVisible()

      // "Adicionar etiqueta acima" puts the new label right before it (E78).
      await nav.getByRole('button', { name: /^Entrada/ }).click()
      await createLabel(page, 'zz E78')
      await nav.getByRole('button', { name: 'Filtros e Etiquetas', exact: true }).click()
      await main.getByText('zz E78', { exact: true }).click({ button: 'right' })
      await page.getByRole('menuitem', { name: 'Adicionar etiqueta acima' }).click()
      await main.getByPlaceholder('Nome da etiqueta').fill('meio E78')
      await main.getByPlaceholder('Nome da etiqueta').press('Enter')
      const labelRows = main.getByRole('region', { name: 'Etiquetas' }).getByRole('listitem')
      await expect(labelRows).toHaveText(['ler E75', 'meio E78', 'zz E78'])
    } finally {
      await closeApp(handle)
    }
  })

  test('descrição do filtro: "Adicionar uma descrição" sob o título, salva e fica (E77)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await showSidebarFiltersLabels(page)
      await page.getByRole('button', { name: 'Adicionar filtro' }).first().click()
      const dialog = page.getByRole('dialog', { name: 'Novo filtro' })
      await dialog.getByLabel('Nome').fill('Foco E77')
      await dialog.getByLabel('Consulta').fill('p1')
      await dialog.getByRole('button', { name: 'Criar filtro' }).click()
      await expect(dialog).toBeHidden()
      await page.getByRole('complementary').getByText('Foco E77', { exact: true }).click()
      const main = page.getByRole('main')
      await expect(main.getByRole('heading', { level: 1, name: 'Foco E77' })).toBeVisible()
      await main.getByRole('button', { name: 'Adicionar uma descrição' }).click()
      await main.getByRole('textbox', { name: 'Descrição do filtro' }).fill('Só o urgente')
      await main.getByRole('textbox', { name: 'Descrição do filtro' }).press('Control+Enter')
      await expect(main.getByRole('button', { name: 'Editar a descrição do filtro' })).toHaveText('Só o urgente')
    } finally {
      await closeApp(handle)
    }
  })

  test('barra lateral como no original: sem o grupo de filtros por padrão, "Meus projetos", "Ajuda e recursos" e sem contagem no projeto (E79)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const sidebar = page.getByRole('complementary')
      await expect(sidebar.getByRole('button', { name: 'Adicionar etiqueta', exact: true })).toHaveCount(0)
      await expect(sidebar.getByText('Meus projetos', { exact: true })).toBeVisible()

      await createProject(page, 'Projeto E79')
      await sidebar.getByText('Projeto E79', { exact: true }).click()
      await expect(page.getByRole('heading', { level: 1, name: 'Projeto E79' })).toBeVisible()
      // Measured on the original (E87): project names line up with the nav items.
      const navText = await sidebar.getByText('Buscar', { exact: true }).boundingBox()
      const projectText = await sidebar.getByText('Projeto E79', { exact: true }).boundingBox()
      expect(Math.round(projectText?.x ?? 0)).toBe(Math.round(navText?.x ?? -1))
      await addTask(page, 'Tarefa E79')
      await expect(page.getByRole('main').getByText(/^\d+ tarefas?$/)).toHaveCount(0)

      await sidebar.getByRole('button', { name: 'Ajuda e recursos' }).click()
      await page.getByRole('menuitem', { name: /Atalhos do teclado/ }).click()
      await expect(page.getByRole('dialog', { name: /Atalhos/ })).toBeVisible()
      await page.keyboard.press('Escape')

      await showSidebarFiltersLabels(page)
    } finally {
      await closeApp(handle)
    }
  })

  test('busca como no original: projeto à direita, descrição que bate em negrito e × para fechar; check nos relatórios (E80)', async () => {
    const profile = createProfile()
    const backup = new BackupBuilder()
      .project('e80-p', 'Trabalho E80', { color: 'green' })
      .task('e80-a', 'Planilha de horas', { project_id: 'e80-p', description: 'Fechar o mês de trabalhoE80.' })
    const backupPath = path.join(profile, 'e80-backup.json')
    writeFileSync(backupPath, backup.toJSON(), 'utf8')
    runBackupImport(profile, backupPath)
    const handle = await launchApp(profile)
    try {
      const { page } = handle
      await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Buscar/ }).click()
      const dialog = page.getByRole('dialog', { name: 'Buscar' })
      await page.keyboard.type('trabalhoE80')
      const row = dialog.getByRole('option', { name: /Planilha de horas/ })
      await expect(row).toContainText('/ Trabalho E80')
      await expect(row.locator('strong')).toHaveText('trabalhoE80')
      await dialog.getByRole('button', { name: 'Limpar a busca' }).click()
      await expect(dialog.getByRole('combobox')).toHaveValue('')
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()

      // Reports (E80): a completed task's chip starts with a check, as the original.
      await page.getByRole('complementary').getByText('Trabalho E80', { exact: true }).click()
      await page.getByRole('button', { name: 'Concluir tarefa' }).first().click()
      await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Relatórios/ }).click()
      await expect(page.locator('[data-activity="task:completed"] [data-done] svg')).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('tabela: menu da tarefa pelo clique direito e por Shift+F10 (E105)', async () => {
    const profile = createProfile()
    const backup = new BackupBuilder()
      .project('p105', 'Projeto E105')
      .section('s105', 'p105', 'Coluna A')
      .task('a105', 'A1', { project_id: 'p105', section_id: 's105' })
      .task('b105', 'A2', { project_id: 'p105', section_id: 's105', due_date: todayInAppZone() })
      .task('c105', 'A3', { project_id: 'p105', section_id: 's105', due_date: todayInAppZone(), is_recurring: 1, recurrence: 'FREQ=DAILY' })
      .section('s105b', 'p105', 'Outra')
      .task('d105', 'B1', { project_id: 'p105', section_id: 's105b', child_order: 20 })
    const file = path.join(profile, 'menus.json')
    writeFileSync(file, backup.toJSON(), 'utf8')
    runBackupImport(profile, file)
    const handle = await launchApp(profile)
    try {
      const { page, app } = handle
      const sidebar = page.getByRole('complementary')
      const main = page.getByRole('main')
      const menu = page.getByRole('menu', { name: 'Ações da tarefa' })
      const item = (name: string) => menu.getByRole('menuitem', { name })
      await sidebar.getByRole('button', { name: /^Projeto E105/ }).click()
      await setLayout(page, 'Tabela')
      const row = main.locator('tr[data-table-task="a105"]')
      const title = row.getByRole('button', { name: 'A1', exact: true })
      await row.getByRole('cell').last().click({ button: 'right' })
      await expect(menu).toBeVisible()
      await expect(item('Adiar')).toHaveCount(0)
      await expect(item('Sem data')).toHaveCount(0)
      await expect(item('Adicionar tarefa abaixo')).toHaveCount(0)
      await page.keyboard.press('Escape')
      await expect(title).toBeFocused()
      await page.keyboard.press('Shift+F10')
      await expect(item('Editar')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(title).toBeFocused()
      await page.keyboard.press('ContextMenu')
      await item('Conteúdo').click()
      const link = page.getByRole('menu', { name: 'Conteúdo' }).getByRole('menuitem', { name: /Copiar link/ })
      await expect(link).toContainText('⇧ Ctrl C')
      await link.click()
      await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toBe('reado://task/a105')
      await expect(title).toBeFocused()
      const dated = main.locator('tr[data-table-task="b105"]')
      await dated.getByRole('cell').nth(1).click({ button: 'right' })
      await expect(item('Sem data')).toBeVisible()
      await expect(item('Adiar')).toHaveCount(0)
      await page.keyboard.press('Escape')
      // On short windows the scrollbar must not push the sixth date icon down.
      await page.setViewportSize({ width: 680, height: 480 })
      await page.evaluate(() => new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      }))
      await main.locator('tr[data-table-task="c105"]').getByRole('button', { name: 'A3', exact: true }).press('Shift+F10')
      await expect(item('Concluir tarefa recorrente')).toBeVisible()
      await expect(item('Adiar')).toBeVisible()
      await expect(item('Sem data')).toHaveCount(0)
      await expect(item('Escolher data…')).toBeVisible()
      await expect.poll(async () => (await y(item('Escolher data…'))) === (await y(item('Hoje')))).toBe(true)
      await page.keyboard.press('Escape')
      await page.setViewportSize({ width: 1440, height: 900 })

      await setLayout(page, 'Painel')
      const column = main.getByRole('region', { name: 'Coluna A', exact: true })
      const card = column.getByRole('article', { name: 'A1', exact: true })
      const cards = column.getByRole('article')
      const quick = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const add = async (content: string): Promise<void> => {
        await quick.getByRole('textbox', { name: 'Adicionar tarefa' }).fill(content)
        await quick.getByRole('button', { name: 'Adicionar tarefa' }).click()
        await expect(quick).toBeHidden()
      }
      await card.click({ button: 'right' })
      await expect(menu).toBeVisible()
      await expect(menu.getByRole('menuitem').first()).toHaveAccessibleName('Adicionar tarefa acima')
      await expect(menu.getByRole('menuitem').nth(1)).toHaveAccessibleName('Adicionar tarefa abaixo')
      await item('Adicionar tarefa abaixo').click()
      await add('Entre os cartões')
      await expect(cards).toContainText(['A1', 'Entre os cartões', 'A2', 'A3'])
      await card.focus()
      await page.keyboard.press('Shift+F10')
      await item('Adicionar tarefa acima').click()
      await add('Antes dos cartões')
      await expect(cards).toContainText(['Antes dos cartões', 'A1', 'Entre os cartões', 'A2', 'A3'])
      await card.click({ button: 'right' })
      await item('Adicionar tarefa abaixo').click()
      await add('Na outra seção /Outra')
      await expect(main.getByRole('region', { name: 'Outra', exact: true }).getByRole('article')).toContainText(['B1', 'Na outra seção'])
      // "One per line" must insert the whole batch in this gap, in paste order.
      await card.click({ button: 'right' })
      await item('Adicionar tarefa abaixo').click()
      await app.evaluate(({ clipboard }) => clipboard.writeText('Colada um\nColada dois\nColada três'))
      await quick.getByRole('textbox', { name: 'Adicionar tarefa' }).press('Control+V')
      await page.getByRole('alertdialog', { name: 'Adicionar 3 tarefas?' }).getByRole('button', { name: 'Uma por linha' }).click()
      await expect(quick).toBeHidden()
      await expect(cards).toContainText(['A1', 'Colada um', 'Colada dois', 'Colada três', 'Entre os cartões', 'A2'])
      await page.keyboard.press('Control+z')
      await expect(cards).toHaveCount(5)

      // The calendar and boards grouped outside a project do not use sibling order.
      await setLayout(page, 'Calendário')
      await main.locator('[data-calendar-task="b105"]').first().click({ button: 'right' })
      await expect(menu).toBeVisible()
      await expect(item('Adicionar tarefa abaixo')).toHaveCount(0)
      await page.keyboard.press('Escape')
      await sidebar.getByRole('button', { name: /^Hoje/ }).click()
      await openTaskMenu(page, 'A2')
      await expect(item('Adicionar tarefa abaixo')).toHaveCount(0)
      await expect(item('Ir para projeto')).toContainText('⇧ G')
      await page.keyboard.press('Escape')
      await showExtraControls(page)
      await openTaskMenu(page, 'A2')
      await expect(item('Adicionar tarefa abaixo')).toBeVisible()
      await expect(item('Adiar')).toBeVisible()
      await page.keyboard.press('Escape')
      await setLayout(page, 'Painel')
      await main.getByRole('article', { name: 'A2', exact: true }).press('Shift+F10')
      await expect(menu).toBeVisible()
      await expect(item('Adicionar tarefa acima')).toHaveCount(0)
      await expect(item('Ir para projeto')).toBeVisible()
      await page.keyboard.press('Escape')
    } finally {
      await closeApp(handle)
    }
  })

  test('layout Tabela como no original: Tarefa, Data e Prazo, subtarefas recolhíveis e "Adicionar tarefa" (E80)', async () => {
    const profile = createProfile()
    const today = todayInAppZone()
    const backup = new BackupBuilder()
      .project('e80-t', 'Tabela E80')
      .task('e80-t1', 'Pai E80', { project_id: 'e80-t', due_date: today })
      .task('e80-t2', 'Filha E80', { project_id: 'e80-t', parent_id: 'e80-t1' })
    const backupPath = path.join(profile, 'e80t-backup.json')
    writeFileSync(backupPath, backup.toJSON(), 'utf8')
    runBackupImport(profile, backupPath)
    const handle = await launchApp(profile)
    try {
      const { page } = handle
      await page.getByRole('complementary').getByText('Tabela E80', { exact: true }).click()
      await setLayout(page, 'Tabela')
      const table = page.getByRole('table')
      // A layout other than the list counts, as the original's "Mostrar: 1".
      await expect(page.getByRole('main').getByRole('button', { name: /^Mostrar: 1/ })).toBeVisible()
      await expect(table.getByRole('columnheader')).toHaveText(['Tarefa', 'Data', 'Prazo'])
      await expect(table.getByRole('row', { name: /Pai E80/ })).toContainText('Hoje')
      const toggle = table.getByRole('button', { name: '0 de 1 subtarefas concluídas' })
      await expect(table.getByText('Filha E80', { exact: true })).toBeVisible()
      await toggle.click()
      await expect(table.getByText('Filha E80', { exact: true })).toBeHidden()
      await table.getByRole('button', { name: 'Adicionar tarefa' }).click()
      await expect(page.getByRole('dialog', { name: 'Adicionar tarefa' })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('linha de tarefa como no original: descrição, data com ícone, "feitas/total" e "Projeto / Seção" à direita (E81)', async () => {
    const profile = createProfile()
    const today = todayInAppZone()
    const backup = new BackupBuilder()
      .project('e81-p', 'Trabalho E81', { color: 'green' })
      .section('e81-s', 'e81-p', 'Começar')
      .task('e81-t', 'Conferir E81', { project_id: 'e81-p', section_id: 'e81-s', description: 'primeira linha\nsegunda', due_date: today })
      .task('e81-a', 'Feita E81', { project_id: 'e81-p', section_id: 'e81-s', parent_id: 'e81-t', is_completed: 1, completed_at: '2026-01-01T10:00:00.000Z' })
      .task('e81-b', 'Aberta E81', { project_id: 'e81-p', section_id: 'e81-s', parent_id: 'e81-t' })
    const backupPath = path.join(profile, 'e81-backup.json')
    writeFileSync(backupPath, backup.toJSON(), 'utf8')
    runBackupImport(profile, backupPath)
    const handle = await launchApp(profile)
    try {
      const { page } = handle
      await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Hoje/ }).click()
      const row = page.locator('[data-task-id="e81-t"]')
      await expect(row).toContainText('primeira linha')
      await expect(row).not.toContainText('segunda')
      await expect(row.getByLabel('1 de 2 subtarefas concluídas')).toHaveText('1/2')
      await expect(row).toContainText('Trabalho E81 / Começar')

      // Measured on the original (E86): the text 30 after the checkbox, the project at the right edge.
      const rowBox = await row.boundingBox()
      const checkBox = await row.getByRole('button', { name: 'Concluir tarefa' }).boundingBox()
      const titleBox = await row.getByText('Conferir E81', { exact: true }).boundingBox()
      const projectBox = await row.getByText('Trabalho E81 / Começar').boundingBox()
      expect(checkBox?.width).toBe(24)
      expect(Math.round((titleBox?.x ?? 0) - (checkBox?.x ?? 0))).toBe(30)
      expect(Math.round((rowBox?.x ?? 0) + (rowBox?.width ?? 0) - ((projectBox?.x ?? 0) + (projectBox?.width ?? 0)))).toBeLessThanOrEqual(24)
    } finally {
      await closeApp(handle)
    }
  })

  test('adição rápida realça as partes reconhecidas e o × do chip de data desfaz a data (E82)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.keyboard.press('q')
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      await dialog.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Ligar para Ana amanhã p1')
      await expect(dialog.locator('mark')).toHaveText(['amanhã p1'])
      await dialog.getByRole('button', { name: /Manter/ }).click()
      await expect(dialog.locator('mark')).toHaveText(['p1'])
    } finally {
      await closeApp(handle)
    }
  })

  test('configurações: fuso horário do sistema, só leitura, como no original (E102)', async () => {
    const handle = await launchApp(undefined, { env: { TZ: 'Asia/Tokyo' } })
    try {
      const { page } = handle
      const settings = await openPreferences(page, 'Geral')
      const zone = settings.getByRole('combobox', { name: 'Fuso horário', exact: true })
      await expect(zone).toBeDisabled()
      await expect(zone.getByRole('option')).toHaveText(['(GMT+0900) Tokyo'])
      await expect(zone).toHaveAttribute('title', 'Asia/Tokyo (UTC+09:00)')
      await expect(zone).toHaveAccessibleDescription('Segue o fuso do sistema')
      const heading = settings.getByRole('heading', { name: 'Data & Hora' })
      const timeFormat = settings.getByRole('combobox', { name: 'Formato da hora' })
      await expect(heading.locator('+ *').getByRole('combobox', { name: 'Fuso horário' })).toBeVisible()
      await expect(timeFormat).toBeVisible()
      expect(await y(zone)).toBeLessThan(await y(timeFormat))

      // Search also finds General by this setting, even from a different section.
      const nav = settings.getByRole('navigation', { name: 'Seções das preferências' })
      await nav.getByRole('button', { name: 'Tema', exact: true }).click()
      await expect(zone).toBeHidden()
      await nav.getByRole('combobox', { name: 'Buscar' }).fill('fuso horário')
      const match = nav.getByRole('option', { name: /Fuso horário.*Geral/i })
      await expect(match).toBeVisible()
      await match.click()
      await expect(zone).toBeInViewport()
      await expect(zone).toBeDisabled()
      await page.keyboard.press('Escape')
      await expect(settings).toBeHidden()
    } finally {
      await closeApp(handle)
    }
  })

  test('adição rápida personalizada: mover uma ação para a barra e vê-la no Q (E101)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const settings = await openPreferences(page, 'Adição rápida')
      const bar = settings.getByRole('list', { name: 'Barra', exact: true })
      const action = (name: string) => settings.getByRole('button', { name, exact: true })
      await expect(bar.getByRole('listitem')).toHaveText(['Projeto', 'Data', 'Prioridade', 'Anexo'])
      await expect(action('Mover para mais ações – Projeto')).toBeDisabled()
      // Keyboard focus stays on the moved row, even when its "up" button just became disabled.
      await action('Subir – Data').press('Enter')
      await expect(action('Descer – Data')).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(bar.getByRole('listitem')).toHaveText(['Projeto', 'Data', 'Prioridade', 'Anexo'])

      const grip = (label: string) => settings.getByRole('listitem').getByText(label, { exact: true })
      const dragOver = async (from: string, to: string) => {
        const target = await grip(to).boundingBox()
        if (!target) throw new Error('Ação sem posição')
        await grip(from).hover()
        await page.mouse.down()
        await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 18 })
        await expect(settings.locator('[data-dragging]')).toHaveText(from)
        await expect(settings.locator('[data-over]')).toHaveText(to)
      }
      await dragOver('Data', 'Anexo')
      await page.keyboard.press('Escape')
      await expect(bar.locator('[data-dragging]')).toHaveCount(0)
      await page.mouse.up()
      await expect(bar.getByRole('listitem')).toHaveText(['Projeto', 'Data', 'Prioridade', 'Anexo'])
      await dragOver('Projeto', 'Lembretes')
      await page.mouse.up()
      await expect(action('Mover para mais ações – Projeto')).toBeDisabled()
      await dragTo(page, grip('Data'), grip('Prioridade'))
      await expect(bar.getByRole('listitem')).toHaveText(['Projeto', 'Prioridade', 'Data', 'Anexo'])
      await dragTo(page, grip('Data'), grip('Lembretes'))
      await expect(bar.getByRole('listitem')).toHaveText(['Projeto', 'Prioridade', 'Anexo'])
      await dragTo(page, grip('Data'), grip('Prioridade'))
      await expect(bar.getByRole('listitem')).toHaveText(['Projeto', 'Data', 'Prioridade', 'Anexo'])

      // Priority is in the factory bar. Reminders is the first action outside it.
      await action('Mover para a barra – Lembretes').press('Enter')
      await expect(action('Mover para mais ações – Lembretes')).toBeFocused()
      await action('Subir – Lembretes').press('Enter')
      await expect(bar.getByRole('listitem')).toHaveText(['Projeto', 'Data', 'Prioridade', 'Lembretes', 'Anexo'])
      await page.keyboard.press('Escape')
      await expect(settings).toBeHidden()

      await page.keyboard.press('q')
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const field = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
      const shortcuts = dialog.getByRole('group', { name: 'Barra' })
      await expect(field).toBeFocused()
      await expect(field).toHaveJSProperty('textContent', '')
      await expect(shortcuts).toBeHidden()
      await field.fill('Ligar')
      const project = shortcuts.getByRole('button', { name: 'Projeto', exact: true })
      await expect(project).toHaveAccessibleDescription('Entrada')
      await expect(shortcuts.getByRole('button')).toHaveText(['', 'Data', 'Prioridade', 'Lembretes', 'Anexo'])
      await field.fill('Ligar hoje')
      await expect(shortcuts.getByRole('button', { name: 'Data', exact: true })).toHaveAccessibleDescription('Hoje')
      await shortcuts.getByRole('button', { name: /Manter .* no título/ }).click()
      await expect(field).toHaveJSProperty('textContent', 'Ligar hoje')
      await expect(field).toBeFocused()
      await expect(shortcuts.getByRole('button', { name: 'Data', exact: true })).toHaveText('Data')
      await field.fill('Ligar')
      await shortcuts.getByRole('button', { name: 'Lembretes' }).click()
      await expect(page.getByRole('tab', { name: 'Data e hora' })).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(field).toHaveJSProperty('textContent', 'Ligar')
      await field.fill('Ligar !')
      const customize = async () => {
        await dialog.getByRole('button', { name: 'Ações da tarefa' }).click()
        await page.getByRole('menuitem', { name: 'Personalizar' }).click()
      }
      await customize()
      const discard = page.getByRole('alertdialog', { name: 'Descartar a tarefa?' })
      await discard.getByRole('button', { name: 'Cancelar' }).click()
      await expect(field).toHaveJSProperty('textContent', 'Ligar !')
      await expect(field).toBeFocused()
      await field.fill('')
      await customize()
      await expect(dialog).toBeHidden()
      await expect(bar).toBeVisible()
      await expect(action('Mover para mais ações – Lembretes')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(settings).toBeHidden()

      // A description alone must not be lost when leaving for preferences.
      await page.keyboard.press('q')
      await field.press('ArrowDown')
      await dialog.getByRole('textbox', { name: 'Descrição' }).fill('Rascunho')
      await customize()
      await discard.getByRole('button', { name: 'Descartar' }).click()
      await expect(bar).toBeVisible()
      await action('Mover para mais ações – Lembretes').click()
      await expect(bar.getByRole('listitem')).toHaveText(['Projeto', 'Data', 'Prioridade', 'Anexo'])
      await page.keyboard.press('Escape')
      await expect(settings).toBeHidden()

      await createProject(page, 'Origem E2E')
      await page.getByText('Origem E2E', { exact: true }).click()
      await page.keyboard.press('q')
      await field.fill('Conferir')
      await expect(project).toHaveAccessibleDescription('Origem E2E')
      await field.fill('Conferir #Futuro ')
      await expect(project).toHaveAccessibleDescription('Futuro (novo)')
    } finally {
      await closeApp(handle)
    }
  })

  test('arquivos externos chegam com o Q já aberto sem reativar um anexo removido (E110)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      const receive = async (name: string): Promise<void> => {
        const file = path.join(handle.profile, name)
        writeFileSync(file, 'Demonstração')
        await app.evaluate(({ app }, file) => {
          Reflect.apply(app.emit, app, ['open-file', { preventDefault() {} }, file])
        }, file)
      }
      await page.keyboard.press('q')
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const title = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
      await title.fill('Arquivos E110')
      await receive('primeiro.txt')
      await expect(dialog.getByText('primeiro.txt')).toBeVisible({ timeout: 2000 })
      await dialog.getByRole('button', { name: 'Remover primeiro.txt' }).click()
      await receive('segundo.txt')
      await receive('terceiro.txt')
      await expect(dialog.getByRole('listitem')).toHaveCount(2)
      await expect(title).toHaveJSProperty('textContent', 'Arquivos E110')
      await title.press('Enter')
      await expect(dialog).toBeHidden()
      const panel = await openPanel(page, 'Arquivos E110')
      await expect(panel.getByText('segundo.txt', { exact: true })).toBeVisible()
      await expect(panel.getByText('terceiro.txt', { exact: true })).toBeVisible()
      await expect(panel.getByText('primeiro.txt', { exact: true })).toHaveCount(0)
    } finally {
      await closeApp(handle)
    }
  })

  test('o menu lateral só aponta para o novo projeto após confirmar a saída do editor (E110)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await createProject(page, 'Origem E110')
      await createProject(page, 'Destino E110')
      const nav = page.getByRole('complementary')
      await nav.getByRole('button', { name: /^Origem E110/ }).click()
      await page.keyboard.press('a')
      const title = page.getByRole('textbox', { name: 'Nova tarefa' })
      await title.fill('Pendente E110')
      const target = nav.getByRole('button', { name: /^Destino E110/ })
      await target.hover()
      await nav.getByRole('button', { name: 'Mais ações de Destino E110' }).click()
      const discard = page.getByRole('alertdialog', { name: 'Descartar a tarefa?' })
      const menu = page.getByRole('menu', { name: 'Ações do projeto', includeHidden: true })
      await expect(discard).toBeVisible()
      await expect(menu).toHaveCount(0, { timeout: 1000 })
      await discard.getByRole('button', { name: 'Cancelar' }).click()
      await expect(page.getByRole('heading', { name: 'Origem E110' })).toBeVisible()
      await expect(menu).toHaveCount(0)
      await expect(title).toHaveJSProperty('textContent', 'Pendente E110')
      await target.click({ button: 'right' })
      await discard.getByRole('button', { name: 'Descartar' }).click()
      await expect(page.getByRole('heading', { name: 'Destino E110' })).toBeVisible()
      await expect(menu).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('mudar o agrupamento protege o anexo do editor local (E110)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      const file = path.join(handle.profile, 'grupo.txt')
      writeFileSync(file, 'Demonstração')
      await app.evaluate(({ dialog }, path) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
      }, file)
      await createProject(page, 'Projeto E110')
      await page.getByRole('complementary').getByRole('button', { name: /^Projeto E110/ }).click()
      await addTask(page, 'Base E110')
      await page.keyboard.press('a')
      const form = page.locator('[data-inline-composer]')
      const title = form.getByRole('textbox', { name: 'Nova tarefa' })
      await title.fill('Pendente E110')
      await form.getByRole('button', { name: 'Anexo', exact: true }).click()
      await expect(form.getByText('grupo.txt')).toBeVisible()
      await page.getByRole('button', { name: /^Mostrar(: \d+)?$/ }).click()
      const display = page.getByRole('dialog', { name: 'Opções de visão' })
      await chooseDisplayOption(display, 'Agrupar', 'Prioridade')
      const discard = page.getByRole('alertdialog', { name: 'Descartar a tarefa?' })
      await expect(discard).toBeVisible({ timeout: 2000 })
      await discard.getByRole('button', { name: 'Cancelar' }).click()
      await expect(title).toHaveJSProperty('textContent', 'Pendente E110')
      await expect(form.getByText('grupo.txt')).toBeVisible()
      await expect(page.locator('[data-group="all"]')).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('o rascunho da lista não segue para outro projeto pela barra lateral (E110)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      const file = path.join(handle.profile, 'origem.txt')
      writeFileSync(file, 'Demonstração')
      await app.evaluate(({ dialog }, path) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
      }, file)
      await createProject(page, 'Origem E110')
      await createProject(page, 'Destino E110')
      const nav = page.getByRole('complementary')
      await nav.getByRole('button', { name: /^Origem E110/ }).click()
      await page.keyboard.press('a')
      const form = page.locator('[data-inline-composer]')
      const title = form.getByRole('textbox', { name: 'Nova tarefa' })
      await title.fill('Pendente E110')
      await form.getByRole('button', { name: 'Anexo', exact: true }).click()
      await expect(form.getByText('origem.txt')).toBeVisible()
      const target = nav.getByRole('button', { name: /^Destino E110/ })
      await target.click()
      const discard = page.getByRole('alertdialog', { name: 'Descartar a tarefa?' })
      await expect(discard).toBeVisible({ timeout: 2000 })
      await discard.getByRole('button', { name: 'Cancelar' }).click()
      await expect(page.getByRole('heading', { name: 'Origem E110' })).toBeVisible()
      await expect(title).toHaveJSProperty('textContent', 'Pendente E110')
      await expect(form.getByText('origem.txt')).toBeVisible()
      await target.click()
      await discard.getByRole('button', { name: 'Descartar' }).click()
      await expect(page.getByRole('heading', { name: 'Destino E110' })).toBeVisible()
      await expect(form).toHaveCount(0)
    } finally {
      await closeApp(handle)
    }
  })

  test('a lista abre com a barra configurável, protege o rascunho e cria uma série (E110)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await addTask(page, 'Base E110')
      await page.keyboard.press('a')
      const title = page.getByRole('textbox', { name: 'Nova tarefa' })
      await expect(title).toBeFocused()
      const form = page.locator('form').filter({ has: title })
      const bar = form.getByRole('group', { name: 'Barra' })
      const plus = form.getByRole('button', { name: 'Ações da tarefa' })
      const send = form.getByRole('button', { name: 'Adicionar tarefa' })
      await expect(form).toHaveCSS('height', '89px', { timeout: 2000 })
      await expect(form).toHaveCSS('width', '800px')
      await expect(form).toHaveCSS('border-radius', '12px')
      await expect(title).toHaveCSS('font-size', '16px')
      await expect(title).toHaveCSS('line-height', '23px')
      await expect(plus).toHaveCSS('width', '28px')
      await expect(send).toHaveCSS('height', '32px')
      await expect(send).toBeDisabled()
      await expect(bar.getByRole('button')).toHaveText(['', 'Data', 'Prioridade', 'Anexo'])
      await plus.click()
      const menu = page.getByRole('menu', { name: 'Ações da tarefa' })
      await expect(menu).toHaveCSS('width', '282px')
      await menu.getByRole('menuitem', { name: 'Personalizar' }).click()
      const settings = page.getByRole('dialog').filter({ has: page.getByRole('list', { name: 'Barra' }) })
      await settings.getByRole('button', { name: 'Mover para a barra – Lembretes' }).click()
      await expect(settings.getByRole('button', { name: 'Mover para mais ações – Lembretes' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(settings).toBeHidden()
      await page.locator('body').focus()
      await page.keyboard.press('a')
      await expect(bar.getByRole('button', { name: 'Lembretes', exact: true })).toBeVisible()
      await title.fill('Tarefa E110')
      await bar.getByRole('button', { name: 'Data', exact: true }).click()
      const text = page.getByRole('dialog', { name: 'Escolher data' }).getByLabel('Digite a data')
      await text.fill('cada 2 dias 16h')
      await text.press('Enter')
      await expect(form.getByText('recorrente', { exact: true })).toBeVisible()
      await title.press('Escape')
      const discard = page.getByRole('alertdialog', { name: 'Descartar a tarefa?' })
      await discard.getByRole('button', { name: 'Cancelar' }).click()
      await expect(title).toBeFocused()
      await expect(title).toHaveJSProperty('textContent', 'Tarefa E110')
      await title.press('Enter')
      await expect(page.locator('[data-task-id]').filter({ hasText: 'Tarefa E110' })).toBeVisible()
      await expect(title).toHaveJSProperty('textContent', '')
      await expect(form.getByText('recorrente', { exact: true })).toHaveCount(0)
      await expect(title).toBeFocused()
      await title.press('Escape')
      await expect(title).toBeHidden()
      const panel = await openPanel(page, 'Tarefa E110')
      await expect(panel.getByRole('button', { name: /^Data:/ })).toHaveText('Hoje 16:00')
    } finally {
      await closeApp(handle)
    }
  })

  test('os anexos ficam no rascunho correto ao mudar a tarefa dos detalhes (E110)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      const files = Array.from({ length: 6 }, (_, i) => {
        const file = path.join(handle.profile, `anexo-${i}.txt`)
        writeFileSync(file, String(i))
        return file
      })
      await app.evaluate(({ dialog }, paths) => {
        let round = 0
        dialog.showOpenDialog = async () => ({
          canceled: false, filePaths: round++ ? paths.slice(5) : paths.slice(0, 5)
        })
      }, files)
      await addTask(page, 'Origem E110')
      await addTask(page, 'Destino E110')
      const panel = await openPanel(page, 'Origem E110')
      await panel.getByRole('button', { name: 'Adicionar subtarefa' }).click()
      const title = panel.getByRole('textbox', { name: 'Nova tarefa' })
      const form = panel.locator('[data-inline-composer]')
      const attach = form.getByRole('button', { name: 'Anexo', exact: true })
      await title.fill('Rascunho E110')
      await attach.click()
      await expect(form.getByRole('listitem')).toHaveCount(5)
      await panel.getByRole('button', { name: 'Próxima tarefa' }).click()
      const discard = page.getByRole('alertdialog', { name: 'Descartar a tarefa?' })
      await expect(discard).toBeVisible({ timeout: 2000 })
      await discard.getByRole('button', { name: 'Cancelar' }).click()
      await expect(title).toHaveJSProperty('textContent', 'Rascunho E110')
      await expect(form.getByRole('listitem')).toHaveCount(5)
      await expect(attach).toBeDisabled()
      await form.getByRole('button', { name: 'Remover anexo-0.txt' }).click()
      await expect(attach).toBeEnabled()
      await attach.click()
      await expect(form.getByRole('listitem')).toHaveCount(5)
      await expect(form.getByText('anexo-5.txt')).toBeVisible()
      await panel.getByRole('button', { name: 'Próxima tarefa' }).click()
      await discard.getByRole('button', { name: 'Descartar' }).click()
      await expect(panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveJSProperty('textContent', 'Destino E110')
      await expect(title).toHaveCount(0)
    } finally {
      await closeApp(handle)
    }
  })

  test('uma subtarefa não cria outro projeto ou seção por texto nem pelo menu (E110)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await addTask(page, 'Principal E110')
      const panel = await openPanel(page, 'Principal E110')
      await panel.getByRole('button', { name: 'Adicionar subtarefa' }).click()
      const form = panel.locator('[data-inline-composer]')
      await expect(form.getByRole('button', { name: 'Projeto', exact: true })).toBeDisabled({ timeout: 2000 })
      await form.getByRole('button', { name: 'Ações da tarefa' }).click()
      await expect(page.getByRole('menuitem', { name: 'Projeto', exact: true })).toHaveAttribute('aria-disabled', 'true')
      await page.keyboard.press('Escape')
      const title = form.getByRole('textbox', { name: 'Nova tarefa' })
      await title.fill('Leitura #ProjetoNovo /Outra')
      await title.press('Enter')
      await expectSavedSubtask(panel, 'Leitura #ProjetoNovo /Outra')
      const projects = await page.evaluate(async () => {
        const { rea } = window as unknown as { rea: import('../src/shared/api').DesktopApi }
        const snapshot = await rea.bootstrap()
        if (!snapshot.ok) throw new Error(snapshot.error)
        return snapshot.data.projects.length
      })
      expect(projects).toBe(0)
    } finally {
      await closeApp(handle)
    }
  })

  test('colar em projetos distintos mantém a posição de inserção da lista (E110)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      await addTask(page, 'Base E110')
      await page.keyboard.press('a')
      const title = page.getByRole('textbox', { name: 'Nova tarefa' })
      await title.fill('Fim E110')
      await title.press('Control+Enter')
      await expect(title).toHaveJSProperty('textContent', '')
      await app.evaluate(({ clipboard }) => clipboard.writeText('Alfa E110\nOutra E110 #Fora'))
      await title.press('Control+v')
      await page.getByRole('alertdialog').getByRole('button', { name: 'Uma por linha' }).click()
      await expect(page.getByText('Alfa E110', { exact: true })).toBeVisible()
      await title.fill('Beta E110')
      await title.press('Enter')
      await expect(page.locator('[data-task-id]')).toContainText(
        ['Base E110', 'Alfa E110', 'Beta E110', 'Fim E110'], { timeout: 2500 }
      )
    } finally {
      await closeApp(handle)
    }
  })

  test('o Painel preserva o rascunho ao cancelar a troca de coluna (E110)', async () => {
    const handle = await launchApp(projectBoardProfile())
    try {
      const { page } = handle
      await openProjectBoard(page)
      const add = page.getByRole('main').getByRole('button', { name: 'Adicionar tarefa', exact: true })
      await add.first().click()
      const title = page.getByRole('textbox', { name: 'Nova tarefa' })
      await title.fill('Rascunho E110')
      await add.last().click()
      const discard = page.getByRole('alertdialog', { name: 'Descartar a tarefa?' })
      await expect(discard).toBeVisible({ timeout: 2000 })
      await discard.getByRole('button', { name: 'Cancelar' }).click()
      await expect(title).toBeFocused()
      await expect(title).toHaveJSProperty('textContent', 'Rascunho E110')
      await add.last().click()
      await discard.getByRole('button', { name: 'Descartar' }).click()
      await expect(title).toHaveJSProperty('textContent', '')
    } finally {
      await closeApp(handle)
    }
  })

  test('anexo e descrição ficam no editor da subtarefa e Esc preserva os detalhes (E110)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      const file = path.join(handle.profile, 'lista-e110.txt')
      writeFileSync(file, 'Demonstração')
      await app.evaluate(({ dialog }, target) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [target] })
      }, file)
      await addTask(page, 'Raiz E110')
      const panel = await openPanel(page, 'Raiz E110')
      const add = panel.getByRole('button', { name: 'Adicionar subtarefa' })
      await add.click()
      const title = panel.getByRole('textbox', { name: 'Nova tarefa' })
      const form = panel.locator('form').filter({ has: page.getByRole('textbox', { name: 'Nova tarefa' }) })
      await expect(form).toBeVisible()
      await title.fill('Filha E110')
      await form.getByRole('button', { name: 'Anexo', exact: true }).click({ timeout: 2500 })
      await expect(form.getByText('lista-e110.txt')).toBeVisible()
      await expect(page.getByRole('dialog', { name: 'Adicionar tarefa' })).toHaveCount(0)
      await app.evaluate(({ clipboard }) => clipboard.writeText('Linha A\nLinha B'))
      await title.press('Control+v')
      const paste = page.getByRole('alertdialog', { name: 'Colar como uma tarefa?' })
      await expect(paste.getByText(/anexos/)).toBeVisible()
      await paste.getByRole('button', { name: 'Cancelar' }).click()
      await expect(title).toHaveJSProperty('textContent', 'Filha E110')
      await expect(title).toBeFocused({ timeout: 2000 })
      await title.press('End')
      await title.press('ArrowDown')
      const description = form.getByRole('textbox', { name: 'Descrição', exact: true })
      await description.fill('Texto de apoio')
      await description.press('Escape')
      const discard = page.getByRole('alertdialog', { name: 'Descartar a tarefa?' })
      await discard.getByRole('button', { name: 'Cancelar' }).click()
      await expect(description).toHaveJSProperty('textContent', 'Texto de apoio')
      await expect(form.getByText('lista-e110.txt')).toBeVisible()
      await title.press('Enter')
      await expect(title).toBeHidden()
      await expect(panel).toBeVisible()
      await add.click()
      await title.fill('Outro rascunho')
      await panel.getByText('Filha E110', { exact: true }).click()
      await expect(discard).toBeVisible({ timeout: 2000 })
      await discard.getByRole('button', { name: 'Descartar' }).click()
      await expect(panel.getByText('lista-e110.txt', { exact: true })).toBeVisible()
      await add.click()
      await expect(title).toBeFocused()
      await title.press('Escape')
      await expect(title).toBeHidden()
      await expect(panel).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('no Painel a barra cabe na coluna, e o menu de ações devolve o foco (E110)', async () => {
    const handle = await launchApp(projectBoardProfile())
    try {
      const { page } = handle
      await openProjectBoard(page)
      await page.getByRole('main').getByRole('button', { name: 'Adicionar tarefa', exact: true }).first().click()
      const title = page.getByRole('textbox', { name: 'Nova tarefa' })
      await expect(title).toBeFocused()
      const form = page.locator('form').filter({ has: title })
      const plus = form.getByRole('button', { name: 'Ações da tarefa' })
      await plus.click({ timeout: 2500 })
      await expect(page.getByRole('menuitem', { name: 'Personalizar' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(plus).toBeFocused()
      await expect(form.evaluate((el) => el.scrollWidth <= el.clientWidth)).resolves.toBe(true)
      await title.fill('Cartão E110')
      await form.getByRole('button', { name: 'Prioridade', exact: true }).click()
      const priority = page.getByRole('dialog', { name: 'Prioridade' })
      await expect(priority.getByRole('listbox')).toBeFocused()
      await page.keyboard.press('1')
      await expect(title).toBeFocused()
      await expect(title).toHaveJSProperty('textContent', 'Cartão E110')
      await title.press('Enter')
      await expect(title).toBeHidden()
      const card = page.getByRole('article', { name: 'Cartão E110' })
      await expect(card).toBeVisible()
      await expect(card.getByRole('img', { name: 'Prioridade 1' })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('a colagem no editor da lista respeita a posição do Ctrl+Enter e o Desfazer em lote (E110)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      await addTask(page, 'Base E110')
      await page.keyboard.press('a')
      const title = page.getByRole('textbox', { name: 'Nova tarefa' })
      await title.fill('Fim E110')
      await title.press('Control+Enter')
      await expect(title).toHaveJSProperty('textContent', '')
      await app.evaluate(({ clipboard }) => clipboard.writeText('Primeira E110\nBeta E110'))
      await title.press('Control+v')
      await page.getByRole('alertdialog').getByRole('button', { name: 'Uma por linha' }).click()
      const rows = page.locator('[data-task-id]')
      await expect(rows).toHaveCount(4)
      await expect(rows).toContainText(['Base E110', 'Primeira E110', 'Beta E110', 'Fim E110'], { timeout: 2500 })
      await title.press('Escape')
      await page.keyboard.press('Control+z')
      await expect(rows).toHaveCount(2)
      await expect(rows).toContainText(['Base E110', 'Fim E110'])
    } finally {
      await closeApp(handle)
    }
  })

  test('uma hora isolada e o fim da série usam o dia de origem no calendário (E109)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.getByRole('navigation').getByRole('button', { name: /^Em breve/ }).click()
      await setLayout(page, 'Calendário')
      await page.getByRole('button', { name: 'Mês', exact: true }).click()
      const grid = page.getByRole('grid')
      await grid.locator('[aria-current=date]').focus()
      await page.keyboard.press('ArrowRight')
      await expect(grid.locator(`[data-day="${dayInAppZone(1)}"]`)).toBeFocused()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const title = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
      await title.fill('Hora E109')
      const date = dialog.getByRole('button', { name: 'Data', exact: true })
      await date.click()
      const picker = page.getByRole('dialog', { name: 'Escolher data' })
      const hour = picker.getByRole('button', { name: 'Hora', exact: true })
      const time = picker.getByRole('combobox', { name: 'Hora', exact: true })
      await hour.click()
      await time.fill('14:30')
      await time.press('Enter')
      await expect(date).toHaveAccessibleDescription('Amanhã 14:30', { timeout: 2000 })
      await date.click()
      await picker.getByRole('button', { name: 'Repetir', exact: true }).click()
      await page.getByRole('menuitem', { name: 'Personalizar…' }).click()
      const repeat = page.getByRole('dialog', { name: 'Repetição personalizada', exact: true })
      await repeat.locator('input[type=date]').fill(todayInAppZone())
      await expect(repeat.getByRole('button', { name: 'Salvar' })).toBeDisabled()
      await repeat.getByRole('button', { name: 'Cancelar' }).click()
      await title.press('Enter')
      await expect(dialog).toBeHidden()
      await expect(grid.locator(`[data-day="${dayInAppZone(1)}"]`)).toContainText('Hora E109')
    } finally {
      await closeApp(handle)
    }
  })

  test('o dia respeita o fim da série e serve de base às horas coladas (E109)', async () => {
    const handle = await launchApp()
    try {
      const { page, app } = handle
      await page.keyboard.press('q')
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const title = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
      const date = dialog.getByRole('button', { name: 'Data', exact: true })
      const picker = page.getByRole('dialog', { name: 'Escolher data' })
      const text = picker.getByLabel('Digite a data')
      await dialog.getByRole('button', { name: 'Ações da tarefa' }).click()
      await page.getByRole('menuitem', { name: 'Data', exact: true }).click()
      await text.fill('todo dia até hoje')
      await text.press('Enter')
      await date.click()
      await picker.getByRole('button', { name: /^Amanhã/ }).click()
      await expect(picker.getByText('Essa data fica depois do fim da repetição')).toBeVisible({ timeout: 2000 })
      await text.fill('em 3 dias 14h')
      await text.press('Enter')
      await expect(title).toBeFocused()
      await app.evaluate(({ clipboard }) => clipboard.writeText('Ler E109 12h\nEstudar E109'))
      await title.press('Control+v')
      await page.getByRole('alertdialog').getByRole('button', { name: 'Uma por linha' }).click()
      await expect(dialog).toBeHidden()
      const saved = await page.evaluate(async () => {
        const { rea } = window as unknown as { rea: import('../src/shared/api').DesktopApi }
        const snapshot = await rea.bootstrap()
        if (!snapshot.ok) throw new Error(snapshot.error)
        return snapshot.data.tasks.map((task) => [task.content, task.dueDate, new Date(task.dueDatetime ?? '').getHours()])
      })
      expect(saved).toEqual(expect.arrayContaining([
        ['Ler E109', dayInAppZone(3), 12], ['Estudar E109', dayInAppZone(3), 14]
      ]))
    } finally {
      await closeApp(handle)
    }
  })

  test('reconhece datas digitadas após remover a escolha da barra (E109)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.keyboard.press('q')
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const title = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
      await title.fill('Ler')
      const date = dialog.getByRole('button', { name: 'Data', exact: true })
      await date.click()
      await page.getByRole('dialog', { name: 'Escolher data' }).getByRole('button', { name: /^Hoje/ }).click()
      await dialog.getByRole('button', { name: 'Remover data', exact: true }).click()
      await title.fill('Ler amanhã')
      await expect(date).toHaveAccessibleDescription('Amanhã', { timeout: 2000 })
      await dialog.getByRole('button', { name: /^Manter/ }).click()
      await expect(title).toHaveJSProperty('textContent', 'Ler amanhã')
      await expect(date).toHaveText('Data')
    } finally {
      await closeApp(handle)
    }
  })

  test('editor de repetição na Adição rápida usa a data selecionada e permite voltar (E109)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.keyboard.press('q')
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const title = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
      await title.fill('Série E109 amanhã 15h')
      const date = dialog.getByRole('button', { name: 'Data', exact: true })
      await date.click()
      const picker = page.getByRole('dialog', { name: 'Escolher data' })
      await picker.getByRole('button', { name: 'Repetir', exact: true }).click({ timeout: 3000 })
      await page.getByRole('menuitem', { name: 'Personalizar…' }).click()
      const repeat = page.getByRole('dialog', { name: 'Repetição personalizada', exact: true })
      await repeat.getByRole('radio', { name: 'Data de conclusão' }).check()
      await repeat.getByRole('button', { name: 'Salvar' }).click()
      await expect(title).toBeFocused()
      await expect(date).toHaveAccessibleDescription('Amanhã 15:00')
      await expect(dialog.getByText('recorrente', { exact: true })).toBeVisible()
      await date.click()
      await picker.getByRole('button', { name: /a partir da conclusão/ }).click()
      await page.getByRole('menuitem', { name: 'Não repetir' }).click()
      await expect(date).toHaveAccessibleDescription('Amanhã 15:00')
      await expect(dialog.getByText('recorrente', { exact: true })).toHaveCount(0)
      await title.press('Escape')
      await page.getByRole('alertdialog').getByRole('button', { name: 'Descartar' }).click()
      await expect(page.getByText('Série E109', { exact: true })).toHaveCount(0)
    } finally {
      await closeApp(handle)
    }
  })

  test('seletor no + mantém repetição, modo e hora antes do título e ao trocar o dia (E109)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.keyboard.press('q')
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const title = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
      const date = dialog.getByRole('button', { name: 'Data', exact: true })
      await dialog.getByRole('button', { name: 'Ações da tarefa' }).click()
      await page.getByRole('menuitem', { name: 'Data', exact: true }).click()
      const picker = page.getByRole('dialog', { name: 'Escolher data' })
      const input = picker.getByLabel('Digite a data')
      await input.fill('every! 2 weeks 14:30')
      await expect(picker.getByText(/repete/)).toBeVisible()
      await input.press('Enter')
      await expect(picker).toBeHidden()
      await expect(dialog.getByText('recorrente', { exact: true })).toBeVisible({ timeout: 2500 })
      await expect(title).toHaveJSProperty('textContent', '')
      await expect(title).toBeFocused()
      await title.pressSequentially('2h de leitura')
      await expect(dialog.getByText('recorrente', { exact: true })).toBeVisible({ timeout: 2000 })
      await title.fill('')
      await title.press('Escape')
      const discard = page.getByRole('alertdialog', { name: 'Descartar a tarefa?' })
      await discard.getByRole('button', { name: 'Cancelar' }).click()
      await expect(title).toBeFocused()
      await title.fill('Revisar E109')
      await date.click()
      const hour = picker.getByRole('button', { name: 'Hora', exact: true })
      const time = picker.getByRole('combobox', { name: 'Hora', exact: true })
      await hour.click()
      await expect(time).toHaveValue('14:30')
      await picker.getByRole('button', { name: 'Cancelar', exact: true }).click()
      await expect(hour).toBeFocused()
      const fiveOptions = (await hour.boundingBox())!.width === 211
      await expect(picker).toHaveCSS('height', fiveOptions ? '555px' : '525px')
      await picker.getByRole('button', { name: /^Amanhã/ }).click()
      await expect(date).toHaveAccessibleDescription('Amanhã 14:30')
      await title.press('Enter')
      await expect(dialog).toBeHidden()
      const saved = () => page.evaluate(async () => {
        const { rea } = window as unknown as { rea: import('../src/shared/api').DesktopApi }
        const snapshot = await rea.bootstrap()
        if (!snapshot.ok) throw new Error(snapshot.error)
        const task = snapshot.data.tasks.find((task) => task.content === 'Revisar E109')
        if (!task) return null
        const time = new Date(task.dueDatetime ?? '')
        return [task.dueDate, time.getHours(), time.getMinutes(), task.recurrence, task.recurrenceMode]
      })
      await expect.poll(saved).toEqual([dayInAppZone(1), 14, 30, 'FREQ=WEEKLY;INTERVAL=2', 'completion'])
      await page.keyboard.press('Control+z')
      await expect.poll(saved).toBeNull()
    } finally {
      await closeApp(handle)
    }
  })

  test('seletor bloqueia data parcial e combinações impossíveis antes de gravar (E109)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await addTask(page, 'Consulta E109')
      const panel = await openPanel(page, 'Consulta E109')
      const date = panel.getByRole('button', { name: /^Data:/ })
      const picker = page.getByRole('dialog', { name: 'Escolher data' })
      const input = picker.getByLabel('Digite a data')
      await date.click()
      await expect(picker).toHaveCSS('width', '252px')
      await expect(input).toHaveCSS('height', '32px')
      await expect(input).toHaveCSS('font-size', '14px')
      await expect(picker.getByRole('button', { name: /^Amanhã/ })).toHaveCSS('height', '32px')
      for (const text of ['amanhã texto', 'amanhã 15/12/2027', 'toda segunda exceto amanhã']) {
        await input.fill(text)
        await input.press('Enter')
        await expect(picker).toBeVisible({ timeout: 2500 })
        await expect(input).toHaveAttribute('aria-invalid', 'true')
        await expect(picker.getByText('Não entendi essa data')).toBeVisible()
        await expect(date).toHaveText('Data')
      }
      await input.fill('amanhã 15h')
      await input.press('Enter')
      await expect(date).toHaveText('Amanhã 15:00')
      await date.click()
      await input.fill('every! 3 days 9h')
      await input.press('Enter')
      await expect(picker).toBeHidden()
      await expect.poll(() => page.evaluate(async () => {
        const { rea } = window as unknown as { rea: import('../src/shared/api').DesktopApi }
        const snapshot = await rea.bootstrap()
        if (!snapshot.ok) throw new Error(snapshot.error)
        const task = snapshot.data.tasks.find((task) => task.content === 'Consulta E109')
        return [task?.recurrence, task?.recurrenceMode]
      })).toEqual(['FREQ=DAILY;INTERVAL=3', 'completion'])
    } finally {
      await closeApp(handle)
    }
  })

  test('o × da data escolhida permite criar sem a data padrão de Hoje (E109)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.getByRole('navigation').getByRole('button', { name: /^Hoje/ }).click()
      await page.keyboard.press('q')
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const title = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
      await title.fill('Avulsa E109')
      await dialog.getByRole('button', { name: 'Data', exact: true }).click()
      const picker = page.getByRole('dialog', { name: 'Escolher data' })
      await picker.getByLabel('Digite a data').fill('toda segunda')
      await picker.getByLabel('Digite a data').press('Enter')
      await dialog.getByRole('button', { name: 'Remover data', exact: true }).click({ timeout: 2500 })
      await expect(dialog.getByText('recorrente', { exact: true })).toHaveCount(0)
      await expect(title).toHaveJSProperty('textContent', 'Avulsa E109')
      await title.press('Enter')
      await expect(dialog).toBeHidden()
      await page.getByRole('navigation').getByRole('button', { name: /^Entrada/ }).click()
      const panel = await openPanel(page, 'Avulsa E109')
      await expect(panel.getByRole('button', { name: /^Data:/ })).toHaveText('Data')
    } finally {
      await closeApp(handle)
    }
  })

  test('adição rápida: o "+" abre as ações da tarefa na ordem do original e insere os gatilhos (E85)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.keyboard.press('q')
      const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      const field = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
      await field.fill('Ligar')
      await dialog.getByRole('button', { name: 'Ações da tarefa' }).click()
      const menu = page.getByRole('menu', { name: 'Ações da tarefa' })
      await expect(menu.getByRole('menuitem')).toHaveText([
        /^Descrição/, 'Projeto', 'Data', 'Anexo', /^Prioridade/, /^Lembretes/, /^Etiquetas/, /^Prazo/, 'Personalizar'
      ])
      await menu.getByRole('menuitem', { name: /^Prazo/ }).click()
      await expect(field).toHaveJSProperty('textContent', 'Ligar {}')
      await page.keyboard.type('sexta')
      await expect(field).toHaveJSProperty('textContent', 'Ligar {sexta}')
      await dialog.getByRole('button', { name: 'Ações da tarefa' }).click()
      await page.getByRole('menuitem', { name: /^Descrição/ }).click()
      await expect(dialog.getByRole('textbox', { name: /Descrição/ })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('botões extras do ReaDo escondidos por padrão, como no original, e de volta pela opção (E89)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      const main = page.getByRole('main')
      await expect(main.getByRole('button', { name: 'Desfazer', exact: true })).toHaveCount(0)
      await expect(main.getByRole('button', { name: 'Selecionar tarefas' })).toHaveCount(0)
      await showExtraControls(page)
      await expect(main.getByRole('button', { name: 'Desfazer', exact: true })).toBeVisible()
      await expect(main.getByRole('button', { name: 'Selecionar tarefas' })).toBeVisible()
    } finally {
      await closeApp(handle)
    }
  })

  test('calendário em semana: arrastar na horizontal para outro dia mantém a hora (E100b)', async () => {
    const handle = await launchApp()
    try {
      const { page } = handle
      await page.keyboard.press('q')
      const quickAdd = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      await quickAdd.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Semana E2E hoje às 10h for 60min')
      await page.keyboard.press('Enter')
      await expect(quickAdd).toBeHidden()
      await page.getByRole('navigation').getByRole('button', { name: /^Em breve/ }).click()
      await setLayout(page, 'Calendário')

      const column = (day: string) => page.locator(`[data-hour-day="${day}"]`)
      const today = column(todayInAppZone())
      // Sunday ends the week. Keep the target in the same week.
      const targetDay = dayInAppZone((await page.evaluate(() => new Date().getDay())) === 0 ? -1 : 1)
      const target = column(targetDay)
      const block = page.getByRole('button', { name: /Semana E2E/ })
      const drag = async (to: Locator, { endY, edge }: { endY?: number; edge?: boolean } = {}): Promise<void> => {
        await block.scrollIntoViewIfNeeded()
        const from = await block.boundingBox()
        const dest = await to.boundingBox()
        if (!from || !dest) throw new Error('Bloco ou coluna sem posição')
        const startY = from.y + from.height / 2
        const startX = edge ? from.x + from.width - 3 : from.x + from.width / 2
        const endX = edge ? dest.x + 3 : dest.x + dest.width / 2
        await page.mouse.move(startX, startY)
        await page.mouse.down()
        await page.mouse.move(endX, endY ?? startY, { steps: 20 })
        await expect(block).toHaveAttribute('aria-pressed', 'true')
        await page.mouse.up()
      }

      await expect(today).toContainText('Semana E2E')
      await drag(target)
      await expect(page.locator('[data-hour-day]').filter({ has: block })).toHaveAttribute('data-hour-day', targetDay)
      expect(Math.abs((await y(block)) - (await y(target)) - 680)).toBeLessThanOrEqual(2)
      await expect(block).toContainText('10:00–11:00')

      // Aim at the title, above the visible grid but inside today's full rectangle.
      const hours = page.locator('[data-time-grid]')
      await hours.evaluate((el) => { el.scrollTop = 8 * 68 })
      const heading = await page.getByRole('heading', { name: 'Em breve' }).boundingBox()
      if (!heading) throw new Error('Título sem posição')
      const titleY = heading.y + heading.height / 2
      expect(titleY).toBeLessThan(await y(hours))
      expect(titleY).toBeGreaterThan(await y(today))
      await drag(today, { endY: titleY })
      // Read back after the drop so a pending update cannot make a no-op pass.
      const savedDay = await page.evaluate(async () => {
        const { rea } = window as unknown as { rea: import('../src/shared/api').DesktopApi }
        const snapshot = await rea.bootstrap()
        if (!snapshot.ok) throw new Error(snapshot.error)
        return snapshot.data.tasks.find((task) => task.content === 'Semana E2E')?.dueDate
      })
      expect(savedDay).toBe(targetDay)
      await expect(target).toContainText('Semana E2E')

      // The pointer is in "Sem data", even though the block still overlaps Sunday.
      const undated = page.getByRole('region', { name: 'Sem data' })
      await drag(undated, { edge: true })
      await expect(undated).toContainText('Semana E2E')
    } finally {
      await closeApp(handle)
    }
  })

  test('calendário abre na semana com as horas, como no original: "O dia todo" e a grade de horas (E99)', async () => {
    const handle = await launchApp(undefined, { env: { TZ: 'Pacific/Kiritimati' } })
    try {
      const { page } = handle
      // Keep the app far from both the CI and local runner clocks to catch a mix-up.
      const appHour = (): Promise<number> => page.evaluate(() => new Date().getHours())
      const before = await appHour()
      await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Em breve/ }).click()
      await setLayout(page, 'Calendário')
      await expect(page.getByRole('button', { name: 'Semana', exact: true })).toHaveAttribute('aria-pressed', 'true')
      const hours = page.getByRole('region', { name: 'Horas do dia' })
      await expect(hours).toBeVisible()
      await expect(page.getByText('O dia todo', { exact: true })).toBeVisible()
      const top = await hours.evaluate((el) => el.scrollTop)
      const max = await hours.evaluate((el) => el.scrollHeight - el.clientHeight)
      const after = await appHour()
      // The first label extends 8px above its hour line (E132).
      const overlap = (max + 8) % 68
      const limit = max >= 60 && overlap < 16 ? max - overlap : max
      const expectedFor = (hour: number): number => Math.min(Math.max(0, (hour - 1) * 68 - 8), limit)
      // The hour can turn while opening the calendar.
      expect(Math.min(Math.abs(top - expectedFor(before)), Math.abs(top - expectedFor(after)))).toBeLessThanOrEqual(2)
    } finally {
      await closeApp(handle)
    }
  })
})

test('E134: arquivo inválido encerra a CLI com código 1 sem gerar ou substituir dados', async ({}, info) => {
  const profile = info.outputDir
  const pathDb = info.outputPath('reado.db')
  const backup = path.join(profile, 'copia.json')
  const bytes = Buffer.from('Arquivo inválido para esta prova')
  writeFileSync(pathDb, bytes)
  const code = runCliStatus(profile, ['--export-backup=' + backup], 12_000)
  expect(code).toBe(1)
  expect(existsSync(backup)).toBe(false)
  expect(readFileSync(pathDb)).toEqual(bytes)
})

test('E134: a CLI recusa restauração incompleta e reabre com os dados anteriores', async () => {
  const profile = createProfile()
  const file = path.join(profile, 'caso.json')
  writeFileSync(file, new BackupBuilder().task('preservar', 'Arquivo local intacto').toJSON())
  runBackupImport(profile, file)
  const partial = new BackupBuilder().build()
  writeFileSync(file, JSON.stringify({ ...partial, tables: { tasks: [] } }))
  const code = runCliStatus(profile, ['--import-backup=' + file])
  const h = await launchApp(profile)
  try {
    expect(code).toBe(1)
    await expect(h.page.locator('[data-task-id="preservar"]')).toContainText('Arquivo local intacto')
  } finally {
    await closeApp(h)
  }
})

test('E134: sem a cópia prévia, a CLI mantém os dados na restauração e permite mesclar', async () => {
  const profile = createProfile()
  const file = path.join(profile, 'tarefa.json')
  mkdirSync(path.join(profile, 'backups'), { recursive: true })
  writeFileSync(path.join(profile, 'backups', 'pre-import'), 'Destino indisponível', { flag: 'wx' })
  const original = new BackupBuilder().task('t', 'Continuar aqui')
    .comment('c', 't', 'Comentário').attachment('a', 'c', 'anexo.txt', 'Preservar')
  writeFileSync(file, original.toJSON())
  runBackupMerge(profile, file)
  const read = () => {
    const db = new Database(path.join(profile, 'reado.db'), { readonly: true })
    try {
      const attachment = db.prepare('SELECT file_path FROM attachments').pluck().get() as string | undefined
      return {
        tasks: db.prepare('SELECT content FROM tasks').pluck().all(),
        history: db.prepare('SELECT * FROM change_log ORDER BY seq').all(),
        attachment: attachment && readFileSync(attachment, 'utf8')
      }
    } finally {
      db.close()
    }
  }
  const h = await launchApp(profile)
  try {
    await addTask(h.page, 'Passo local')
    await closeApp(h, true)
    const before = read()
    expect(before.tasks).toContain('Continuar aqui')
    expect(before.attachment).toBe('Preservar')
    expect(before.history.length).toBeGreaterThan(0)
    writeFileSync(file, new BackupBuilder().task('outra', 'Substituta').toJSON())
    expect(runCliStatus(profile, ['--import-backup=' + file])).toBe(1)
    expect(read()).toEqual(before)
  } finally {
    await closeApp(h)
  }
})

test('E134: falha na cópia prévia explica a recusa na janela de backups', async () => {
  const h = await launchApp()
  try {
    const { page, app, profile } = h
    await addTask(page, 'Permanecer')
    mkdirSync(path.join(profile, 'backups'), { recursive: true })
    writeFileSync(path.join(profile, 'backups', 'pre-import'), 'Destino indisponível', { flag: 'wx' })
    const backup = path.join(profile, 'vazio.json')
    writeFileSync(backup, new BackupBuilder().toJSON())
    await app.evaluate(({ dialog }, target) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [target] })
    }, backup)
    const prefs = await openPreferences(page, 'Backups')
    await prefs.getByRole('button', { name: 'Importar', exact: true }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Importar e substituir' }).click()
    await expect(page.getByText('Não foi possível guardar a cópia de segurança antes de importar.', {
      exact: false
    })).toBeVisible({ timeout: 3000 })
    await expect(prefs).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('[data-task-id]').getByText('Permanecer', { exact: true })).toBeVisible()
  } finally {
    await closeApp(h)
  }
})
