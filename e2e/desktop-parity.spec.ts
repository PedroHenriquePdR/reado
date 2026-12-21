import { expect, test, type Page } from '@playwright/test'
import Database from 'better-sqlite3'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { IPC } from '../src/shared/ipc'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, hold, launchApp, openPreferences, runBackupImport, type AppHandle } from './helpers'

type Action = 'quickAdd' | 'showApp'

async function bind(page: Page, kind: Action, accelerator: string | null) {
  return page.evaluate(async ({ kind, accelerator }) => {
    const api = (window as unknown as { rea: DesktopApi }).rea
    const result = await api.desktop.setShortcut(kind, accelerator)
    if (!result.ok) throw new Error(result.error)
    return result.data
  }, { kind, accelerator })
}

// Model OS contention in this Electron process only, independent of the
// desktop environment. The IPC, persisted settings and menus are real.
async function shortcuts(h: AppHandle, occupied: string[] = []) {
  await h.app.evaluate(({ globalShortcut }, occupied) => {
    globalShortcut.unregisterAll()
    const used = new Map<string, () => void>()
    const state = globalThis as { __registered?: Map<string, () => void> }
    state.__registered = used
    globalShortcut.unregisterAll = () => used.clear()
    globalShortcut.register = (key, action) => {
      if (occupied.includes(key) || used.has(key)) return false
      used.set(key, action)
      return true
    }
    globalShortcut.isRegistered = key => used.has(key)
  }, occupied)
}

function saved(profile: string, key: string) {
  const db = new Database(join(profile, 'reado.db'), { readonly: true })
  try {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined
    return row && JSON.parse(row.value)
  } finally {
    db.close()
  }
}

test('E154: conflitos de atalho nos dois sentidos conservam as ações anteriores', async () => {
  const h = await launchApp()
  try {
    await shortcuts(h)
    const { page } = h
    const quickAdd = 'Control+Alt+B'
    const showApp = 'Control+Alt+A'
    const original = { quickAdd, showApp, errors: {} }
    await bind(page, 'quickAdd', quickAdd)
    expect(await bind(page, 'showApp', showApp)).toEqual(original)
    expect(await bind(page, 'showApp', quickAdd)).toEqual({ ...original, errors: { showApp: 'conflict' } })
    expect(await bind(page, 'quickAdd', showApp)).toEqual({ ...original, errors: { quickAdd: 'conflict' } })
    expect(saved(h.profile, 'quickAddShortcut')).toBe(quickAdd)
    expect(saved(h.profile, 'showAppShortcut')).toBe(showApp)
    expect(await bind(page, 'quickAdd', null)).toEqual({ ...original, quickAdd: null })
  } finally {
    await closeApp(h)
  }
})

test('E154: o atalho alternativo não toma o lugar de Mostrar', async () => {
  const h = await launchApp()
  try {
    await shortcuts(h, ['Control+Space'])
    const quickAdd = 'Control+Alt+W'
    const showApp = 'Control+Shift+Space'
    await bind(h.page, 'quickAdd', quickAdd)
    expect(await bind(h.page, 'showApp', showApp)).toEqual({ quickAdd, showApp, errors: {} })
    const change = await bind(h.page, 'quickAdd', 'Control+Space')
    expect(change).toEqual({ quickAdd, showApp, errors: { quickAdd: 'taken' } })
    expect(saved(h.profile, 'quickAddShortcut')).toBe(quickAdd)
    expect(await bind(h.page, 'showApp', null)).toEqual({ quickAdd, showApp: null, errors: {} })
    expect(await bind(h.page, 'quickAdd', 'Control+Space')).toEqual({ quickAdd: showApp, showApp: null, fallback: true, errors: {} })
  } finally {
    await closeApp(h)
  }
})

test('E154: a bandeja acompanha a gravação e a limpeza dos dois atalhos', async () => {
  const h = await launchApp()
  try {
    await shortcuts(h)
    await h.app.evaluate(({ Tray }) => {
      const apply = Tray.prototype.setContextMenu
      Tray.prototype.setContextMenu = function (menu) {
        apply.call(this, menu)
        const state = globalThis as { __commands?: (string | null)[] }
        state.__commands = menu?.items.slice(0, 2).map(item => item.accelerator || null)
      }
    })
    const menu = () => h.app.evaluate(() => (globalThis as { __commands?: (string | null)[] }).__commands ?? [])
    await bind(h.page, 'showApp', 'Control+Alt+H')
    await bind(h.page, 'quickAdd', 'Control+Alt+G')
    await expect.poll(menu, { timeout: 2300 }).toEqual(['Control+Alt+H', 'Control+Alt+G'])
    await bind(h.page, 'quickAdd', null)
    await expect.poll(menu, { timeout: 2300 }).toEqual(['Control+Alt+H', null])
  } finally {
    await closeApp(h)
  }
})

async function compact(h: AppHandle) {
  const pending = h.app.waitForEvent('window', { timeout: 4000 })
  await showCompact(h)
  const page = await pending
  const field = page.getByRole('textbox', { name: 'Adicionar tarefa' })
  await expect(field).toBeVisible()
  return { page, field }
}

async function showCompact(h: AppHandle) {
  await h.app.evaluate(({ app }) => {
    app.emit('second-instance', {} as never, ['reado', 'reado://quick-add'], process.cwd(), {})
  })
}

test('E154: a janela global atualiza as etiquetas e ignora Enter mantido depois da sugestão', async () => {
  const h = await launchApp()
  try {
    const { page, field } = await compact(h)
    await field.fill('Pauta @Semin')
    const win = await h.app.browserWindow(page)
    await win.evaluate(w => w.hide())
    const id = await h.page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const r = await api.labels.create({ name: 'Seminário' })
      if (!r.ok) throw new Error(r.error)
      return r.data.id
    })
    await showCompact(h)
    await expect(field).toHaveText('Pauta @Semin')
    await expect(field).toBeFocused()
    const row = page.getByRole('option', { name: /Seminário/ })
    await expect(row).toBeVisible({ timeout: 2200 })
    await field.press('ArrowDown')
    // Explicitly select the refreshed label, including when another
    // option was already active while the window was hidden.
    if ((await row.getAttribute('aria-selected')) === 'false') await field.press('ArrowUp')
    await expect(row).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.down('Enter')
    await expect(page.getByRole('listbox')).toBeHidden()
    await page.keyboard.down('Enter')
    await page.keyboard.up('Enter')
    const snapshot = () => h.page.evaluate(async () => {
      const r = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      if (!r.ok) throw new Error(r.error)
      return { tasks: r.data.tasks.filter(t => t.content === 'Pauta').map(t => t.labelIds), labels: r.data.labels.length }
    })
    expect((await snapshot()).tasks).toHaveLength(0)
    await field.press('Enter')
    await expect.poll(snapshot).toEqual({ tasks: [[id]], labels: 1 })
  } finally {
    await closeApp(h)
  }
})

