import { expect, test, type Locator, type Page } from '@playwright/test'
import Database from 'better-sqlite3'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { EVENTS, IPC } from '../src/shared/ipc'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import {
  addTask, closeApp, createProfile, expectToast, hold, launchApp, openPreferences, runBackupExport,
  runBackupImport, runCliReport, runCliStatus, type AppHandle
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

function incompleteSource(profile: string): string {
  const source = new BackupBuilder()
    .task('t', 'Chegou').task('u', 'Outra')
    .comment('c', 't', 'Nota')
    .attachment('a', 'c', 'presente.txt', 'Preservado')
    .attachment('b', 'c', 'ausente.txt', 'Sem os bytes')
    .build()
  delete source.files.b
  for (const task of source.tables.tasks) task['marcador-privado'] = 'Não imprimir'
  const path = join(profile, 'renomeado-privado.json')
  writeFileSync(path, JSON.stringify({ ...source, omittedAttachments: 3 }))
  return path
}

const sourceWarning = 'O arquivo de origem já omitia 3 anexos.'
const missingWarning = '1 anexo sem conteúdo registrado ficou de fora.'
const columnWarning = '1 coluna desconhecida foi ignorada.'
const safetyWarning = 'A cópia de segurança anterior ficou sem 1 anexo.'
const noSafety = 'Não foi possível guardar a cópia de segurança antes da mescla.'

async function openFile(h: AppHandle, path: string | null) {
  await h.app.evaluate(({ dialog }, target) => {
    dialog.showOpenDialog = async () => ({ canceled: !target, filePaths: target ? [target] : [] })
  }, path)
}

async function choose(h: AppHandle, mode: 'importar' | 'mesclar', path: string | null) {
  await openFile(h, path)
  const d = await openPreferences(h.page, 'Backups')
  await button(d, mode === 'importar' ? 'Importar' : 'Mesclar').click()
  return d
}

async function recover(h: AppHandle, mode: 'importar' | 'mesclar', path: string) {
  const d = await choose(h, mode, path)
  await button(h.page.getByRole('alertdialog'), mode === 'importar' ? 'Importar e substituir' : 'Mesclar dados').click()
  return d
}

function contents(profile: string) {
  const db = new Database(join(profile, 'reado.db'), { readonly: true })
  try {
    expect(db.pragma('integrity_check', { simple: true })).toBe('ok')
    expect(db.pragma('foreign_key_check')).toEqual([])
    return {
      tasks: db.prepare('SELECT content FROM tasks ORDER BY content').pluck().all(),
      bytes: (db.prepare('SELECT file_path FROM attachments ORDER BY id').pluck().all() as string[])
        .map(path => readFileSync(path, 'utf8'))
    }
  } finally {
    db.close()
  }
}

for (const mode of ['importar', 'mesclar'] as const) {
  test('E157: ao ' + mode + ', o aviso reúne as quatro categorias e sobrevive à navegação', async () => {
    const profile = createProfile()
    const prior = join(profile, 'anterior.json')
    writeFileSync(prior, new BackupBuilder().task('local', 'Anterior')
      .comment('local-c', 'local', 'Nota')
      .attachment('local-a', 'local-c', 'local.txt', 'Original')
      .toJSON())
    runBackupImport(profile, prior)
    const db = new Database(join(profile, 'reado.db'))
    try {
      expect(db.prepare('UPDATE attachments SET file_path=?').run(join(profile, 'attachments', 'local-a-sumiu.txt')).changes)
        .toBe(1)
    } finally {
      db.close()
    }
    const path = incompleteSource(profile)
    const h = await launchApp(profile)
    try {
      const { page } = h
      const d = await recover(h, mode, path)
      await expect(d).toBeHidden()
      const alert = page.getByRole('alert')
      await expect(alert).toContainText(sourceWarning, { timeout: 2500 })
      await expect(alert).toContainText(missingWarning)
      await expect(alert).toContainText(columnWarning)
      await expect(alert).toContainText(safetyWarning)
      await expect(alert).not.toContainText('privado')
      await expect(page.getByRole('status').filter({ hasText: /Backup importado|Backup mesclado/ })).toHaveCount(0)
      if (mode === 'mesclar') await expect(alert).toContainText('2 tarefa')
      const files = readdirSync(join(profile, 'backups', 'pre-import'))
      expect(files.filter(name => name.endsWith('.partial.json'))).toHaveLength(1)
      expect(log(profile)).not.toContain('privado')
      const current = new Database(join(profile, 'reado.db'), { readonly: true })
      try {
        const saved = current.prepare("SELECT file_path FROM attachments WHERE id='a'").pluck().get() as string
        expect(readFileSync(saved, 'utf8')).toBe('Preservado')
        expect(current.prepare("SELECT 1 FROM attachments WHERE id='b'").get()).toBeUndefined()
        const tasks = current.prepare('SELECT content FROM tasks ORDER BY content').pluck().all()
        expect(tasks).toEqual(mode === 'mesclar' ? ['Anterior', 'Chegou', 'Outra'] : ['Chegou', 'Outra'])
        expect(current.pragma('foreign_key_check')).toEqual([])
      } finally {
        current.close()
      }
      await button(alert, 'Fechar aviso').click()
      if (mode === 'mesclar') {
        await recover(h, 'mesclar', path)
        await expect(alert).toContainText('0 tarefa')
        await expect(alert).toContainText(sourceWarning)
        await expect(alert).not.toContainText(missingWarning)
      }
    } finally {
      await closeApp(h)
    }
  })

  test('E157: a CLI ao ' + mode + ' indica perdas sem registrar dados de origem', async () => {
    const profile = createProfile()
    const path = incompleteSource(profile)
    const cli = runCliReport(profile, [(mode === 'mesclar' ? '--merge-backup=' : '--import-backup=') + path])
    const h = await launchApp(profile)
    try {
      expect(contents(profile)).toEqual({ tasks: ['Chegou', 'Outra'], bytes: ['Preservado'] })
      expect(cli.status).toBe(0)
      for (const output of [cli.stderr, log(profile)]) {
        expect(output).toContain(sourceWarning)
        expect(output).toContain(missingWarning)
        expect(output).toContain(columnWarning)
        expect(output).not.toContain('privado')
        expect(output).not.toContain('Não imprimir')
      }
      expect(cli.stdout).not.toContain('privado')
    } finally {
      await closeApp(h)
    }
  })
}

test('E157: sem cópia prévia a mescla avisa e preserva os dados anteriores', async () => {
  const h = await launchApp()
  try {
    const { page, profile } = h
    await addTask(page, 'Anterior')
    mkdirSync(join(profile, 'backups'), { recursive: true })
    const blocker = join(profile, 'backups', 'pre-import')
    writeFileSync(blocker, 'Manter', { flag: 'wx' })
    const file = join(profile, 'nova.json')
    writeFileSync(file, new BackupBuilder().task('nova', 'Nova').toJSON())
    await recover(h, 'mesclar', file)
    const alert = page.getByRole('alert')
    await expect(alert).toContainText(noSafety, { timeout: 2500 })
    await expect(alert).toContainText('1 tarefa')
    expect(readFileSync(blocker, 'utf8')).toBe('Manter')
    expect(contents(profile).tasks).toEqual(['Anterior', 'Nova'])
  } finally {
    await closeApp(h)
  }
})

test('E157: falhas nativas da recuperação e dados inválidos não expõem conteúdo nem alteram o banco', async () => {
  const h = await launchApp()
  try {
    const { page, app, profile } = h
    await addTask(page, 'Anterior')
    const path = join(profile, 'marcador-privado.json')
    const source = new BackupBuilder().task('t', 'Recusada').build()
    writeFileSync(path, JSON.stringify({ ...source, tables: { ...source.tables, 'marcador-privado': false } }))
    for (const mode of ['importar', 'mesclar'] as const) {
      const d = await choose(h, mode, path)
      await expect(d).toBeVisible()
      const alert = page.getByRole('alert')
      await expect(alert).toContainText('O arquivo de backup é inválido', { timeout: 2000 })
      await expect(alert).not.toContainText('privado')
      await button(alert, 'Fechar aviso').click()
      await app.evaluate(({ dialog }) => {
        dialog.showOpenDialog = async () => { throw new Error('marcador-privado') }
      })
      await button(d, mode === 'importar' ? 'Importar' : 'Mesclar').click()
      await expect(page.getByRole('alertdialog')).toHaveCount(0)
      await expect(alert).toContainText('Não foi possível abrir o backup.')
      await expect(alert).not.toContainText('privado')
      await button(alert, 'Fechar aviso').click()
      await page.keyboard.press('Escape')
      await expect(d).toBeHidden()
    }
    expect(log(profile)).not.toContain('privado')
    expect(contents(profile)).toEqual({ tasks: ['Anterior'], bytes: [] })
    await closeApp(h, true)
    expect(runCliStatus(profile, ['--import-backup=' + path])).toBe(1)
    expect(log(profile)).not.toContain('privado')
    expect(contents(profile)).toEqual({ tasks: ['Anterior'], bytes: [] })
  } finally {
    await closeApp(h)
  }
})

test('E157: o cancelamento é silencioso e uma resposta tardia não fecha outra abertura', async () => {
  const h = await launchApp()
  try {
    const { page, profile } = h
    const d = await choose(h, 'importar', null)
    await expect(button(d, 'Importar')).toBeEnabled()
    await expect(page.locator('[data-kind="error"], [data-kind="success"]')).toHaveCount(0)
    const gate = await hold(h, page, IPC.backupApply)
    await openFile(h, incompleteSource(profile))
    await button(d, 'Importar').click()
    await button(page.getByRole('alertdialog'), 'Importar e substituir').click()
    await gate.request()
    await page.keyboard.press('Escape')
    await expect(d).toBeHidden()
    await openPreferences(page, 'Backups')
    await gate.reply({ ok: true, data: {
      imported: true,
      warnings: { sourceOmissions: 0, missingAttachments: 0, ignoredColumns: 0, safety: { kind: 'complete' } }
    } })
    await expectToast(page, 'Backup importado. O app foi atualizado.')
    await expect(d).toBeVisible({ timeout: 1800 })
    await expect(button(d, 'Importar')).toBeEnabled()
  } finally {
    await closeApp(h)
  }
})

test('E157: a versão em inglês separa o anexo ausente e preserva um arquivo vazio', async () => {
  const h = await launchApp(undefined, { language: 'en' })
  try {
    const { page, profile } = h
    const path = join(profile, 'content.json')
    const data = new BackupBuilder().task('t', 'Task').comment('c', 't', 'Comment')
      .attachment('a', 'c', 'empty.txt', '').attachment('b', 'c', 'missing.txt', 'Data').build()
    delete data.files.b
    writeFileSync(path, JSON.stringify(data))
    await openFile(h, path)
    await page.keyboard.press('Control+,')
    const settings = page.getByRole('dialog', { name: 'Settings' })
    await button(settings.getByRole('navigation'), 'Backups').click()
    await button(settings, 'Import').click()
    const preview = page.getByRole('alertdialog')
    await expect(preview).toContainText('Attachments checked (1) · 0 bytes · Empty (1)')
    await button(preview, 'Import and replace').click()
    const alert = page.getByRole('alert')
    await expect(alert).toContainText('1 attachment had no stored data and was skipped.', { timeout: 2500 })
    await expect(alert).not.toContainText('2 attachments')
    expect(contents(profile)).toEqual({ tasks: ['Task'], bytes: [''] })
  } finally {
    await closeApp(h)
  }
})

test('E157 e E159: a seleção tardia não substitui a prévia da nova abertura', async () => {
  const h = await launchApp()
  try {
    const { page, profile } = h
    const file = incompleteSource(profile)
    const gate = await h.app.evaluateHandle(({ dialog }, path) => {
      let release!: () => void
      const choice = new Promise<void>(resolve => { release = resolve })
      let requested = false
      dialog.showOpenDialog = async () => {
        requested = true
        await choice
        return { canceled: false, filePaths: [path] }
      }
      return { requested: () => requested, release }
    }, file)
    const d = await openPreferences(page, 'Backups')
    await button(d, 'Importar').click()
    await expect.poll(() => gate.evaluate(dialog => dialog.requested())).toBe(true)
    await page.keyboard.press('Escape')
    await expect(d).toBeHidden()
    await openPreferences(page, 'Backups')
    const next = join(profile, 'escolha-b.json')
    writeFileSync(next, new BackupBuilder().task('b', 'Escolha B').toJSON({ appVersion: '0.11.2' }))
    await openFile(h, next)
    await button(d, 'Mesclar').click()
    const current = page.getByRole('alertdialog', { name: 'Mesclar backup?' })
    await expect(current).toContainText('0.11.2')
    await gate.evaluate(dialog => dialog.release())
    // The main process handles this request after the first picker resumes.
    await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.desktop.listAutomaticBackups())
    await expect(current).not.toContainText(sourceWarning)
    expect(contents(profile)).toEqual({ tasks: [], bytes: [] })
    expect(existsSync(join(profile, 'backups', 'pre-import'))).toBe(false)
    await button(current, 'Mesclar dados').click()
    await expect(d).toBeHidden()
    expect(contents(profile)).toEqual({ tasks: ['Escolha B'], bytes: [] })
  } finally {
    await closeApp(h)
  }
})

