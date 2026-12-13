import { expect, test } from '@playwright/test'
import Database from 'better-sqlite3'
import type { DesktopApi } from '../src/shared/api'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, launchApp, runBackupExport, runBackupImport, runTodoistImport } from './helpers'

for (const layout of ['calendar', 'table']) {
  test('E116: JSON repetido, comentário e CSV com layout ' + layout, async () => {
    const profile = createProfile()
    const source = join(profile, 'fonte.json')
    writeFileSync(source, JSON.stringify({
      projects: [{ id: 'p', name: 'Projeto recebido', view_style: layout }],
      items: [{ id: 't', project_id: 'p', content: 'Confirmar recebimento' }],
      project_notes: [{ id: 'n', project_id: 'p', content: 'Nota única recebida' }]
    }))
    runTodoistImport(profile, source)
    runTodoistImport(profile, source)
    const handle = await launchApp(profile)
    try {
      const { page, app } = handle
      await page.getByRole('complementary').getByRole('button', { name: /^Projeto recebido/ }).click()
      if (layout === 'calendar') {
        await expect(page.getByRole('button', { name: 'Mês', exact: true })).toBeVisible()
      } else {
        await expect(page.locator('[data-table-task]')).toHaveText(/Confirmar recebimento/)
      }
      await page.getByRole('main').getByRole('button', { name: 'Comentários', exact: true }).click()
      const modal = page.getByRole('dialog', { name: 'Comentários de Projeto recebido' })
      await expect(modal.getByText('Nota única recebida', { exact: true })).toHaveCount(1)
      await page.keyboard.press('Escape')
      const path = join(profile, 'saida.csv')
      await app.evaluate(({ dialog }, target) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath: target })
      }, path)
      await page.getByRole('button', { name: 'Ações do projeto' }).click()
      await page.getByRole('menuitem', { name: 'Importar e exportar' }).click()
      await page.getByRole('menuitem', { name: 'Exportar para CSV' }).click()
      await page.getByRole('alertdialog', { name: 'Exportar como CSV' }).getByRole('button', { name: 'Exportar' }).click()
      await expect(page.getByText('Projeto exportado', { exact: true })).toBeVisible()
      const csv = readFileSync(path, 'utf8')
      expect(csv).toContain('meta,view_style=' + layout + ',')
      expect(csv).toContain('task,Confirmar recebimento,')
    } finally {
      await closeApp(handle)
    }
  })
}

function treeProfile(): string {
  const profile = createProfile()
  const file = join(profile, 'arvore.json')
  writeFileSync(file, new BackupBuilder()
    .task('pai', 'Tarefa principal')
    .task('filha', 'Filha de teste', { parent_id: 'pai' })
    .toJSON())
  runBackupImport(profile, file)
  return profile
}

test('E116: recolher ou expandir numa janela atualiza a outra', async () => {
  const handle = await launchApp(treeProfile())
  try {
    const { app, page } = handle
    await expect(page.locator('[data-task-id="filha"]')).toBeVisible()
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(other.locator('[data-task-id="filha"]')).toBeVisible()
    await page.getByRole('button', { name: 'Recolher subtarefas' }).click()
    await expect(page.locator('[data-task-id="filha"]')).toHaveCount(0)
    await expect(other.getByRole('button', { name: 'Expandir subtarefas' })).toBeVisible()
    await other.getByRole('button', { name: 'Expandir subtarefas' }).click()
    await expect(page.locator('[data-task-id="filha"]')).toBeVisible()
    await other.close()
  } finally {
    await closeApp(handle)
  }
})

test('E116: restaurar o backup recupera o recolhimento mesmo depois de expandir', async () => {
  const profile = treeProfile()
  const path = join(profile, 'estado.json')
  let handle = await launchApp(profile)
  try {
    await handle.page.getByRole('button', { name: 'Recolher subtarefas' }).click()
    await expect(handle.page.locator('[data-task-id="filha"]')).toHaveCount(0)
    await closeApp(handle, true)
    runBackupExport(profile, path)
    handle = await launchApp(profile)
    await handle.page.getByRole('button', { name: 'Expandir subtarefas' }).click()
    await expect(handle.page.locator('[data-task-id="filha"]')).toBeVisible()
    await closeApp(handle, true)
    runBackupImport(profile, path)
    handle = await launchApp(profile)
    await expect(handle.page.getByRole('button', { name: 'Expandir subtarefas' })).toBeVisible()
    await expect(handle.page.locator('[data-task-id="filha"]')).toHaveCount(0)
  } finally {
    await closeApp(handle)
  }
})

test('E116: Redefinir tudo limpa o layout importado e Desfazer recupera a Tabela', async () => {
  const profile = createProfile()
  const file = join(profile, 'tabela.json')
  writeFileSync(file, new BackupBuilder()
    .project('p', 'Tabela recebida', { view_style: 'table' })
    .task('a', 'Verificar a posição', { project_id: 'p' }).toJSON())
  runBackupImport(profile, file)
  const handle = await launchApp(profile)
  try {
    const { page } = handle
    await page.getByRole('complementary').getByRole('button', { name: /^Tabela recebida/ }).click()
    const table = page.locator('[data-table-task="a"]')
    await expect(table).toBeVisible()
    const display = page.getByRole('main').getByRole('button', { name: /^Mostrar/ }).first()
    await display.click()
    await page.getByRole('button', { name: 'Redefinir tudo' }).click()
    await expect(display).toHaveText('Mostrar')
    await expect(page.locator('[data-task-id="a"]')).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByRole('status').filter({ hasText: 'Opções de visão redefinidas' })
      .getByRole('button', { name: 'Desfazer' }).click()
    await expect(display).toHaveText('Mostrar: 1')
    await expect(table).toBeVisible()
  } finally {
    await closeApp(handle)
  }
})

