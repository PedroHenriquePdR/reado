import { expect, test, type Locator, type Page } from '@playwright/test'
import Database from 'better-sqlite3'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { IPC } from '../src/shared/ipc'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import {
  addTask, closeApp, createProfile, expectToast, hold, launchApp, openPreferences, runBackupExport,
  runBackupImport, type AppHandle
} from './helpers'

const button = (root: Page | Locator, name: string) => root.getByRole('button', { name, exact: true })
const list = (dialog: Locator) => dialog.getByRole('list', { name: 'Backups automáticos' })
const failure = 'Não foi possível gravar o backup.'
const partial = 'Backup parcial. 1 anexo ficou de fora.'
const log = (profile: string) => readFileSync(join(profile, 'logs', 'main.log'), 'utf8')

async function setFolder(page: Page, folder: string, auto = false) {
  const saved = await page.evaluate(async ({ folder, auto }) => {
    const api = (window as unknown as { rea: DesktopApi }).rea
    const result = await api.settings.update({ patch: { backupFolder: folder, autoBackup: auto } })
    if (!result.ok) throw new Error(result.error)
    return [result.data.backupFolder, result.data.autoBackup]
  }, { folder, auto })
  expect(saved).toEqual([folder, auto])
}

async function saveTo(h: AppHandle, target: string | null) {
  await h.app.evaluate(({ dialog }, path) => {
    dialog.showSaveDialog = async () => ({ canceled: path === null, filePath: path ?? '' })
  }, target)
}

test('E156: sem conseguir gravar, não confirma e aceita repetir na nova pasta', { tag: '@windows' }, async () => {
  const h = await launchApp()
  try {
    const { page, profile } = h
    await addTask(page, 'Levar na cópia')
    const blocked = join(profile, 'arquivo-no-lugar-da-pasta')
    writeFileSync(blocked, 'Anterior')
    await setFolder(page, blocked)
    const d = await openPreferences(page, 'Backups')
    await expect(d.getByText(blocked, { exact: true })).toBeVisible()
    const run = button(d, 'Fazer backup agora')
    const events = await page.evaluateHandle(() => {
      const received: unknown[] = []
      const api = (window as unknown as { rea: DesktopApi }).rea
      api.desktop.onBackupChanged(issue => received.push(issue))
      return received
    })
    await run.click()
    const result = page.locator('[data-kind]').filter({ hasText: /Backup feito\.|Não foi possível gravar o backup/ })
    await expect(result).toHaveText(new RegExp(failure), { timeout: 3000 })
    await expect(result).toHaveAttribute('role', 'alert')
    await expect(result).not.toContainText(blocked)
    await expect(page.getByText('Backup feito.', { exact: true })).toHaveCount(0)
    expect(readFileSync(blocked, 'utf8')).toBe('Anterior')
    await expect(run).toBeEnabled()
    const folder = join(profile, 'Cópias válidas')
    await setFolder(page, folder)
    await expect(d.getByText(folder, { exact: true })).toBeVisible()
    await run.click()
    await expectToast(page, 'Backup feito.')
    await expect(list(d).getByRole('listitem')).toHaveCount(1)
    const names = readdirSync(folder)
    expect(names).toHaveLength(1)
    expect(JSON.parse(readFileSync(join(folder, names[0]), 'utf8')).tables.tasks).toMatchObject([
      { content: 'Levar na cópia' }
    ])
    await expect(d).not.toContainText(failure)
    expect(await events.jsonValue()).toEqual([null, null])
  } finally {
    await closeApp(h)
  }
})

test('E156: nem uma resposta de sucesso sem caminho basta para confirmar o backup', async () => {
  const h = await launchApp()
  try {
    const folder = join(h.profile, 'Sem cópia')
    await setFolder(h.page, folder)
    const d = await openPreferences(h.page, 'Backups')
    const gate = await hold(h, h.page, IPC.backupRunNow)
    await button(d, 'Fazer backup agora').click()
    await gate.request()
    await gate.reply({ ok: true, data: { path: null, skipped: false } })
    await expect(h.page.getByRole('alert')).toContainText(failure, { timeout: 2000 })
    await expect(h.page.getByRole('status').filter({ hasText: 'Backup feito.' })).toHaveCount(0)
    expect(existsSync(folder)).toBe(false)
  } finally {
    await closeApp(h)
  }
})