function withSettings(settings: Record<string, unknown>) {
  const profile = createProfile()
  const file = join(profile, 'desktop.json')
  writeFileSync(file, new BackupBuilder().setting('language', 'pt-BR').toJSON())
  runBackupImport(profile, file)
  const db = new Database(join(profile, 'reado.db'))
  try {
    const assign = db.prepare('INSERT OR REPLACE INTO settings(key, value) VALUES (?, ?)')
    for (const [key, value] of Object.entries(settings)) assign.run(key, JSON.stringify(value))
  } finally {
    db.close()
  }
  return profile
}

test('E154: reabrir após remover um monitor mantém a janela inteira acessível', async () => {
  const h = await launchApp(withSettings({
    windowState: { x: -3200, y: 2048, width: 1870, height: 1060, maximized: false }
  }))
  try {
    const fits = await h.app.evaluate(({ screen, BrowserWindow }) => {
      const rect = BrowserWindow.getAllWindows()[0].getBounds()
      return screen.getAllDisplays().some(({ workArea: a }) =>
        rect.x >= a.x && rect.y >= a.y && rect.x + rect.width <= a.x + a.width && rect.y + rect.height <= a.y + a.height
      )
    })
    expect(fits).toBe(true)
  } finally {
    await closeApp(h)
  }
})

test('E154: fechar sem bandeja encerra o app se só restar a janela global oculta', async () => {
  test.skip(process.platform === 'darwin', 'No macOS o app continua ativo sem janelas.')
  const h = await launchApp(withSettings({ stayInTray: false }))
  try {
    const { page } = await compact(h)
    const popup = await h.app.browserWindow(page)
    await popup.evaluate(w => w.hide())
    const main = await h.app.browserWindow(h.page)
    const closed = new Promise<boolean>(resolve => {
      h.app.once('close', () => resolve(true))
    })
    await main.evaluate(w => w.close()).catch(() => undefined)
    const exited = await Promise.race([closed, new Promise<boolean>(resolve => setTimeout(() => resolve(false), 3000))])
    expect(exited).toBe(true)
  } finally {
    await closeApp(h)
  }
})

test('E154: a Adição rápida identifica o conflito com Mostrar e conserva o atalho anterior', async () => {
  const h = await launchApp()
  try {
    await shortcuts(h)
    await bind(h.page, 'quickAdd', 'Control+Alt+A')
    await bind(h.page, 'showApp', 'Control+Alt+K')
    const prefs = await openPreferences(h.page, 'Desktop')
    const field = prefs.getByRole('button', { name: /^Adicionar tarefa de qualquer lugar/ })
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'A'])
    await field.click()
    await h.page.keyboard.press('Control+Alt+K')
    await expect(prefs.getByRole('alert')).toHaveText('Esse atalho já é o de Mostrar / ocultar o ReaDo.', { timeout: 1800 })
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'A'])
    expect(saved(h.profile, 'showAppShortcut')).toBe('Control+Alt+K')
    expect(saved(h.profile, 'quickAddShortcut')).toBe('Control+Alt+A')
  } finally {
    await closeApp(h)
  }
})

test('E154: o aviso de atalho alternativo só aparece ao substituir o padrão ocupado', async () => {
  const h = await launchApp()
  try {
    await shortcuts(h, ['Control+Space'])
    await bind(h.page, 'quickAdd', 'Control+Space')
    const prefs = await openPreferences(h.page, 'Desktop')
    const field = prefs.getByRole('button', { name: /^Adicionar tarefa de qualquer lugar/ })
    const hint = prefs.getByText(/Ctrl\+Espaço está em uso/)
    await expect(hint).toBeVisible()
    await field.click()
    await h.page.keyboard.press('Control+Alt+J')
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'J'])
    await expect(hint).toBeHidden({ timeout: 1800 })
    expect(saved(h.profile, 'quickAddShortcut')).toBe('Control+Alt+J')
  } finally {
    await closeApp(h)
  }
})

test('E154: uma consulta atrasada não substitui o novo atalho nas Configurações', async () => {
  const h = await launchApp()
  try {
    await shortcuts(h)
    const gate = await hold(h, h.page, IPC.desktopShortcuts)
    const prefs = await openPreferences(h.page, 'Desktop')
    await gate.request()
    // Only the initial snapshot is stale. A change arrives through the real service.
    await gate.release()
    const field = prefs.getByRole('button', { name: /^Mostrar \/ ocultar o ReaDo/ })
    await field.click()
    await h.page.keyboard.press('Control+Alt+F6')
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'F6'])
    expect(await gate.count()).toBe(1)
    await gate.reply({ ok: true, data: { quickAdd: null, showApp: 'Control+Alt+Z', errors: {} } })
    await prefs.getByRole('button', { name: /^Adicionar tarefa de qualquer lugar/ }).click()
    await h.page.keyboard.press('Escape')
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'F6'], { timeout: 1800 })
    expect(saved(h.profile, 'showAppShortcut')).toBe('Control+Alt+F6')
  } finally {
    await closeApp(h)
  }
})

async function extra(h: AppHandle) {
  const pending = h.app.waitForEvent('window', { timeout: 4000 })
  await h.page.evaluate(async () => {
    const r = await (window as unknown as { rea: DesktopApi }).rea.desktop.openWindow('inbox')
    if (!r.ok) throw new Error(r.error)
  })
  const page = await pending
  await expect(page.getByRole('navigation').first()).toBeVisible()
  return page
}

test('E154: fechar uma janela durante a gravação libera os atalhos globais', async () => {
  const h = await launchApp()
  try {
    await shortcuts(h)
    const key = 'Control+Alt+B'
    const registered = () => h.app.evaluate(({ globalShortcut }, key) => globalShortcut.isRegistered(key), key)
    await bind(h.page, 'quickAdd', key)
    expect(await registered()).toBe(true)
    const page = await extra(h)
    const prefs = await openPreferences(page, 'Desktop')
    await prefs.getByRole('button', { name: /^Mostrar \/ ocultar o ReaDo/ }).click()
    await expect.poll(registered).toBe(false)
    const win = await h.app.browserWindow(page)
    await win.evaluate(w => w.close())
    await expect.poll(registered, { timeout: 2200 }).toBe(true)
  } finally {
    await closeApp(h)
  }
})