test('E116: primeira abertura traz os IDs do armazenamento antigo uma única vez', async () => {
  const profile = treeProfile()
  let handle = await launchApp(profile)
  try {
    await handle.page.evaluate(() => localStorage.setItem('reado.collapsedTasks', JSON.stringify(['pai', 'sumiu'])))
    await closeApp(handle, true)
    // Recreate the pre-upgrade condition in this disposable profile.
    const db = new Database(join(profile, 'reado.db'))
    try {
      expect(db.prepare("DELETE FROM settings WHERE key = 'subtasksCollapsedMigrated'").run().changes).toBe(1)
    } finally {
      db.close()
    }
    handle = await launchApp(profile)
    await expect(handle.page.getByRole('button', { name: 'Expandir subtarefas' })).toBeVisible()
    await handle.page.getByRole('button', { name: 'Expandir subtarefas' }).click()
    await expect(handle.page.locator('[data-task-id="filha"]')).toBeVisible()
    await closeApp(handle, true)
    handle = await launchApp(profile)
    await expect(handle.page.locator('[data-task-id="filha"]')).toBeVisible()
  } finally {
    await closeApp(handle)
  }
})

test('E116: importar, desfazer e refazer notas com o diálogo aberto em outra janela', async () => {
  const profile = createProfile()
  const source = join(profile, 'projeto.json')
  const projects = [{ id: 'p', name: 'Duas janelas' }]
  const items = [{ id: 'a', project_id: 'p', content: 'Verificar' }]
  writeFileSync(source, JSON.stringify({ projects, items }))
  runTodoistImport(profile, source)
  const handle = await launchApp(profile)
  try {
    const { page, app } = handle
    await page.getByRole('complementary').getByRole('button', { name: /^Duas janelas/ }).click()
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(other.getByRole('main').getByRole('heading', { level: 1 })).toContainText('Duas janelas')
    await other.getByRole('main').getByRole('button', { name: 'Comentários', exact: true }).click()
    const modal = other.getByRole('dialog', { name: 'Comentários de Duas janelas' })
    const input = modal.getByRole('textbox', { name: 'Comentário do projeto' })
    await input.fill('Rascunho local')
    const comment = modal.getByText('Outra janela', { exact: true })
    await expect(comment).toHaveCount(0)
    writeFileSync(source, JSON.stringify({
      projects, items, project_notes: [{ id: 'n', project_id: 'p', content: 'Outra janela' }]
    }))
    await app.evaluate(({ dialog }, target) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [target] })
    }, source)
    const imported = await page.evaluate(async () => {
      const { rea } = window as unknown as { rea: DesktopApi }
      return rea.todoistImport()
    })
    expect(imported).toMatchObject({ ok: true, data: { projectComments: 1 } })
    await expect(comment).toHaveCount(1)
    for (const direction of ['undo', 'redo'] as const) {
      const result = await page.evaluate((key) => {
        const { rea } = window as unknown as { rea: DesktopApi }
        return rea.history[key]()
      }, direction)
      expect(result).toMatchObject({ ok: true, data: { performed: true } })
      await expect(comment).toHaveCount(direction === 'undo' ? 0 : 1)
      await expect(input).toHaveValue('Rascunho local')
    }
    await other.close()
  } finally {
    await closeApp(handle)
  }
})

test('E116: desfazer o projeto mantém o rascunho no destino original até refazer', async () => {
  const profile = createProfile()
  const source = join(profile, 'origem.json')
  writeFileSync(source, JSON.stringify({
    projects: [{ id: 'p', name: 'Destino fixo' }],
    items: [{ id: 'a', project_id: 'p', content: 'Tarefa do projeto' }]
  }))
  runTodoistImport(profile, source)
  const handle = await launchApp(profile)
  try {
    const { page, app } = handle
    await page.getByRole('complementary').getByRole('button', { name: /^Destino fixo/ }).click()
    const opened = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(other.getByRole('main').getByRole('heading', { level: 1 })).toContainText('Destino fixo')
    await other.getByRole('main').getByRole('button', { name: 'Comentários', exact: true }).click()
    const input = other.getByRole('textbox', { name: 'Comentário do projeto' })
    await input.fill('Somente no projeto')
    const action = (key: 'undo' | 'redo') => page.evaluate(async (kind) => {
      const { rea } = window as unknown as { rea: DesktopApi }
      const result = await rea.history[kind]()
      if (!result.ok || !result.data.performed) throw new Error('Histórico não aplicado')
    }, key)
    await action('undo')
    const send = other.getByRole('button', { name: 'Comentar', exact: true })
    await expect(other.getByRole('complementary').getByText('Destino fixo', { exact: true })).toHaveCount(0)
    await expect(send).toBeDisabled()
    await expect(other.getByRole('dialog', { name: 'Comentários de Destino fixo' })).toBeVisible()
    await input.press('Enter')
    await expect(input).toHaveValue('Somente no projeto')
    await action('redo')
    await expect(send).toBeEnabled()
    await send.click()
    await expect(other.getByRole('dialog').getByText('Somente no projeto', { exact: true })).toBeVisible()
    const inbox = await page.evaluate(() => {
      const { rea } = window as unknown as { rea: DesktopApi }
      return rea.comments.listForProject(null)
    })
    expect(inbox).toMatchObject({ ok: true, data: [] })
    await other.close()
  } finally {
    await closeApp(handle)
  }
})