test('E156: falha automática persiste em Backups e o sucesso seguinte limpa o aviso', async () => {
  const h = await launchApp()
  try {
    const { page, profile } = h
    const blocked = join(profile, 'indisponível')
    writeFileSync(blocked, 'Arquivo')
    await setFolder(page, blocked, true)
    const warning = page.getByRole('alert').filter({ hasText: failure })
    await expect(warning).toBeVisible({ timeout: 3000 })
    await button(warning, 'Fechar aviso').click()
    const d = await openPreferences(page, 'Backups')
    await expect(d).toContainText(failure)
    await expect(button(d, 'Backup automático')).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')
    await expect(d).toBeHidden()
    await openPreferences(page, 'Backups')
    await expect(d).toContainText(failure)
    const destination = join(profile, 'Nova')
    await setFolder(page, destination, true)
    await expect(d.getByText(destination, { exact: true })).toBeVisible()
    await expect(d).not.toContainText(failure)
    await expect(list(d).getByRole('button', { name: 'Mostrar na pasta' })).toHaveCount(1)
    expect(readdirSync(destination)).toHaveLength(1)
  } finally {
    await closeApp(h)
  }
})

test('E156: cancelar Exportar é silencioso e o erro de destino não divulga o caminho', async () => {
  const h = await launchApp(undefined, { language: 'en' })
  try {
    const { page, profile } = h
    const blocked = join(profile, 'private-marker')
    writeFileSync(blocked, 'Keep')
    await page.keyboard.press('Control+,')
    const settings = page.getByRole('dialog', { name: 'Settings' })
    await button(settings.getByRole('navigation'), 'Backups').click()
    const action = button(settings, 'Export')
    await saveTo(h, null)
    await action.click()
    await expect(action).toBeEnabled()
    await expect(page.locator('[data-kind="error"], [data-kind="success"]')).toHaveCount(0)
    await saveTo(h, join(blocked, 'file.json'))
    await action.click()
    const alert = page.getByRole('alert')
    await expect(alert).toContainText('Could not save the backup.', { timeout: 3000 })
    await expect(alert).not.toContainText('private-marker')
    expect(log(profile)).not.toContain('private-marker')
    expect(readFileSync(blocked, 'utf8')).toBe('Keep')
    await expect(action).toBeEnabled()
  } finally {
    await closeApp(h)
  }
})