test('E154: sem ícone de bandeja a janela principal pode encerrar', async () => {
  test.skip(process.platform === 'darwin', 'No macOS o app continua ativo sem janelas.')
  const h = await launchApp(withSettings({ stayInTray: true }))
  try {
    await h.app.evaluate(({ Tray }) => {
      Tray.prototype.setContextMenu = function () {
        this.destroy()
        ;(globalThis as { __destroyed?: boolean }).__destroyed = this.isDestroyed()
      }
    })
    await h.page.evaluate(async () => {
      const r = await (window as unknown as { rea: DesktopApi }).rea.tasks.create({ content: 'Atualizar a bandeja', dueDate: '2025-01-10' })
      if (!r.ok) throw new Error(r.error)
    })
    await expect.poll(() => h.app.evaluate(() =>
      (globalThis as { __destroyed?: boolean }).__destroyed ?? false), { timeout: 2700 }).toBe(true)
    const main = await h.app.browserWindow(h.page)
    const closed = new Promise<boolean>(resolve => { h.app.once('close', () => resolve(true)) })
    await main.evaluate(win => win.close()).catch(() => undefined)
    const exited = await Promise.race([closed, new Promise<boolean>(resolve => setTimeout(() => resolve(false), 3000))])
    expect(exited).toBe(true)
  } finally {
    await closeApp(h)
  }
})

test('E154: a pausa permanece até a última janela terminar de gravar', async () => {
  const h = await launchApp()
  try {
    await shortcuts(h)
    const key = 'Control+Alt+B'
    const registered = () => h.app.evaluate(({ globalShortcut }, key) => globalShortcut.isRegistered(key), key)
    const other = await extra(h)
    const pause = async (page: Page, paused: boolean) => {
      const actual = await page.evaluate(async paused => {
        const r = await (window as unknown as { rea: DesktopApi }).rea.desktop.pauseShortcuts(paused)
        if (!r.ok) throw new Error(r.error)
        return r.data.paused
      }, paused)
      expect(actual).toBe(paused)
    }
    await bind(h.page, 'quickAdd', key)
    await pause(h.page, true)
    await pause(other, true)
    await pause(h.page, false)
    expect(await registered()).toBe(false)
    await bind(h.page, 'showApp', 'Control+Alt+J')
    expect(await registered()).toBe(false)
    await pause(other, false)
    expect(await registered()).toBe(true)
    expect(await h.app.evaluate(({ globalShortcut }) => globalShortcut.isRegistered('Control+Alt+J'))).toBe(true)
    // Release in the opposite order, this time by closing the second window.
    await pause(h.page, true)
    await pause(other, true)
    const win = await h.app.browserWindow(other)
    await win.evaluate(w => w.close())
    await expect.poll(() => other.isClosed()).toBe(true)
    expect(await registered()).toBe(false)
    await pause(h.page, false)
    expect(await registered()).toBe(true)
  } finally {
    await closeApp(h)
  }
})

test('E154: as duas preferências de atalhos sobrevivem à reabertura do perfil', async () => {
  const first = await launchApp()
  const profile = first.profile
  const quickAdd = 'Control+Alt+F7'
  const showApp = 'Control+Alt+F8'
  try {
    await shortcuts(first)
    await bind(first.page, 'quickAdd', quickAdd)
    await bind(first.page, 'showApp', showApp)
  } finally {
    await closeApp(first, true)
  }
  const h = await launchApp(profile)
  try {
    const status = await h.page.evaluate(async () => {
      const r = await (window as unknown as { rea: DesktopApi }).rea.desktop.shortcuts()
      if (!r.ok) throw new Error(r.error)
      return r.data
    })
    for (const [kind, key] of [['quickAdd', quickAdd], ['showApp', showApp]] as const) {
      const active = await h.app.evaluate(({ globalShortcut }, key) => globalShortcut.isRegistered(key), key)
      expect(status[kind]).toBe(active ? key : null)
      if (!active) expect(status.errors[kind]).toBe('taken')
      expect(saved(profile, kind + 'Shortcut')).toBe(key)
    }
  } finally {
    await closeApp(h)
  }
})

test('E154: a janela extra continua ativa depois de fechar a principal sem bandeja', async () => {
  test.skip(process.platform === 'darwin', 'No macOS o app continua ativo sem janelas.')
  const h = await launchApp(withSettings({ stayInTray: false }))
  try {
    const other = await extra(h)
    const { page } = await compact(h)
    const popup = await h.app.browserWindow(page)
    await popup.evaluate(w => w.hide())
    const main = await h.app.browserWindow(h.page)
    await main.evaluate(w => w.close())
    await expect.poll(() => h.page.isClosed()).toBe(true)
    await expect(other.getByRole('heading', { level: 1 }).first()).toBeVisible()
    const created = await other.evaluate(async () =>
      (await (window as unknown as { rea: DesktopApi }).rea.tasks.create({ content: 'Outra janela' })).ok)
    expect(created).toBe(true)
    const closed = new Promise<boolean>(resolve => { h.app.once('close', () => resolve(true)) })
    const win = await h.app.browserWindow(other)
    await win.evaluate(w => w.close()).catch(() => undefined)
    const exited = await Promise.race([closed, new Promise<boolean>(resolve => setTimeout(() => resolve(false), 3000))])
    expect(exited).toBe(true)
  } finally {
    await closeApp(h)
  }
})

test('E154: uma janela registra o atalho e a outra volta ao valor inicial', async () => {
  const h = await launchApp()
  try {
    await shortcuts(h)
    const other = await extra(h)
    const there = await openPreferences(other, 'Desktop')
    const name = /^Mostrar \/ ocultar o ReaDo/
    const otherField = there.getByRole('button', { name })
    await expect(otherField).toHaveText('Gravar atalho')
    await h.page.bringToFront()
    const here = await openPreferences(h.page, 'Desktop')
    const field = here.getByRole('button', { name })
    await expect(field).toHaveText('Gravar atalho')
    await field.click()
    await h.page.keyboard.press('Control+Alt+F6')
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'F6'])
    await expect(otherField.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'F6'], { timeout: 2000 })
    await other.bringToFront()
    await there.getByRole('button', { name: /^Limpar o atalho de Mostrar/ }).click()
    await expect(otherField).toHaveText('Gravar atalho')
    expect(saved(h.profile, 'showAppShortcut')).toBeNull()
    await expect(field).toHaveText('Gravar atalho', { timeout: 2000 })
  } finally {
    await closeApp(h)
  }
})