test('E157: atender a janela extra sem fechar o painel nem tomar o foco para a janela principal', async () => {
  const h = await launchApp()
  try {
    const { page, profile } = h
    const d = await openPreferences(page, 'Backups')
    const pending = h.app.waitForEvent('window')
    await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.desktop.openWindow('today'))
    const other = await pending
    await expect(other.getByRole('main').getByRole('heading', { level: 1 })).toContainText('Hoje')
    const main = await h.app.browserWindow(page)
    const calls = await main.evaluateHandle(target => {
      let focusCalls = 0
      const focus = target.focus.bind(target)
      target.focus = () => { focusCalls++; focus() }
      return () => focusCalls
    })
    const dialog = await recover({ ...h, page: other }, 'mesclar', incompleteSource(profile))
    await expect(dialog).toBeHidden()
    const alert = await expectToast(other, sourceWarning, 'alert')
    await expect(alert).toContainText(missingWarning)
    expect(contents(profile)).toEqual({ tasks: ['Chegou', 'Outra'], bytes: ['Preservado'] })
    expect(await calls.evaluate(read => read())).toBe(0)
    await expect(d).toBeVisible({ timeout: 1600 })
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(other.getByRole('main').getByRole('heading', { level: 1 })).toContainText('Entrada')
  } finally {
    await closeApp(h)
  }
})