test('E156: uma cópia parcial mantém o anexo disponível e a identificação na lista', async () => {
  const profile = createProfile()
  const file = join(profile, 'original.json')
  writeFileSync(file, new BackupBuilder()
    .task('t', 'Anexos').comment('c', 't', 'Nota')
    .attachment('a', 'c', 'primeiro.txt', 'Original')
    .attachment('b', 'c', 'segundo.txt', 'Outro').toJSON())
  runBackupImport(profile, file)
  const db = new Database(join(profile, 'reado.db'))
  try {
    expect(db.prepare("UPDATE attachments SET file_path = ? WHERE id = 'b'").run(
      join(profile, 'attachments', 'b-inexistente.txt')).changes).toBe(1)
  } finally {
    db.close()
  }
  const cli = join(profile, 'cli.json')
  runBackupExport(profile, cli)
  const h = await launchApp(profile)
  try {
    const { page } = h
    const folder = join(profile, 'Pasta')
    await setFolder(page, folder)
    const d = await openPreferences(page, 'Backups')
    const manual = join(profile, 'manual.json')
    await saveTo(h, manual)
    await button(d, 'Exportar').click()
    const warning = page.getByRole('alert').filter({ hasText: partial })
    await expect(warning).toBeVisible({ timeout: 2500 })
    await expect(page.getByText('Backup exportado com sucesso')).toHaveCount(0)
    await button(warning, 'Fechar aviso').click()
    await button(d, 'Fazer backup agora').click()
    await expect(warning).toBeVisible()
    await expect(page.getByText('Backup feito.', { exact: true })).toHaveCount(0)
    const names = readdirSync(folder)
    expect(names).toHaveLength(1)
    expect(names[0]).toMatch(/\.partial\.json$/)
    for (const path of [cli, manual, join(folder, names[0])]) {
      const copy = JSON.parse(readFileSync(path, 'utf8'))
      expect(copy.omittedAttachments).toBe(1)
      expect(copy.tables.attachments.map((item: { id: string }) => item.id)).toEqual(['a'])
      expect(Object.keys(copy.files)).toEqual(['a'])
      expect(Buffer.from(copy.files.a.dataBase64, 'base64').toString()).toBe('Original')
    }
    expect(log(profile)).toContain(partial)
    await page.keyboard.press('Escape')
    await openPreferences(page, 'Backups')
    await page.setViewportSize({ width: 600, height: 480 })
    const row = list(d).getByRole('listitem')
    await expect(row).toContainText('Parcial')
    const reveal = button(row, 'Mostrar na pasta')
    await reveal.focus()
    await expect(reveal).toBeFocused()
    await expect(reveal).toBeInViewport({ ratio: 1 })
    await expect.poll(() => row.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  } finally {
    await closeApp(h)
  }
})

test('E156: a resposta antiga não recoloca as cópias de outra pasta na janela', async () => {
  const h = await launchApp()
  try {
    const { page, profile } = h
    const a = join(profile, 'A')
    const b = join(profile, 'B')
    mkdirSync(a)
    mkdirSync(b)
    for (const day of ['01', '02']) {
      writeFileSync(join(a, 'ReaDo-backup-2020-01-' + day + 'T00-00-00-000Z.json'), '{}')
    }
    await setFolder(page, a)
    const stale = await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.desktop.listAutomaticBackups())
    expect(stale.ok).toBe(true)
    if (stale.ok) expect(stale.data.files).toHaveLength(2)
    const pending = h.app.waitForEvent('window')
    await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.desktop.openWindow('inbox'))
    const other = await pending
    await expect(other.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible()
    const gate = await hold(h, page, IPC.backupListAutomatic)
    const d = await openPreferences(page, 'Backups')
    await gate.request()
    await gate.release()
    await setFolder(other, b)
    await expect(d.getByText(b, { exact: true })).toBeVisible()
    await button(d, 'Fazer backup agora').click()
    await expectToast(page, 'Backup feito.')
    const rows = list(d).getByRole('listitem')
    await expect(rows).toHaveCount(1)
    await expect(button(rows, 'Mostrar na pasta')).toBeVisible()
    await gate.reply(stale)
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await expect(rows).toHaveCount(1)
    await expect(button(rows, 'Mostrar na pasta')).toBeVisible()
    expect(readdirSync(b)).toHaveLength(1)
  } finally {
    await closeApp(h)
  }
})

test('E156: Mostrar na pasta não troca o destino de um arquivo homônimo', async () => {
  const h = await launchApp()
  try {
    const { profile, page } = h
    const name = 'ReaDo-backup-2020-01-01T00-00-00-000Z.json'
    const a = join(profile, 'A')
    const b = join(profile, 'B')
    for (const path of [a, b]) {
      mkdirSync(path)
      writeFileSync(join(path, name), '{}')
    }
    await setFolder(page, a)
    await h.app.evaluate(({ shell }) => {
      const calls: string[] = []
      ;(globalThis as { __backupCalls?: string[] }).__backupCalls = calls
      shell.showItemInFolder = path => { calls.push(path) }
    })
    await setFolder(page, b)
    const show = (folder: string) => page.evaluate(({ name, folder }) =>
      (window as unknown as { rea: DesktopApi }).rea.desktop.showBackupFile(name, folder), { name, folder })
    const calls = () => h.app.evaluate(() => (globalThis as { __backupCalls?: string[] }).__backupCalls)
    expect(await show(a)).toMatchObject({ ok: false, code: 'backup.changedFolder' })
    expect(await calls()).toEqual([])
    expect(await show(b)).toMatchObject({ ok: true })
    expect(await calls()).toEqual([join(b, name)])
  } finally {
    await closeApp(h)
  }
})