test('E154: a ajuda aberta reflete a troca e a limpeza feitas em outra janela', async () => {
  const h = await launchApp()
  try {
    await shortcuts(h)
    await bind(h.page, 'quickAdd', 'Control+Alt+J')
    const other = await extra(h)
    const prefs = await openPreferences(other, 'Desktop')
    const field = prefs.getByRole('button', { name: /^Adicionar tarefa de qualquer lugar/ })
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'J'])
    await h.page.bringToFront()
    await h.page.keyboard.type('?')
    const help = h.page.getByRole('dialog', { name: 'Atalhos de teclado' })
    const group = help.getByRole('region', { name: 'Desktop' })
    await expect(group.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'J'])
    await other.bringToFront()
    await field.click()
    await other.keyboard.press('Control+Alt+G')
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'G'])
    await expect(group.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'G'], { timeout: 2000 })
    await prefs.getByRole('button', { name: /^Limpar o atalho de Adicionar/ }).click()
    await expect(group).toHaveCount(0, { timeout: 2000 })
    await expect(help).toBeVisible()
    expect(saved(h.profile, 'quickAddShortcut')).toBeNull()
  } finally {
    await closeApp(h)
  }
})

test('E154: a consulta anterior da ajuda não troca as teclas da nova preferência', async () => {
  const h = await launchApp()
  try {
    await shortcuts(h)
    const { page } = h
    await bind(page, 'quickAdd', 'Control+Alt+J')
    const other = await extra(h)
    await page.bringToFront()
    const gate = await hold(h, page, IPC.desktopQuickAddShortcut)
    const help = page.getByRole('dialog', { name: 'Atalhos de teclado' })
    const keys = help.getByRole('region', { name: 'Desktop' }).locator('kbd')
    await page.keyboard.type('?')
    await expect(help).toBeVisible()
    await gate.request()
    await gate.release()
    await bind(other, 'quickAdd', 'Control+Alt+G')
    await expect(keys).toHaveText(['Ctrl', 'Alt', 'G'], { timeout: 1800 })
    await gate.reply({ ok: true, data: { accelerator: 'Control+Alt+J' } })
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    await expect(keys).toHaveText(['Ctrl', 'Alt', 'G'], { timeout: 1500 })
  } finally {
    await closeApp(h)
  }
})

test('E154: fechar para a bandeja durante a gravação cancela a pausa', async () => {
  const h = await launchApp(withSettings({ stayInTray: true }))
  try {
    await shortcuts(h)
    const key = 'Control+Alt+B'
    const active = () => h.app.evaluate(({ globalShortcut }, key) => globalShortcut.isRegistered(key), key)
    await bind(h.page, 'quickAdd', key)
    const prefs = await openPreferences(h.page, 'Desktop')
    const record = prefs.getByRole('button', { name: /^Mostrar \/ ocultar o ReaDo/ })
    await record.click()
    await expect.poll(active).toBe(false)
    const win = await h.app.browserWindow(h.page)
    await win.evaluate(w => w.close())
    await expect.poll(() => win.evaluate(w => w.isVisible())).toBe(false)
    await expect.poll(active, { timeout: 2000 }).toBe(true)
    await win.evaluate(w => w.show())
    await expect(record).toHaveAttribute('aria-pressed', 'false')
  } finally {
    await closeApp(h)
  }
})

test('E154: uma pausa atrasada de uma janela já oculta não desregistra atalhos', async () => {
  const h = await launchApp()
  try {
    await shortcuts(h)
    const key = 'Control+Alt+J'
    await bind(h.page, 'quickAdd', key)
    const win = await h.app.browserWindow(h.page)
    await win.evaluate(w => w.hide())
    expect(await win.evaluate(w => w.isVisible())).toBe(false)
    const paused = await h.page.evaluate(async () => {
      const r = await (window as unknown as { rea: DesktopApi }).rea.desktop.pauseShortcuts(true)
      if (!r.ok) throw new Error(r.error)
      return r.data.paused
    })
    expect(await h.app.evaluate(({ globalShortcut }, key) => globalShortcut.isRegistered(key), key)).toBe(true)
    expect(paused).toBe(false)
  } finally {
    await closeApp(h)
  }
})

test('E154: Manter na bandeja acompanha a troca feita no menu e em Configurações', async () => {
  const h = await launchApp(withSettings({ stayInTray: true }))
  try {
    await h.app.evaluate(({ Tray }) => {
      const apply = Tray.prototype.setContextMenu
      Tray.prototype.setContextMenu = function (menu) {
        apply.call(this, menu)
        const item = menu?.items.find(entry => entry.type === 'checkbox' && entry.label === 'Manter na bandeja')
        if (!item) return
        const state = globalThis as { __stay?: boolean; __change?: () => void }
        state.__stay = item.checked
        state.__change = () => item.click()
      }
    })
    const trayChoice = () => h.app.evaluate(() => (globalThis as { __stay?: boolean }).__stay)
    const prefs = await openPreferences(h.page, 'Desktop')
    const toggle = prefs.getByRole('button', { name: 'Ficar na bandeja ao fechar' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await h.page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.tasks.create({ content: 'Conferir o menu', dueDate: '2025-01-10' })
      if (!result.ok) throw new Error(result.error)
    })
    await expect.poll(trayChoice).toBe(true)
    await h.app.evaluate(() => (globalThis as { __change?: () => void }).__change?.())
    expect(saved(h.profile, 'stayInTray')).toBe(false)
    await expect.poll(trayChoice).toBe(false)
    await expect(toggle).toHaveAttribute('aria-pressed', 'false', { timeout: 2000 })
    await toggle.click()
    await expect.poll(trayChoice).toBe(true)
    expect(saved(h.profile, 'stayInTray')).toBe(true)
  } finally {
    await closeApp(h)
  }
})