test('E157: uma janela indisponível não altera o resultado confirmado nem impede atualizar as demais', async () => {
  const h = await launchApp()
  try {
    const { page, profile } = h
    const path = incompleteSource(profile)
    const pending = h.app.waitForEvent('window')
    await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.desktop.openWindow('inbox'))
    const other = await pending
    await expect(other.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible()
    await openFile(h, path)
    const target = await h.app.browserWindow(page)
    const attempts = await target.evaluateHandle((win, event) => {
      const send = win.webContents.send.bind(win.webContents)
      let count = 0
      win.webContents.send = (channel: string, ...args: unknown[]) => {
        if (channel === event) {
          count++
          throw new Error('marcador-privado')
        }
        send(channel, ...args)
      }
      return () => count
    }, EVENTS.tasksChanged)
    const preview = await previewKey(page, 'restore')
    expect(await attempts.evaluate(read => read())).toBe(0)
    const result = await applyKey(page, preview)
    expect(await attempts.evaluate(read => read())).toBe(1)
    expect(contents(profile)).toEqual({ tasks: ['Chegou', 'Outra'], bytes: ['Preservado'] })
    expect(result).toMatchObject({ ok: true, data: { imported: true,
      warnings: { sourceOmissions: 3, missingAttachments: 1, ignoredColumns: 1 } } })
    expect(JSON.stringify(result)).not.toContain('marcador-privado')
    expect(log(profile)).not.toContain('marcador-privado')
    await expect(other.getByRole('main').getByText('Chegou', { exact: true })).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

for (const action of ['export', 'import', 'merge']) {
  test('E157: o comando de ' + action + ' recusa um perfil já aberto sem confirmar nem alterar dados', async () => {
    const h = await launchApp()
    try {
      const { page, profile } = h
      await addTask(page, 'Anterior')
      const file = join(profile, 'marcador-privado.json')
      const input = new BackupBuilder().task('t', 'Não aplicar').toJSON()
      if (action !== 'export') writeFileSync(file, input)
      const result = runCliReport(profile, ['--' + action + '-backup=' + file])
      expect(result.status).toBe(1)
      expect(result.stderr).toContain('Feche o ReaDo e tente de novo.')
      expect(result.stderr + result.stdout).not.toContain('marcador-privado')
      expect(contents(profile)).toEqual({ tasks: ['Anterior'], bytes: [] })
      if (action === 'export') expect(existsSync(file)).toBe(false)
      else expect(readFileSync(file, 'utf8')).toBe(input)
      await expect(page.getByRole('main').getByText('Anterior', { exact: true })).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

test('E157b: ao exportar, um nome reservado explica a recusa e permite tentar outro', async () => {
  const h = await launchApp(undefined, { language: 'en' })
  try {
    const { page, profile } = h
    const folder = join(profile, 'private-marker')
    mkdirSync(folder)
    await setFolder(page, folder)
    const existing = join(folder, 'ReaDo-backup-2026-01-01T00-00-00-000Z.json')
    writeFileSync(existing, 'Keep')
    await page.keyboard.press('Control+,')
    const settings = page.getByRole('dialog', { name: 'Settings' })
    await button(settings.getByRole('navigation'), 'Backups').click()
    const action = button(settings, 'Export')
    await saveTo(h, existing)
    await action.click()
    const alert = page.getByRole('alert')
    await expect(alert).toContainText('This file name is reserved', { timeout: 3000 })
    expect(readFileSync(existing, 'utf8')).toBe('Keep')
    await expect(alert).not.toContainText('private-marker')
    expect(log(profile)).not.toContain('private-marker')
    const manual = join(folder, 'ReaDo-backup-2026-01-01.json')
    await saveTo(h, manual)
    await action.click()
    await expect(action).toBeEnabled()
    expect(JSON.parse(readFileSync(manual, 'utf8')).formatVersion).toBe(2)
    await expect(settings.getByRole('list', { name: 'Automatic backups' }).getByRole('button', { name: 'Show in folder' })).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

test('E157b: a CLI recusa o nome da cópia prévia sem divulgar o caminho', async () => {
  const profile = createProfile()
  const folder = join(profile, 'privado')
  mkdirSync(folder)
  const target = join(folder, 'ReaDo-pre-import-2026-01-01T00-00-00-000Z.partial.json')
  const cli = runCliReport(profile, ['--export-backup=' + target])
  const h = await launchApp(profile)
  try {
    expect(cli.status).toBe(1)
    expect(existsSync(target)).toBe(false)
    for (const output of [cli.stderr, log(profile)]) {
      expect(output).toContain('Este nome de arquivo é reservado')
      expect(output).not.toContain('privado')
    }
  } finally {
    await closeApp(h)
  }
})

for (const theme of ['light', 'dark'] as const) {
  test('E159: prévia por teclado em 600 × 480 e cancelamento sem gravar, ' + theme, async () => {
    const h = await launchApp()
    try {
      const { page, profile } = h
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await addTask(page, 'Preservada')
      const path = incompleteSource(profile)
      await openFile(h, path)
      const prefs = await openPreferences(page, 'Backups')
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 600, height: 480, deviceScaleFactor: 1, mobile: false, screenWidth: 600, screenHeight: 480
      })
      const action = button(prefs, 'Importar')
      await action.focus()
      await page.keyboard.press('Enter')
      const preview = page.getByRole('alertdialog', { name: 'Importar backup?' })
      await expect(preview).toBeVisible()
      await expect(preview).toContainText(sourceWarning, { timeout: 2000 })
      await expect(preview).toContainText('0.4.0')
      await expect(preview).not.toContainText('privado')
      await expect(preview).not.toContainText('Chegou')
      await expect(preview.getByRole('row', { name: /Tarefas/ })).toContainText('2')
      const region = preview.getByRole('region')
      const cancel = button(preview, 'Cancelar')
      const apply = button(preview, 'Importar e substituir')
      await expect(cancel).toBeFocused()
      await expect(apply).toBeInViewport({ ratio: 1 })
      await expect(cancel).toBeInViewport({ ratio: 1 })
      expect(await preview.evaluate(el => [el.scrollWidth <= el.clientWidth, el.getBoundingClientRect().height <= 480]))
        .toEqual([true, true])
      await page.keyboard.press('Shift+Tab')
      await expect(region).toBeFocused()
      await page.keyboard.press('End')
      await expect.poll(() => region.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
      expect(await region.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      await page.keyboard.press('Escape')
      await expect(preview).toBeHidden()
      await expect(action).toBeFocused()
      expect(contents(profile)).toEqual({ tasks: ['Preservada'], bytes: [] })
      expect(existsSync(join(profile, 'backups', 'pre-import'))).toBe(false)
      await expect(page.locator('[data-kind="error"], [data-kind="success"]')).toHaveCount(0)
    } finally {
      await closeApp(h)
    }
  })
}

async function previewKey(page: Page, mode: 'restore' | 'merge') {
  const result = await page.evaluate(mode =>
    (window as unknown as { rea: DesktopApi }).rea.desktop.backupPreview(mode), mode)
  if (!result.ok || !result.data) throw new Error('Prévia esperada')
  expect(result.data.mode).toBe(mode)
  return { id: result.data.id, mode }
}

function applyKey(page: Page, key: { id: string; mode: 'restore' | 'merge' }) {
  return page.evaluate(key => (window as unknown as { rea: DesktopApi }).rea.desktop.backupApply(key), key)
}

/** Include local histories, settings, retention and all files, even orphans. */
function recoveryState(profile: string) {
  function files(...parts: string[]) {
    const dir = join(profile, ...parts)
    if (!existsSync(dir)) return null
    return readdirSync(dir).sort().map(name => [name, readFileSync(join(dir, name)).toString('base64')])
  }
  const db = new Database(join(profile, 'reado.db'), { readonly: true })
  try {
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").pluck().all() as string[]
    return {
      rows: Object.fromEntries(tables.map(table => [table, db.prepare(`SELECT * FROM "${table}" ORDER BY rowid`).all()])),
      attachments: files('attachments'), copies: files('backups', 'pre-import')
    }
  } finally {
    db.close()
  }
}

function replaceSameLength(file: string, value: string, stamp: Date) {
  const before = statSync(file)
  expect(before.size).toBe(Buffer.byteLength(value))
  expect(readFileSync(file, 'utf8')).not.toBe(value)
  writeFileSync(file, value)
  utimesSync(file, stamp, stamp)
  expect(statSync(file).mtimeMs).toBe(before.mtimeMs)
}

test('E159: prévia não autoriza outra operação, janela, arquivo ou estado local', async () => {
  const profile = createProfile()
  const prior = join(profile, 'anterior.json')
  writeFileSync(prior, new BackupBuilder().task('a', 'Inicial').comment('c', 'a', 'Local')
    .attachment('anexo', 'c', 'anexo.txt', 'local').toJSON())
  runBackupImport(profile, prior)
  const original = join(profile, 'marcador-privado.json')
  const data = new BackupBuilder().task('outra', 'Substituta').toJSON({ exportedAt: '2026-12-01T00:00:00.000Z' })
  writeFileSync(original, data)
  const attached = join(profile, 'attachments', readdirSync(join(profile, 'attachments'))[0])
  const stamp = new Date('2026-12-01T05:00:00Z')
  for (const file of [original, attached]) utimesSync(file, stamp, stamp)
  const h = await launchApp(profile)
  try {
    const { page } = h
    await addTask(page, 'Também fica')
    const pending = h.app.waitForEvent('window')
    await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.desktop.openWindow('inbox'))
    const other = await pending
    await expect(other.getByRole('main').getByText('Também fica', { exact: true })).toBeVisible()
    const owner = await h.app.browserWindow(page)
    const id = await owner.evaluate(target => target.id)
    await h.app.evaluate(({ dialog }, { expected, file }) => {
      dialog.showOpenDialog = async (parent: unknown) => {
        if ((parent as { id: number }).id !== expected) throw new Error('Janela errada')
        return { canceled: false, filePaths: [file] }
      }
    }, { expected: id, file: original })
    const keys = new Set<string>()
    const chooseNew = async () => {
      const key = await previewKey(page, 'restore')
      expect(keys.has(key.id)).toBe(false)
      keys.add(key.id)
      return key
    }
    const before = recoveryState(profile)
    expect(before.rows.change_log.length).toBeGreaterThan(0)
    expect(before.attachments).toHaveLength(1)
    expect(before.copies).toHaveLength(1)
    const refuse = async (sender: Page, key: Parameters<typeof applyKey>[1]) => {
      const state = recoveryState(profile)
      const result = await applyKey(sender, key)
      expect(result).toMatchObject({ ok: false, code: 'backup.expired' })
      expect(JSON.stringify(result)).not.toContain('privado')
      expect(recoveryState(profile)).toEqual(state)
    }
    const swapped = await chooseNew()
    await refuse(page, { ...swapped, mode: 'merge' })
    await refuse(page, swapped)
    await refuse(other, await chooseNew())
    const canceled = await chooseNew()
    expect(await page.evaluate(key =>
      (window as unknown as { rea: DesktopApi }).rea.desktop.backupCancel(key), canceled.id)).toEqual({ ok: true, data: true })
    await refuse(page, canceled)
    expect(recoveryState(profile)).toEqual(before)

    const differentExport = await chooseNew()
    replaceSameLength(original, data.replace('2026-12-01T', '2026-12-02T'), stamp)
    await refuse(page, differentExport)
    const differentBytes = await chooseNew()
    replaceSameLength(attached, 'LOCAL', stamp)
    await refuse(page, differentBytes)
    const differentSettings = await chooseNew()
    const value = await other.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.settings.update({ patch: { backupKeep: 7 } })
      return result.ok && result.data.backupKeep
    })
    expect(value).toBe(7)
    await refuse(page, differentSettings)
    const differentTasks = await chooseNew()
    await addTask(other, 'Em outra janela')
    await refuse(page, differentTasks)
    const hidden = await chooseNew()
    await owner.evaluate(target => { target.hide(); target.show() })
    await refuse(page, hidden)
    const reloading = await chooseNew()
    await page.reload()
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText('Hoje')
    await refuse(page, reloading)
    await page.getByRole('navigation').getByRole('button', { name: /^Entrada/ }).click()
    await expect(page.getByRole('main').getByText('Também fica', { exact: true })).toBeVisible()
    expect(recoveryState(profile).copies).toEqual(before.copies)
    expect(contents(profile).tasks).toContain('Em outra janela')
    const allowed = await chooseNew()
    const attempts = await page.evaluate(key => {
      const api = (window as unknown as { rea: DesktopApi }).rea.desktop
      return Promise.all([api.backupApply(key), api.backupApply(key)])
    }, allowed)
    expect(attempts.filter(result => result.ok)).toHaveLength(1)
    expect(attempts.filter(result => !result.ok)).toMatchObject([{ code: 'backup.expired' }])
    expect(JSON.stringify(attempts)).not.toMatch(/"path"|privado/)
    expect(contents(profile)).toEqual({ tasks: ['Substituta'], bytes: [] })
    expect(recoveryState(profile).copies).toHaveLength(2)
    await refuse(page, allowed)
  } finally {
    await closeApp(h)
  }
})

test('E159: duas mesclas conferem com a prévia, sem repetir tarefas, anexos ou etiquetas homônimas', async () => {
  const profile = createProfile()
  const old = join(profile, 'atual.json')
  writeFileSync(old, new BackupBuilder().label('local', 'Café').task('antes', 'Preservada').toJSON())
  runBackupImport(profile, old)
  const source = join(profile, 'marcador-privado.json')
  const data = new BackupBuilder().label('rotulo', 'cafe').task('nova', 'Chegou')
    .task('antes', 'Não substituir').taskLabel('nova', 'rotulo')
    .comment('c', 'nova', 'Texto').attachment('f', 'c', 'arquivo', 'novo')
    .row('external_refs', { entity: 'task', external_id: 'ext', local_id: 'nova' })
    .setting('backupKeep', 60).build()
  writeFileSync(source, JSON.stringify({ ...data, appVersion: 'privado', exportedAt: 'privado' }))
  const h = await launchApp(profile)
  try {
    const { page } = h
    await openFile(h, source)
    for (const n of [1, 0]) {
      const before = recoveryState(profile)
      const result = await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.desktop.backupPreview('merge'))
      if (!result.ok || !result.data) throw new Error('A mescla deve ser possível')
      const preview = result.data
      expect(JSON.stringify(preview)).not.toMatch(/privado|Chegou|Texto|"path"|dataBase64|file_path|Café|digest|fingerprint/i)
      expect(preview).toMatchObject({
        appVersion: null, exportedAt: null, mode: 'merge', files: { bytes: 4 * n, verified: n },
        summary: { labelsReused: 1, labels: 0, tasks: n, attachments: n, comments: n, taskLabels: n, skipped: n ? 1 : 5 }
      })
      expect(recoveryState(profile)).toEqual(before)
      const applied = await applyKey(page, { id: preview.id, mode: 'merge' })
      expect(applied).toMatchObject({ ok: true, data: { imported: true, summary: preview.summary, warnings: preview.warnings } })
      expect(recoveryState(profile).copies).toHaveLength(before.copies!.length + 1)
      expect(contents(profile)).toEqual({ tasks: ['Chegou', 'Preservada'], bytes: ['novo'] })
      const { rows } = recoveryState(profile)
      expect(rows.labels).toMatchObject([{ id: 'local' }])
      expect(rows.comments).toMatchObject([{ task_id: 'nova' }])
      expect(rows.task_labels).toEqual([{ task_id: 'nova', label_id: 'local' }])
    }
    expect(log(profile)).not.toContain('privado')
  } finally {
    await closeApp(h)
  }
})

test('E159: uma recusa consome a autorização mesmo se o destino voltar a funcionar', async () => {
  const h = await launchApp()
  try {
    const { page, profile } = h
    await addTask(page, 'Anterior')
    await openFile(h, incompleteSource(profile))
    const key = await previewKey(page, 'restore')
    const changed = await h.app.evaluateHandle(({ app }) => {
      const original = app.getPath
      const root = original.call(app, 'userData')
      app.getPath = key => key === 'userData' ? root + '/reado.db' : original.call(app, key)
      return () => { app.getPath = original }
    })
    try {
      expect(await applyKey(page, key)).toMatchObject({ ok: false, code: 'backup.preImportFailed' })
    } finally {
      await changed.evaluate(reset => reset())
    }
    expect(await applyKey(page, key)).toMatchObject({ ok: false, code: 'backup.expired' })
    expect(contents(profile).tasks).toEqual(['Anterior'])
    expect(existsSync(join(profile, 'backups', 'pre-import'))).toBe(false)
    expect(await applyKey(page, await previewKey(page, 'restore'))).toMatchObject({ ok: true })
    expect(recoveryState(profile).copies).toHaveLength(1)
  } finally {
    await closeApp(h)
  }
})

test('E159: duplo clique no botão aplica uma vez e conserva o resumo de itens da prévia', async () => {
  const profile = createProfile()
  const local = join(profile, 'anterior.json')
  writeFileSync(local, new BackupBuilder().task('existe', 'Preservar').toJSON())
  runBackupImport(profile, local)
  const path = join(profile, 'escolha.json')
  writeFileSync(path, new BackupBuilder().task('existe', 'Ignorar').task('nova', 'Chegou')
    .row('external_refs', { entity: 'task', local_id: 'existe', external_id: 'ext' })
    .setting('backupKeep', 90).toJSON())
  const h = await launchApp(profile)
  try {
    const { page } = h
    const d = await choose(h, 'mesclar', path)
    const preview = page.getByRole('alertdialog')
    await expect(preview).toContainText('Itens ignorados (1). O total exclui preferências e referências de origem.')
    for (const name of ['Tarefas', 'Preferências', 'Referências de origem']) {
      await expect(preview.getByRole('row', { name: new RegExp(name) })).toContainText('Ficam de fora 1')
    }
    const target = await h.app.browserWindow(page)
    const changes = await target.evaluateHandle((win, event) => {
      const send = win.webContents.send.bind(win.webContents)
      let count = 0
      win.webContents.send = (channel: string, ...args: unknown[]) => {
        if (channel === event) count++
        send(channel, ...args)
      }
      return () => count
    }, EVENTS.tasksChanged)
    await button(preview, 'Mesclar dados').evaluate(element => {
      const action = element as HTMLButtonElement
      action.click()
      action.click()
    })
    await expect(d).toBeHidden()
    const notice = await expectToast(page, 'Itens ignorados (1).')
    await expect(notice).toContainText('1 tarefa')
    expect(await changes.evaluate(read => read())).toBe(1)
    expect(recoveryState(profile).copies).toHaveLength(2)
    expect(contents(profile).tasks).toEqual(['Chegou', 'Preservar'])
    await expect(page.locator('[data-kind="error"]')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E159: o resultado da aplicação não fecha a seção aberta enquanto se aguardava a resposta', async () => {
  const h = await launchApp()
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.backupApply)
    const prefs = await recover(h, 'importar', incompleteSource(h.profile))
    await gate.request()
    const general = button(prefs.getByRole('navigation'), 'Geral')
    await general.click()
    await expect(prefs.getByRole('heading', { name: 'Geral' })).toBeVisible()
    await gate.reply({ ok: true, data: {
      imported: true,
      warnings: { sourceOmissions: 0, missingAttachments: 0, ignoredColumns: 0, safety: { kind: 'complete' } }
    } })
    await expectToast(page, 'Backup importado. O app foi atualizado.')
    await expect(prefs.getByRole('heading', { name: 'Geral' })).toBeVisible({ timeout: 1500 })
  } finally {
    await closeApp(h)
  }
})