test('E156: desligar mantém o aviso na mesma pasta até a nova tentativa conseguir gravar', async () => {
  const h = await launchApp()
  try {
    const { page, profile } = h
    const folder = join(profile, 'Mesmo destino')
    mkdirSync(folder)
    const denied = await h.app.evaluateHandle(() => {
      const fs = process.getBuiltinModule('fs')
      const open = fs.openSync
      fs.openSync = (path, ...args) => {
        if (String(path).includes('.json.tmp')) throw Object.assign(new Error('marcador-privado'), { code: 'ENOSPC' })
        return open(path, ...args)
      }
      return () => { fs.openSync = open }
    })
    await setFolder(page, folder, true)
    const d = await openPreferences(page, 'Backups')
    await expect(d).toContainText('Libere espaço')
    await setFolder(page, folder, false)
    await expect(button(d, 'Backup automático')).toHaveAttribute('aria-pressed', 'false')
    await expect(d).toContainText('Libere espaço')
    await page.keyboard.press('Escape')
    await expect(d).toBeHidden()
    await openPreferences(page, 'Backups')
    await expect(d).toContainText('Libere espaço', { timeout: 2400 })
    expect(readdirSync(folder)).toHaveLength(0)
    await denied.evaluate(restore => restore())
    await button(d, 'Fazer backup agora').click()
    await expectToast(page, 'Backup feito.')
    await expect(d).not.toContainText(failure)
    await expect(button(list(d), 'Mostrar na pasta')).toBeVisible()
    expect(readdirSync(folder)).toHaveLength(1)
    expect(log(profile)).not.toContain('marcador-privado')
  } finally {
    await closeApp(h)
  }
})

test('E156: até escolher o primeiro destino fica claro que o automático está aguardando', async () => {
  const h = await launchApp()
  try {
    const { page, profile } = h
    const folder = join(profile, 'Novo destino')
    const d = await openPreferences(page, 'Backups')
    const toggle = button(d, 'Backup automático')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    const pending = 'Escolha uma pasta para iniciar o backup automático.'
    await expect(d).toContainText(pending, { timeout: 1800 })
    await h.app.evaluate(({ dialog }, path) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
    }, folder)
    await button(d, 'Escolher').click()
    await expect(button(list(d), 'Mostrar na pasta')).toBeVisible()
    await expect(d).not.toContainText(pending)
    expect(readdirSync(folder)).toHaveLength(1)
  } finally {
    await closeApp(h)
  }
})

test('E156: recusas nativas de exportação, escolha e exibição não expõem mensagens privadas', async () => {
  const h = await launchApp()
  try {
    const { page, profile } = h
    await setFolder(page, join(profile, 'Destino válido'), true)
    const d = await openPreferences(page, 'Backups')
    await h.app.evaluate(({ dialog, shell }) => {
      const fail = () => { throw new Error('marcador-privado') }
      dialog.showSaveDialog = async () => fail()
      dialog.showOpenDialog = async () => fail()
      shell.showItemInFolder = fail
    })
    for (const [name, expected] of [
      ['Exportar', failure], ['Escolher', 'Não foi possível escolher a pasta.'],
      ['Mostrar na pasta', 'Esta cópia não está mais disponível.']
    ]) {
      const action = button(d, name)
      await action.click()
      const alert = page.getByRole('alert')
      await expect(alert).toContainText(expected, { timeout: 2000 })
      await expect(alert).not.toContainText('marcador-privado')
      await expect(action).toBeEnabled()
      await button(alert, 'Fechar aviso').click()
    }
    expect(log(profile)).not.toContain('marcador-privado')
  } finally {
    await closeApp(h)
  }
})

test('E156: a confirmação tardia identifica a pasta anterior depois de uma troca entre janelas', async () => {
  const h = await launchApp()
  try {
    const { page, profile } = h
    const a = join(profile, 'Primeira')
    const b = join(profile, 'Segunda')
    await setFolder(page, a)
    const pending = h.app.waitForEvent('window')
    await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.desktop.openWindow('inbox'))
    const other = await pending
    await expect(other.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible()
    const gate = await hold(h, page, IPC.backupRunNow)
    const d = await openPreferences(page, 'Backups')
    const run = button(d, 'Fazer backup agora')
    await run.click()
    await gate.request()
    expect(await gate.input()).toBe(a)
    const saved = await other.evaluate(folder =>
      (window as unknown as { rea: DesktopApi }).rea.desktop.backupNow(folder), a)
    expect(saved.ok).toBe(true)
    expect(readdirSync(a)).toHaveLength(1)
    await setFolder(other, b)
    await expect(d.getByText(b, { exact: true })).toBeVisible()
    await gate.reply(saved)
    await expectToast(page, 'Backup feito na pasta anterior.')
    await expect(page.getByText('Backup feito.', { exact: true })).toHaveCount(0)
    await expect(run).toBeEnabled()
    await expect(list(d)).toHaveText('Nenhum backup automático ainda.')
    expect(existsSync(b)).toBe(false)
  } finally {
    await closeApp(h)
  }
})