test('E154: uma preferência ocupada pode ser limpa sem registrar outra combinação', async () => {
  const quickAdd = 'Control+Alt+J'
  const showApp = 'Control+Alt+K'
  const h = await launchApp(withSettings({ quickAddShortcut: quickAdd, showAppShortcut: showApp }))
  try {
    await shortcuts(h, [quickAdd, showApp])
    // Re-register both saved preferences under contention.
    await h.page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      for (const paused of [true, false]) {
        const r = await api.desktop.pauseShortcuts(paused)
        if (!r.ok) throw new Error(r.error)
      }
    })
    const prefs = await openPreferences(h.page, 'Desktop')
    const alerts = prefs.getByRole('alert')
    await expect(alerts).toHaveText(Array(2).fill('Esse atalho já está em uso por outro aplicativo.'))
    const clearShow = prefs.getByRole('button', { name: /^Limpar o atalho de Mostrar/ })
    await expect(clearShow).toBeVisible({ timeout: 1800 })
    await clearShow.click()
    await expect(alerts).toHaveCount(1)
    expect(saved(h.profile, 'showAppShortcut')).toBeNull()
    expect(saved(h.profile, 'quickAddShortcut')).toBe(quickAdd)
    await prefs.getByRole('button', { name: /^Limpar o atalho de Adicionar/ }).click()
    await expect(alerts).toHaveCount(0)
    await expect(prefs.getByRole('button', { name: /^Limpar o atalho/ })).toHaveCount(0)
    expect(saved(h.profile, 'quickAddShortcut')).toBeNull()
  } finally {
    await closeApp(h)
  }
})

test('E154: cancelar a gravação mostra a alternativa se outro app tomou o atalho', async () => {
  const h = await launchApp()
  try {
    await shortcuts(h)
    const key = 'Control+Space'
    const alt = 'Control+Shift+Space'
    const active = (key: string) => h.app.evaluate(({ globalShortcut }, key) => globalShortcut.isRegistered(key), key)
    await bind(h.page, 'quickAdd', key)
    const other = await extra(h)
    const there = await openPreferences(other, 'Desktop')
    const name = /^Adicionar tarefa de qualquer lugar/
    const field = there.getByRole('button', { name })
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Espaço'])
    await h.page.bringToFront()
    const prefs = await openPreferences(h.page, 'Desktop')
    const recorder = prefs.getByRole('button', { name })
    await expect(recorder.locator('kbd')).toHaveText(['Ctrl', 'Espaço'])
    await recorder.click()
    await expect.poll(() => active(key)).toBe(false)
    await shortcuts(h, [key])
    await h.page.keyboard.press('Escape')
    await expect.poll(() => active(alt)).toBe(true)
    await expect(recorder.locator('kbd')).toHaveText(['Ctrl', 'Shift', 'Espaço'], { timeout: 2000 })
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Shift', 'Espaço'], { timeout: 2000 })
    await expect(there.getByText(/Ctrl\+Espaço está em uso/)).toBeVisible()
    expect(saved(h.profile, 'quickAddShortcut')).toBe(key)
  } finally {
    await closeApp(h)
  }
})

test('E154: a ajuda retira a combinação que não pôde ser retomada após a gravação', async () => {
  const h = await launchApp()
  try {
    const key = 'Control+Alt+H'
    await shortcuts(h)
    await bind(h.page, 'quickAdd', key)
    const other = await extra(h)
    const prefs = await openPreferences(other, 'Desktop')
    const field = prefs.getByRole('button', { name: /^Adicionar tarefa de qualquer lugar/ })
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'H'])
    await h.page.bringToFront()
    await h.page.keyboard.type('?')
    const help = h.page.getByRole('dialog', { name: 'Atalhos de teclado' })
    const group = help.getByRole('region', { name: 'Desktop' })
    await expect(group.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'H'])
    await other.bringToFront()
    await field.click()
    const active = () => h.app.evaluate(({ globalShortcut }, key) => globalShortcut.isRegistered(key), key)
    await expect.poll(active).toBe(false)
    await shortcuts(h, [key])
    await other.keyboard.press('Escape')
    await expect.poll(() => other.evaluate(async () => {
      const r = await (window as unknown as { rea: DesktopApi }).rea.desktop.shortcuts()
      if (!r.ok) throw new Error(r.error)
      return r.data.errors.quickAdd
    })).toBe('taken')
    await expect(group).toHaveCount(0, { timeout: 1800 })
    await expect(help).toBeVisible()
    expect(saved(h.profile, 'quickAddShortcut')).toBe(key)
  } finally {
    await closeApp(h)
  }
})

for (const language of ['pt-BR', 'en'] as const) {
  test('E154: a janela global usa o nome e a dica do idioma ativo em ' + language, async () => {
    const h = await launchApp(undefined, { language })
    try {
      const pt = language === 'pt-BR'
      const label = pt ? 'Adição rápida' : 'Quick Add'
      const pending = h.app.waitForEvent('window')
      await showCompact(h)
      const page = await pending
      const field = page.getByRole('textbox', { name: pt ? 'Adicionar tarefa' : 'Add task' })
      await expect(field).toBeFocused()
      await expect(page.getByText(label, { exact: true })).toBeVisible({ timeout: 1600 })
      await expect(page).toHaveTitle('ReaDo — ' + label)
      await expect(field).toHaveAttribute('aria-placeholder', pt ? 'Nome da tarefa' : 'Task name')
      await expect(field).toHaveAccessibleDescription(pt ? /amanhã/ : /tomorrow/)
      const close = page.getByRole('button', { name: pt ? 'Fechar a Adição rápida' : 'Close Quick Add', exact: true })
      await expect(close).toBeVisible()
      await close.click()
      const win = await h.app.browserWindow(page)
      await expect.poll(() => win.evaluate(w => w.isVisible())).toBe(false)
    } finally {
      await closeApp(h)
    }
  })
}

test('E154: Esc na descrição da janela global conserva o rascunho e o foco', async () => {
  const h = await launchApp()
  try {
    const { page, field } = await compact(h)
    const win = await h.app.browserWindow(page)
    await field.fill('Leitura')
    await field.press('End')
    await field.press('ArrowDown')
    const description = page.getByRole('textbox', { name: 'Descrição', exact: true })
    await expect(description).toBeFocused()
    await description.fill('Capítulo')
    await description.press('Escape')
    await expect.poll(() => win.evaluate(w => w.isVisible()), { timeout: 1800 }).toBe(false)
    await showCompact(h)
    await expect.poll(() => win.evaluate(w => w.isVisible())).toBe(true)
    await expect(field).toHaveText('Leitura')
    await expect(description).toHaveText('Capítulo')
    await expect(description).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E154: a lista consome o primeiro Esc e o botão permite ocultar a janela global', async () => {
  const h = await launchApp()
  try {
    const { page, field } = await compact(h)
    const win = await h.app.browserWindow(page)
    await field.fill('Planejar @Grupo')
    const list = page.getByRole('listbox')
    await expect(list).toBeVisible()
    await field.press('Escape')
    await expect(list).toBeHidden()
    expect(await win.evaluate(w => w.isVisible())).toBe(true)
    await expect(field).toBeFocused()
    const cancel = page.getByRole('button', { name: 'Cancelar', exact: true })
    await cancel.focus()
    await page.keyboard.press('Escape')
    await expect.poll(() => win.evaluate(w => w.isVisible()), { timeout: 1800 }).toBe(false)
    await showCompact(h)
    await expect(field).toBeFocused()
    await expect(field).toHaveText('Planejar @Grupo')
  } finally {
    await closeApp(h)
  }
})

test('E154: os controles globais têm o tamanho do Q e permitem revisar o envio vazio por Tab', async () => {
  const h = await launchApp()
  try {
    const { page, field } = await compact(h)
    const win = await h.app.browserWindow(page)
    const cancel = page.getByRole('button', { name: 'Cancelar', exact: true })
    const send = page.getByRole('button', { name: 'Adicionar tarefa', exact: true })
    await field.press('Tab')
    await expect(cancel).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(send).toBeFocused({ timeout: 1400 })
    await expect(send).toBeDisabled()
    await page.keyboard.press('Enter')
    expect(await win.evaluate(w => w.isVisible())).toBe(true)
    const snap = await h.page.evaluate(async () => {
      const r = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      if (!r.ok) throw new Error(r.error)
      return r.data.tasks.length
    })
    expect(snap).toBe(0)
    for (const control of [cancel, send]) {
      await expect(control).toHaveCSS('width', '32px')
      await expect(control).toHaveCSS('height', '32px')
      await expect(control.locator('svg')).toHaveCSS('width', '24px')
    }
    await field.fill('Planejar')
    await expect(send).toBeEnabled()
    await cancel.focus()
    await page.keyboard.press('Tab')
    await expect(send).toBeFocused()
    await page.keyboard.press('Enter')
    await expect.poll(() => win.evaluate(w => w.isVisible())).toBe(false)
    await expect(h.page.locator('main [data-task-id]').filter({ hasText: 'Planejar' })).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

test('E154: etiquetas na janela global rolam sem empurrar os botões para fora da tela', async () => {
  const h = await launchApp()
  try {
    const { page, field } = await compact(h)
    const labels = Array.from({ length: 20 }, (_, index) => '@Assunto_longo_de_reunião_' + index)
    await field.fill('Pauta ' + labels.join(' ') + ' p1')
    await field.press('End')
    await field.press('ArrowDown')
    const desc = page.getByRole('textbox', { name: 'Descrição', exact: true })
    await expect(desc).toBeFocused()
    await desc.fill('Observações')
    const last = page.getByText(labels.at(-1)!, { exact: true })
    await expect(last).toHaveCount(1)
    const send = page.getByRole('button', { name: 'Adicionar tarefa', exact: true })
    const cancel = page.getByRole('button', { name: 'Cancelar', exact: true })
    for (const item of [cancel, send]) {
      await expect(item).toBeInViewport({ ratio: 0.99, timeout: 1700 })
    }
    await last.scrollIntoViewIfNeeded()
    await expect(last).toBeInViewport({ ratio: 0.98, timeout: 1650 })
    await expect(field).toBeInViewport({ ratio: 0.98 })
    await expect(desc).toBeInViewport({ ratio: 0.98 })
    await expect(send).toBeInViewport({ ratio: 0.99 })
    await send.click({ timeout: 2400 })
    await expect(h.page.locator('main [data-task-id]').filter({ hasText: 'Pauta' })).toHaveCount(1)
    const count = await h.page.evaluate(async () => {
      const r = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      if (!r.ok) throw new Error(r.error)
      return r.data.tasks.find(task => task.content === 'Pauta')?.labelIds.length
    })
    expect(count).toBe(labels.length)
  } finally {
    await closeApp(h)
  }
})

test('E154: descrição alinhada ao título e envio no rodapé da janela global', async () => {
  const h = await launchApp()
  try {
    const { page, field } = await compact(h)
    const send = page.getByRole('button', { name: 'Adicionar tarefa', exact: true })
    const bottom = () => send.evaluate(el => Math.round(innerHeight - el.getBoundingClientRect().bottom))
    const gap = await bottom()
    await field.fill('Planejar amanhã p1')
    await field.press('End')
    await field.press('ArrowDown')
    const desc = page.getByRole('textbox', { name: 'Descrição', exact: true })
    await expect(desc).toBeFocused()
    await desc.fill('Revisar o horário')
    const left = await field.evaluate(el => el.getBoundingClientRect().left)
    expect(await desc.evaluate(el => el.getBoundingClientRect().left)).toBe(left)
    expect(await bottom()).toBe(gap)
    expect(gap).toBeGreaterThanOrEqual(12)
    expect(gap).toBeLessThanOrEqual(22)
  } finally {
    await closeApp(h)
  }
})

test('E154: a troca de idioma traduz os formatos de data e a janela global sem perder o rascunho', async () => {
  const h = await launchApp(withSettings({ language: 'pt-BR', dateFormat: 'mdy' }), { env: { READO_LANGUAGE: '' } })
  try {
    const { page, field } = await compact(h)
    const win = await h.app.browserWindow(page)
    await field.fill('Rascunho')
    await field.press('Escape')
    await expect.poll(() => win.evaluate(w => w.isVisible())).toBe(false)
    await h.page.bringToFront()
    const prefs = await openPreferences(h.page)
    const previous = prefs.getByRole('combobox', { name: 'Formato da data' })
    await expect(previous.locator('option')).toHaveText(['DD/MM/AAAA', 'MM/DD/AAAA'])
    await expect(previous).toHaveValue('mdy')
    await prefs.getByRole('combobox', { name: 'Idioma' }).selectOption('en')
    await expect(h.page.locator('html')).toHaveAttribute('lang', 'en')
    await showCompact(h)
    await expect.poll(() => win.evaluate(w => w.isVisible())).toBe(true)
    await expect(page.getByRole('textbox', { name: 'Add task' })).toHaveText('Rascunho')
    await expect(page).toHaveTitle('ReaDo — Quick Add', { timeout: 1700 })
    const current = h.page.getByRole('combobox', { name: 'Date format' })
    await expect(current).toHaveValue('mdy')
    await expect(current.locator('option')).toHaveText(['DD/MM/YYYY', 'MM/DD/YYYY'], { timeout: 1700 })
  } finally {
    await closeApp(h)
  }
})

test('E154: reiniciar minimizado com o estado de janela maximizada respeita a bandeja', async () => {
  const profile = withSettings({
    windowState: { x: 40, y: 32, width: 990, height: 720, maximized: true, previous: true },
    stayInTray: true
  })
  const h = await launchApp(profile, { extraArgs: ['--hidden'] })
  try {
    const tray = readFileSync(join(profile, 'logs', 'main.log'), 'utf8').includes('[main] tray ready')
    const visible = await h.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible())
    expect(visible).toBe(!tray)
    if (!tray) return

    const window = await h.app.browserWindow(h.page)
    await window.evaluate(w => w.close())
    await expect.poll(() => saved(profile, 'windowState')).not.toHaveProperty('previous')
    expect(saved(profile, 'windowState')).toHaveProperty('maximized', true)

    // Xvfb may have no window manager. Observe Electron's native request.
    const calls = await window.evaluate(w => {
      const maximize = w.maximize.bind(w)
      let requests = 0
      w.maximize = () => {
        requests++
        maximize()
      }
      w.show()
      w.hide()
      w.show()
      return requests
    })
    expect(calls).toBe(1)
  } finally {
    await closeApp(h)
  }
})

for (const conflict of [false, true]) {
  test('E154: a recusa da nova combinação e a perda de outra são exibidas separadamente por ' +
    (conflict ? 'conflito' : 'ocupação'), async () => {
    const h = await launchApp()
    try {
      await shortcuts(h)
      const quick = 'Control+Alt+A'
      const show = 'Control+Alt+K'
      const denied = conflict ? show : 'Control+Alt+J'
      await bind(h.page, 'quickAdd', quick)
      await bind(h.page, 'showApp', show)
      const other = await extra(h)
      const there = await openPreferences(other, 'Desktop')
      const name = /^Adicionar tarefa de qualquer lugar/
      const remote = there.getByRole('button', { name })
      await expect(remote.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'A'])
      await h.page.bringToFront()
      const prefs = await openPreferences(h.page, 'Desktop')
      const field = prefs.getByRole('button', { name })
      await field.click()
      const registered = (key: string) => h.app.evaluate(({ globalShortcut }, k) => globalShortcut.isRegistered(k), key)
      await expect.poll(() => registered(quick)).toBe(false)
      await shortcuts(h, [show, denied])
      await h.page.keyboard.press(denied)
      await expect.poll(() => registered(quick)).toBe(true)
      expect(await registered(show)).toBe(false)
      expect(await registered(denied)).toBe(false)
      const busy = 'Esse atalho já está em uso por outro aplicativo.'
      await expect(there.getByRole('alert')).toHaveText(busy)
      await expect(remote.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'A'])
      await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'A'])
      expect(saved(h.profile, 'showAppShortcut')).toBe(show)
      expect(saved(h.profile, 'quickAddShortcut')).toBe(quick)
      const reason = conflict ? 'Esse atalho já é o de Mostrar / ocultar o ReaDo.' : busy
      await expect(prefs.getByRole('alert')).toHaveText([busy, reason], { timeout: 2000 })
      await field.click()
      await h.page.keyboard.press('Control+Alt+H')
      await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'H'])
      await expect(prefs.getByRole('alert')).toHaveText(busy)
      await expect(there.getByRole('alert')).toHaveText(busy)
    } finally {
      await closeApp(h)
    }
  })
}

for (const sending of [false, true]) {
  test('E154: a última janela global conserva ' + (sending ? 'o envio pendente' : 'o rascunho') + ' ao perder o foco', async () => {
    test.skip(process.platform === 'darwin', 'No macOS o app continua ativo sem janelas.')
    const h = await launchApp(withSettings({ stayInTray: false }))
    try {
      const { page, field } = await compact(h)
      const popup = await h.app.browserWindow(page)
      const main = await h.app.browserWindow(h.page)
      await main.evaluate(w => w.close())
      await expect.poll(() => h.page.isClosed()).toBe(true)
      const title = 'Conferir resumo'
      await field.fill(title)
      const gate = sending ? await hold(h, page, IPC.taskCreate) : null
      if (gate) {
        await field.press('Enter')
        await gate.request()
      }
      const closed = new Promise<boolean>(resolve => { h.app.once('close', () => resolve(true)) })
      // Xvfb runs without a window manager. Reproduce the native blur
      // while a different application has focus through the 150 ms delay.
      await popup.evaluate(w => {
        const focused = w.isFocused
        w.isFocused = () => false
        w.emit('blur')
        setTimeout(() => { w.isFocused = focused }, 250)
      })
      const duringBlur = await Promise.race([closed, new Promise<boolean>(resolve => setTimeout(() => resolve(false), 350))])
      expect(duringBlur).toBe(false)
      expect(await popup.evaluate(w => w.isVisible())).toBe(true)
      await expect(field).toHaveText(title)
      if (gate) {
        await expect(page.locator('form')).toHaveAttribute('aria-busy', 'true')
        expect(await gate.count()).toBe(1)
        await gate.reply()
        await expect(page.locator('form')).toHaveAttribute('aria-busy', 'false')
        await expect(page.locator('form')).not.toHaveAttribute('inert', '')
        await expect(field).toBeFocused()
      }
      await page.keyboard.press(sending ? 'Enter' : 'Escape').catch(() => undefined)
      const exited = await Promise.race([closed, new Promise<boolean>(resolve => setTimeout(() => resolve(false), 3000))])
      expect(exited).toBe(true)
      const db = new Database(join(h.profile, 'reado.db'), { readonly: true })
      try {
        expect(db.prepare('SELECT content FROM tasks').all()).toEqual(sending ? [{ content: title }] : [])
      } finally {
        db.close()
      }
    } finally {
      await closeApp(h)
    }
  })
}

test('E154: gravar Ctrl+Shift+= não altera o zoom da janela', async () => {
  const h = await launchApp(withSettings({ zoomLevel: 0 }))
  try {
    await shortcuts(h)
    const key = 'Control+Alt+A'
    await bind(h.page, 'quickAdd', key)
    const prefs = await openPreferences(h.page, 'Desktop')
    const field = prefs.getByRole('button', { name: /^Adicionar tarefa de qualquer lugar/ })
    const win = await h.app.browserWindow(h.page)
    // page.keyboard skips Electron's before-input-event.
    const zoomIn = () => win.evaluate(w => {
      for (const type of ['keyDown', 'keyUp'] as const) {
        w.webContents.sendInputEvent({ type, keyCode: '=', modifiers: ['control', 'shift'] })
      }
      return w.webContents.getZoomLevel()
    })
    await field.click()
    await expect.poll(() => h.app.evaluate(({ globalShortcut }, k) => globalShortcut.isRegistered(k), key)).toBe(false)
    expect(await zoomIn()).toBeCloseTo(0)
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Shift', '='])
    expect(saved(h.profile, 'quickAddShortcut')).toBe('Control+Shift+=')
    expect(saved(h.profile, 'zoomLevel')).toBe(0)
    await expect.poll(() => h.app.evaluate(({ globalShortcut }) => globalShortcut.isRegistered('Control+Shift+='))).toBe(true)
    expect(await zoomIn()).toBeCloseTo(0.5)
    expect(saved(h.profile, 'zoomLevel')).toBeCloseTo(0.5)
  } finally {
    await closeApp(h)
  }
})

test('E154: cada atalho registrado abre a janela da sua ação', async () => {
  const h = await launchApp()
  try {
    await shortcuts(h)
    const quick = 'Control+Alt+G'
    const show = 'Control+Alt+H'
    const fire = (key: string) => h.app.evaluate((_, key) => {
      const action = (globalThis as { __registered?: Map<string, () => void> }).__registered?.get(key)
      if (!action) throw new Error('Atalho ausente')
      action()
    }, key)
    await bind(h.page, 'showApp', show)
    await bind(h.page, 'quickAdd', quick)
    const main = await h.app.browserWindow(h.page)
    await main.evaluate(w => w.hide())
    await fire(show)
    await expect.poll(() => main.evaluate(w => w.isVisible()), { timeout: 2000 }).toBe(true)
    const pending = h.app.waitForEvent('window', { timeout: 4000 })
    await fire(quick)
    const page = await pending
    await expect(page.getByRole('textbox', { name: 'Adicionar tarefa' })).toBeFocused()
    expect(await main.evaluate(w => w.isVisible())).toBe(true)
  } finally {
    await closeApp(h)
  }
})

test('E154: a lista aberta não encobre o erro ao enviar a tarefa pelo botão da janela global', async () => {
  const h = await launchApp()
  try {
    await h.page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      for (let n = 0; n < 6; n++) {
        const result = await api.projects.create({ name: 'Oficina ' + n })
        if (!result.ok) throw new Error(result.error)
      }
    })
    const { page, field } = await compact(h)
    const title = 'Revisar pauta @Equipe p2'
    await field.fill(title)
    await field.press('End')
    await field.press('ArrowDown')
    const desc = page.getByRole('textbox', { name: 'Descrição', exact: true })
    await expect(desc).toBeFocused()
    for (let i = 0; i < 6; i++) {
      await page.keyboard.insertText('Observação ' + i)
      await page.keyboard.press('Shift+Enter')
    }
    await field.press('End')
    await page.keyboard.type(' #')
    const list = page.getByRole('listbox')
    await expect(list).toBeVisible()
    const gate = await hold(h, page, IPC.taskCreate)
    await page.getByRole('button', { name: 'Adicionar tarefa', exact: true }).click()
    await gate.request()
    await gate.reply()
    const warning = page.getByRole('alert')
    await expect(warning).toHaveText('Resposta de demonstração')
    await expect(field).toHaveText(title + ' #')
    await expect(desc).toContainText('Observação 5')
    expect(await warning.evaluate(node => {
      const rect = node.getBoundingClientRect()
      return node.contains(document.elementFromPoint(rect.left + 6, rect.top + 8))
    })).toBe(true)
    await expect(list).toBeHidden()
    await field.press('End')
    await page.keyboard.type('Oficina')
    await expect(list).toBeVisible()
    await field.press('Escape')
    await expect(list).toBeHidden()
  } finally {
    await closeApp(h)
  }
})

test('E154: a volta do atalho padrão conserva a recusa de Mostrar na mesma tecla', async () => {
  const h = await launchApp()
  try {
    const quick = 'Control+Space'
    const show = 'Control+Alt+K'
    await shortcuts(h, [quick])
    await bind(h.page, 'quickAdd', quick)
    await bind(h.page, 'showApp', show)
    const prefs = await openPreferences(h.page, 'Desktop')
    const target = prefs.getByRole('button', { name: /^Mostrar \/ ocultar o ReaDo/ })
    const field = prefs.getByRole('button', { name: /^Adicionar tarefa de qualquer lugar/ })
    const hint = prefs.getByText(/Ctrl\+Espaço está em uso/)
    await expect(hint).toBeVisible()
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Shift', 'Espaço'])
    await target.click()
    await expect.poll(() => h.app.evaluate(({ globalShortcut }, k) => globalShortcut.isRegistered(k), show)).toBe(false)
    await shortcuts(h)
    await h.page.keyboard.press(quick)
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Espaço'])
    await expect(hint).toBeHidden()
    await expect(target.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'K'])
    expect(saved(h.profile, 'showAppShortcut')).toBe(show)
    await expect(prefs.getByRole('alert')).toHaveText('Esse atalho já é o de Adicionar tarefa.', { timeout: 1800 })
  } finally {
    await closeApp(h)
  }
})

test('E154: uma recusa atrasada não devolve a combinação substituída por outra janela', async () => {
  const h = await launchApp()
  try {
    await shortcuts(h)
    const original = await bind(h.page, 'quickAdd', 'Control+Alt+A')
    const other = await extra(h)
    await h.page.bringToFront()
    const prefs = await openPreferences(h.page, 'Desktop')
    const field = prefs.getByRole('button', { name: /^Adicionar tarefa de qualquer lugar/ })
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'A'])
    const gate = await hold(h, h.page, IPC.desktopSetShortcut)
    await field.click()
    await h.page.keyboard.press('Control+Alt+J')
    await gate.request()
    await bind(other, 'quickAdd', 'Control+Alt+G')
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'G'])
    await gate.reply({ ok: true, data: { ...original, errors: { quickAdd: 'taken' } } })
    await h.page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    await expect(field.locator('kbd')).toHaveText(['Ctrl', 'Alt', 'G'])
    await expect(prefs.getByRole('alert')).toHaveCount(0)
    expect(saved(h.profile, 'quickAddShortcut')).toBe('Control+Alt+G')
  } finally {
    await closeApp(h)
  }
})
