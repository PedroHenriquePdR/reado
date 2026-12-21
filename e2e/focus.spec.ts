import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import type { DesktopApi } from '../src/shared/api'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { IPC } from '../src/shared/ipc'
import type { FocusCommand } from '../src/shared/focus'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import {
  addTask, closeApp, createProfile, dayInAppZone, hold, launchApp, openPanel,
  openProductivity, runBackupImport, taskRow, todayInAppZone, type AppHandle
} from './helpers'

async function another(h: AppHandle) {
  const pending = h.app.waitForEvent('window')
  await h.page.evaluate(async () => {
    const result = await (window as unknown as { rea: DesktopApi }).rea.desktop.openWindow('inbox')
    if (!result.ok) throw new Error(result.error)
  })
  const page = await pending
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible()
  return page
}

const details = (page: Page) => page.getByRole('dialog', { name: 'Detalhes da tarefa' })
const control = (page: Page, name: string) => details(page).getByRole('button', { name, exact: true })

test('E163: encerrar na segunda janela atualiza a primeira', async () => {
  const h = await launchApp()
  try {
    const { page } = h
    await addTask(page, 'Tempo de leitura')
    await openPanel(page, 'Tempo de leitura')
    const start = control(page, 'Iniciar foco')
    await expect(start).toBeVisible({ timeout: 3000 })
    await start.focus()
    await page.keyboard.press('Enter')
    await expect(control(page, 'Pausar foco')).toBeFocused()
    const other = await another(h)
    await openPanel(other, 'Tempo de leitura')
    await expect(details(other)).toBeVisible()
    await control(other, 'Pausar foco').click()
    await expect(control(page, 'Retomar foco')).toBeVisible()
    await control(other, 'Encerrar foco').focus()
    await other.keyboard.press('Enter')
    await expect(control(other, 'Iniciar foco')).toBeFocused()
    await expect(start).toBeVisible()
    await expect(details(page).getByRole('timer')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

async function sampled(page: Page) {
  return page.evaluate(async () => {
    const result = await (window as unknown as { rea: DesktopApi }).rea.focus.read()
    if (!result.ok) throw new Error(result.error)
    return result.data.active
  })
}

async function settle(page: Page) {
  await sampled(page)
  await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
}

function fixture(data: BackupBuilder, language: 'pt-BR' | 'en' = 'pt-BR') {
  const profile = createProfile()
  const file = join(profile, 'foco.json')
  writeFileSync(file, data.setting('language', language).toJSON())
  runBackupImport(profile, file)
  return profile
}

test('E163: uma resposta atrasada não reabre a sessão nem libera outra ação pendente', async () => {
  const h = await launchApp()
  try {
    const { page } = h
    await addTask(page, 'Anotar')
    await openPanel(page, 'Anotar')
    const other = await another(h)
    await openPanel(other, 'Anotar')
    const first = await hold(h, page, IPC.focusChange)
    const start = control(page, 'Iniciar foco')
    await start.focus()
    await page.keyboard.press('Enter')
    await first.request()
    await page.keyboard.press('Enter')
    await expect(start).toHaveAttribute('aria-disabled', 'true')
    expect(await first.count()).toBe(1)
    await first.release()
    const result = await other.evaluate(command =>
      (window as unknown as { rea: DesktopApi }).rea.focus.change(command), await first.input() as FocusCommand)
    expect(result.ok).toBe(true)
    await expect(control(page, 'Pausar foco')).toBeEnabled()
    await control(page, 'Pausar foco').click()
    await expect(control(other, 'Retomar foco')).toBeVisible()
    await control(other, 'Encerrar foco').click()
    await expect(start).toBeEnabled()
    const second = await hold(h, page, IPC.focusChange)
    await start.click()
    await second.request()
    await first.reply(result)
    await settle(page)
    await expect(start).toHaveAttribute('aria-disabled', 'true')
    await expect(details(page).getByRole('timer')).toHaveCount(0)
    await second.reply({ ok: false, code: 'focus.stale', error: 'ruído privado' })
    await expect(start).toBeEnabled()
    await expect(page.getByText('ruído privado')).toHaveCount(0)
    expect(await sampled(page)).toBeNull()
  } finally { await closeApp(h) }
})

test('E163: suspensão pausa nas duas janelas e mantém a seleção no outro editor', async () => {
  const h = await launchApp(fixture(new BackupBuilder()
    .task('a', 'Tempo')
    .task('b', 'Anotar', { description: 'Notas' })))
  try {
    const { page } = h
    const other = await another(h)
    await openPanel(other, 'Tempo')
    await openPanel(page, 'Anotar')
    await details(page).getByRole('button', { name: 'Editar descrição' }).click()
    const editor = details(page).getByRole('textbox', { name: 'Descrição da tarefa' })
    await editor.fill('Rascunho sem salvar')
    await editor.press('Shift+ArrowLeft')
    const selected = () => editor.evaluate(el => el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement
      ? el.value.slice(el.selectionStart!, el.selectionEnd!) : getSelection()?.toString())
    expect(await selected()).toBe('r')
    await control(other, 'Iniciar foco').evaluate(button => (button as HTMLElement).click())
    await expect(details(page).getByText(/Outra tarefa ocupa/)).toBeVisible()
    await expect(details(other).getByRole('timer')).not.toHaveText('00:00:00')
    await h.app.evaluate(({ powerMonitor }) => { powerMonitor.emit('suspend') })
    await expect(control(other, 'Retomar foco')).toBeVisible()
    const pause = await sampled(page)
    expect(pause?.state).toBe('paused')
    expect(pause!.elapsedMs).toBeGreaterThanOrEqual(900)
    await expect(editor).toBeFocused()
    expect(await selected()).toBe('r')
    await control(other, 'Encerrar foco').evaluate(button => (button as HTMLElement).click())
    await expect(control(page, 'Iniciar foco')).toBeVisible()
    await expect(editor).toBeFocused()
    expect(await selected()).toBe('r')
    await editor.press('End')
    await editor.press('!')
    await expect(editor).toHaveText('Rascunho sem salvar!')
  } finally { await closeApp(h) }
})

test('E163: reinício inesperado apresenta em pausa a medição persistida', async () => {
  let h = await launchApp()
  try {
    await addTask(h.page, 'Leitura')
    await openPanel(h.page, 'Leitura')
    await control(h.page, 'Iniciar foco').click()
    await expect(details(h.page).getByRole('timer')).not.toHaveText('00:00:00')
    await control(h.page, 'Pausar foco').click()
    await expect(control(h.page, 'Retomar foco')).toBeVisible()
    const saved = await sampled(h.page)
    expect(saved?.elapsedMs).toBeGreaterThanOrEqual(900)
    await control(h.page, 'Retomar foco').click()
    await expect(control(h.page, 'Pausar foco')).toBeVisible()
    await closeApp(h, true)
    h = await launchApp(h.profile)
    const shortcut = h.page.getByRole('button', { name: 'Em pausa — Leitura' })
    await shortcut.focus()
    await h.page.keyboard.press('Enter')
    await expect(control(h.page, 'Retomar foco')).toBeVisible()
    expect(await sampled(h.page)).toMatchObject({ id: saved!.id, state: 'paused', elapsedMs: saved!.elapsedMs })
  } finally { await closeApp(h) }
})

async function palette(page: Page, query: string) {
  await page.keyboard.press('Control+Shift+p')
  const input = page.getByRole('combobox', { name: 'Comando', exact: true })
  await input.fill(query)
  await expect(page.getByRole('option').filter({ hasText: query }).first()).toBeVisible()
  return input
}

test('E163: paleta por teclado respeita a tarefa e a revisão selecionadas', async () => {
  const h = await launchApp()
  try {
    const { page } = h
    await addTask(page, 'Organizar')
    const other = await another(h)
    await openPanel(other, 'Organizar')
    await page.bringToFront()
    await taskRow(page, 'Organizar').locator('[data-row-focus]').focus()
    const input = await palette(page, 'Iniciar foco')
    await input.press('Enter')
    await expect(control(other, 'Pausar foco')).toBeVisible()
    await palette(page, 'foco')
    const pause = page.getByRole('option').filter({ hasText: 'Pausar foco — Organizar' })
    await input.press('ArrowDown')
    await expect(pause).toHaveAttribute('aria-selected', 'true')
    await control(other, 'Pausar foco').evaluate(button => (button as HTMLElement).click())
    await expect(page.getByRole('option').filter({ hasText: 'Retomar foco — Organizar' })).toBeVisible()
    await input.press('Enter')
    await expect(input).toBeFocused()
    expect((await sampled(page))?.state).toBe('paused')
    await input.fill('Retomar foco')
    await expect(page.getByRole('option')).toHaveCount(1)
    await input.press('Enter')
    await expect(control(other, 'Pausar foco')).toBeVisible()
    await palette(page, 'Encerrar foco')
    await input.press('ArrowDown')
    await expect(page.getByRole('option')).toHaveAttribute('aria-selected', 'true')
    const remote = (name: string) => control(other, name).evaluate(button => (button as HTMLElement).click())
    await remote('Pausar foco')
    await remote('Retomar foco')
    await settle(page)
    await expect(page.getByRole('option')).toHaveAttribute('aria-selected', 'false')
    await input.press('Enter')
    await expect(input).toBeFocused()
    const id = (await sampled(page))!.id
    await input.press('ArrowDown')
    await remote('Encerrar foco')
    await remote('Iniciar foco')
    await settle(page)
    await expect(page.getByRole('option')).toHaveAttribute('aria-selected', 'false')
    await input.press('Enter')
    await expect(input).toBeFocused()
    const next = await sampled(page)
    expect(next!.id).not.toBe(id)
    await input.press('ArrowDown')
    await remote('Encerrar foco')
    await remote('Iniciar foco')
    await settle(page)
    const latest = await sampled(page)
    expect(latest!.id).not.toBe(next!.id)
    expect(latest!.revision).toBe(next!.revision)
    await expect(page.getByRole('option')).toHaveAttribute('aria-selected', 'false')
    await input.press('Enter')
    await expect(input).toBeFocused()
    expect((await sampled(page))!.id).toBe(latest!.id)
    await input.press('ArrowDown')
    await input.press('Enter')
    await expect(control(other, 'Iniciar foco')).toBeVisible()
    expect(await sampled(page)).toBeNull()
  } finally { await closeApp(h) }
})

const report = (page: Page) => page.getByRole('region', { name: 'Tempo de foco' })
const list = (page: Page) => report(page).getByRole('list', { name: 'Tempo por tarefa e ocorrência' })
const period = (page: Page) => report(page).getByRole('combobox', { name: 'Período de foco' })
async function showReport(page: Page) {
  await openProductivity(page)
  const button = page.getByRole('button', { name: 'Tempo de foco', exact: true })
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Voltar aos objetivos' })).toBeFocused()
  await expect(period(page)).toHaveValue('today')
}

function slices(start: string, ms: number) {
  return { started_day: start, elapsed_ms: ms, elapsed_by_day: JSON.stringify([[start, ms]]) }
}

test('E163: relatório muda o dia aberto, separa unidades e ignora a resposta do período anterior', async () => {
  const h = await launchApp(fixture(new BackupBuilder()
    .task('a', 'Café').task('b', 'Pesquisa').task('c', 'Teatro').task('d', 'Pauta')
    .focus('s1', 'a', { ...slices('2031-05-01', 15000), estimate_amount: 30, estimate_unit: 'minute' })
    .focus('s2', 'a', {
      estimate_amount: 60, estimate_unit: 'minute', started_day: '2031-06-04', elapsed_ms: 300000,
      elapsed_by_day: JSON.stringify([['2031-06-04', 120000], ['2031-06-05', 180000]])
    })
    .focus('s3', 'b', { ...slices('2031-06-04', 900000), estimate_amount: 2, estimate_unit: 'day' })
    .focus('s4', 'c', slices('2031-06-04', 210000))
    .focus('s5', 'd', slices('2031-05-07', 30000))))
  try {
    const { page } = h
    const day = async (date: string) => {
      await page.clock.setFixedTime(await page.evaluate(day => new Date(day + 'T12:00:00').getTime(), date))
      await page.evaluate(() => { window.dispatchEvent(new Event('focus')) })
    }
    await day('2031-06-04')
    await showReport(page)
    const summary = report(page).locator('dl')
    await expect(summary).toContainText('2d + 30m')
    await expect(summary).toContainText('00:20:30')
    await expect(summary).toContainText('1 · 00:03:30')
    await expect(list(page).getByRole('listitem')).toHaveCount(3)
    await day('2031-06-05')
    await expect(summary).toContainText('00:03:00')
    await expect(list(page).getByRole('listitem')).toHaveCount(1)
    await expect(list(page)).toContainText('Café')
    await expect(list(page)).toContainText('30m')
    const stale = await hold(h, page, IPC.focusReport)
    await period(page).selectOption('week')
    await stale.request()
    expect(await stale.input()).toEqual({ since: '2031-05-30', until: '2031-06-05' })
    await stale.release()
    await period(page).selectOption('month')
    await expect(summary).toContainText('00:24:00')
    await expect(list(page)).toContainText('Pauta')
    await stale.reply()
    await settle(page)
    await expect(summary).toContainText('00:24:00')
    await period(page).selectOption('all')
    await expect(summary).toContainText('00:24:15')
    await period(page).selectOption('week')
    await expect(summary).toContainText('00:23:30')
    await expect(list(page)).not.toContainText('Pauta')
    await page.getByRole('button', { name: 'Voltar aos objetivos' }).click()
    await expect(page.getByRole('tab', { selected: true })).toHaveText('Diário')
  } finally { await closeApp(h) }
})

test('E163: avançar e desfazer uma recorrência conserva minutos sem duplicar o Karma', async () => {
  const today = todayInAppZone()
  const h = await launchApp(fixture(new BackupBuilder()
    .task('a', 'Prática diária', {
      due_date: today, is_recurring: 1, recurrence: 'FREQ=DAILY', duration_amount: 30, duration_unit: 'minute'
    })
    .focus('s1', 'a', { ...slices(today, 120000), due_date: today, estimate_amount: 15, estimate_unit: 'minute' })))
  try {
    const { page } = h
    const state = () => page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const snapshot = await api.bootstrap()
      const stats = await api.productivity.stats()
      const time = await api.focus.report({ since: null, until: null })
      if (!stats.ok || !snapshot.ok || !time.ok) throw new Error('E163')
      const task = snapshot.data.tasks.find(t => t.id === 'a')!
      return { stats: stats.data, date: task.dueDate, done: task.isCompleted, entries: time.data.entries }
    })
    const initial = await state()
    const open = async () => {
      await openPanel(page, 'Prática diária')
      await control(page, 'Iniciar foco').click()
      await expect(control(page, 'Pausar foco')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(details(page)).toBeHidden()
    }
    await open()
    expect((await state()).stats).toEqual(initial.stats)
    await taskRow(page, 'Prática diária').getByRole('button', { name: 'Concluir tarefa' }).click()
    await expect.poll(() => sampled(page)).toBeNull()
    const advanced = await state()
    expect(advanced).toMatchObject({ date: dayInAppZone(1), done: false, stats: { totalCompleted: 1 } })
    expect(advanced.entries).toMatchObject([{ completedDay: today, dueDate: today, estimateAmount: 15 }])
    expect(advanced.entries[0].linkedMs).toBe(advanced.entries[0].elapsedMs)
    await open()
    await page.getByRole('button', { name: 'Em foco — Prática diária' }).click()
    await control(page, 'Encerrar foco').click()
    await expect(control(page, 'Iniciar foco')).toBeVisible()
    await page.keyboard.press('Escape')
    const after = await state()
    expect(after.date).toBe(advanced.date)
    expect(after.stats).toEqual(advanced.stats)
    expect(after.entries).toHaveLength(2)
    await showReport(page)
    await expect(list(page).getByRole('listitem')).toHaveCount(2)
    await expect(list(page).getByRole('listitem').filter({ hasText: 'Vinculado à conclusão' })).toContainText('15m')
    await page.keyboard.press('Escape')
    await expect(report(page)).toBeHidden()
    await page.keyboard.press('Control+z')
    await expect.poll(async () => (await state()).date).toBe(today)
    const undone = await state()
    expect(undone.stats).toEqual(initial.stats)
    expect(undone.entries.map(e => e.elapsedMs)).toEqual(after.entries.map(e => e.elapsedMs))
    expect(undone.entries.every(e => e.completedDay === null && !e.linkedMs)).toBe(true)
    expect(await sampled(page)).toBeNull()
  } finally { await closeApp(h) }
})

test('E163: uma falha admite nova consulta e Mostrar mais transfere o foco à primeira linha nova', async () => {
  const data = new BackupBuilder()
  for (let i = 0; i < 41; i++) data.task('t' + i, 'Sessão ' + i)
    .focus('s' + i, 't' + i, slices(todayInAppZone(), 1000))
  const h = await launchApp(fixture(data))
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.focusReport)
    await showReport(page)
    await gate.request()
    await gate.reply()
    await expect(report(page).getByRole('alert')).toContainText('Não foi possível consultar')
    await report(page).getByRole('button', { name: 'Tentar novamente' }).click()
    await expect(period(page)).toBeFocused()
    const rows = list(page).getByRole('listitem')
    for (const before of [20, 40]) {
      await expect(rows).toHaveCount(before)
      const more = report(page).getByRole('button', { name: /^Mostrar mais/ })
      await more.focus()
      await page.keyboard.press('Enter')
      await expect(rows.nth(before)).toBeFocused()
    }
    await expect(rows).toHaveCount(41)
    await expect(rows.last()).toContainText('Sessão 0')
  } finally { await closeApp(h) }
})

for (const width of [600, 1280]) {
  test('E163: encerrar pelo atalho devolve o teclado à barra em ' + width, async () => {
    const h = await launchApp()
    try {
      const { page } = h
      await addTask(page, 'Ler')
      await openPanel(page, 'Ler')
      await control(page, 'Iniciar foco').click()
      await expect(control(page, 'Pausar foco')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(details(page)).toBeHidden()
      await page.setViewportSize({ width, height: 600 })
      if (width === 600) await page.getByRole('button', { name: 'Abrir a barra lateral' }).click()
      const shortcut = page.getByRole('button', { name: 'Em foco — Ler' })
      await shortcut.focus()
      await page.keyboard.press('Enter')
      await expect(details(page)).toBeVisible()
      await control(page, 'Encerrar foco').focus()
      await page.keyboard.press('Enter')
      await expect(control(page, 'Iniciar foco')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(details(page)).toBeHidden()
      const back = page.getByRole('button', { name: 'Fechar a barra lateral' })
      await expect(back).toBeFocused({ timeout: 1500 })

      if (width === 600) return
      await openPanel(page, 'Ler')
      await control(page, 'Iniciar foco').click()
      await expect(control(page, 'Pausar foco')).toBeVisible()
      await page.keyboard.press('Escape')
      await shortcut.press('Enter')
      await control(page, 'Encerrar foco').click()
      await control(page, 'Iniciar foco').click()
      await expect(control(page, 'Pausar foco')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(back).toBeFocused({ timeout: 1500 })
      await shortcut.press('Enter')
      await expect(details(page)).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(shortcut).toBeFocused({ timeout: 1500 })
    } finally { await closeApp(h) }
  })
}

test('E163: encerrar em outra janela quando o atalho tem o teclado dá um destino visível', async () => {
  const h = await launchApp()
  try {
    const { page } = h
    await addTask(page, 'Ler')
    const other = await another(h)
    await openPanel(other, 'Ler')
    await control(other, 'Iniciar foco').click()
    await page.bringToFront()
    const shortcut = page.getByRole('button', { name: 'Em foco — Ler' })
    await shortcut.focus()
    await expect(shortcut).toBeFocused()
    await control(other, 'Encerrar foco').evaluate(button => (button as HTMLElement).click())
    await expect(shortcut).toBeHidden()
    await expect(page.getByRole('button', { name: 'Fechar a barra lateral' })).toBeFocused({ timeout: 1500 })
  } finally { await closeApp(h) }
})

for (const key of ['Space', 'pointer', 'Enter'] as const) {
  test('E163: mudar a ação durante o gesto exige nova intenção com ' + key, async () => {
    const h = await launchApp()
    try {
      const { page } = h
      await addTask(page, 'Tempo')
      await openPanel(page, 'Tempo')
      const other = await another(h)
      await openPanel(other, 'Tempo')
      await page.bringToFront()
      await control(page, 'Iniciar foco').click()
      const button = control(page, 'Pausar foco')
      await button.focus()
      if (key === 'pointer') {
        await button.hover()
        await page.mouse.down()
      } else await page.keyboard.down(key)
      if (key === 'Enter') {
        await expect(control(page, 'Retomar foco')).toBeFocused()
        await page.keyboard.down('Enter')
      } else {
        await control(other, 'Pausar foco').evaluate(button => (button as HTMLElement).click())
        await expect(control(page, 'Retomar foco')).toBeFocused()
      }
      if (key === 'pointer') await page.mouse.up()
      else await page.keyboard.up(key)
      await settle(page)
      expect((await sampled(page))?.state).toBe('paused')
      await control(page, 'Retomar foco').press('Space')
      await expect(control(page, 'Pausar foco')).toBeFocused()
    } finally { await closeApp(h) }
  })
}

test('E163: a recuperação da consulta devolve o teclado ao controle da sessão', async () => {
  const h = await launchApp()
  try {
    const { page } = h
    await addTask(page, 'Consulta')
    await openPanel(page, 'Consulta')
    const start = control(page, 'Iniciar foco')
    await expect(start).toBeVisible()
    const read = await hold(h, page, IPC.focusRead)
    await page.evaluate(() => { window.dispatchEvent(new Event('focus')) })
    await read.request()
    await read.reply()
    const retry = control(page, 'Tentar novamente')
    await retry.focus()
    await page.keyboard.press('Enter')
    await expect(retry).toBeHidden()
    await expect(start).toBeFocused({ timeout: 1500 })
  } finally { await closeApp(h) }
})

test('E163: dias civis históricos não são reinterpretados no fuso da leitura', async () => {
  const h = await launchApp(fixture(new BackupBuilder()
    .task('a', 'Ler')
    .focus('primeira', 'a', { ...slices('0099-12-31', 30000), due_date: '2011-12-30' })),
  { env: { TZ: 'Pacific/Apia' } })
  try {
    await showReport(h.page)
    await period(h.page).selectOption('all')
    const item = list(h.page).getByRole('listitem')
    await expect(item).toContainText(/31.*99/)
    await expect(item).not.toContainText('1999')
    await expect(item).toContainText(/30.*2011/)
  } finally { await closeApp(h) }
})

test('E163: concluir na outra janela mantém o teclado no detalhe aberto', async () => {
  const h = await launchApp()
  try {
    const { page } = h
    await addTask(page, 'Ler')
    const other = await another(h)
    await page.bringToFront()
    await openPanel(page, 'Ler')
    await control(page, 'Iniciar foco').click()
    await control(page, 'Pausar foco').focus()
    await taskRow(other, 'Ler').getByRole('button', { name: 'Concluir tarefa' })
      .evaluate(button => (button as HTMLElement).click())
    await expect(details(page).getByRole('group', { name: 'Foco', exact: true })).toBeHidden()
    await expect(details(page)).toBeVisible()
    await expect(control(page, 'Fechar detalhes')).toBeFocused({ timeout: 1800 })
  } finally { await closeApp(h) }
})

for (const language of ['pt-BR', 'en'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test('E163: foco e relatório em 600 × 480, ' + language + ' ' + theme, async () => {
      const en = language === 'en'
      const data = new BackupBuilder().setting('theme', theme)
        .task('a', 'Projeto', { duration_amount: 90, duration_unit: 'minute' })
        .task('b', 'B'.repeat(210)).focus('s', 'b', slices(todayInAppZone(), 60000))
      const h = await launchApp(fixture(data, language), { language })
      try {
        const { page } = h
        const check = async () => {
          await page.mouse.move(0, 0)
          const { violations } = await new AxeBuilder({ page }).setLegacyMode(true)
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
          expect(violations.filter(v => ['serious', 'critical'].includes(v.impact ?? ''))
            .map(v => [v.id, v.nodes.map(node => node.target)])).toEqual([])
        }
        await page.setViewportSize({ width: 600, height: 480 })
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
        await page.getByText('Projeto', { exact: true }).first().click()
        const group = page.getByRole('group', { name: en ? 'Focus' : 'Foco', exact: true })
        await group.getByRole('button', { name: en ? 'Start focus' : 'Iniciar foco' }).click()
        const pause = group.getByRole('button', { name: en ? 'Pause focus' : 'Pausar foco' })
        await pause.press('Enter')
        const resume = group.getByRole('button', { name: en ? 'Resume focus' : 'Retomar foco' })
        await expect(resume).toBeFocused()
        await expect(resume).toBeInViewport({ ratio: 1 })
        await expect(group).toContainText('1h30m')
        await check()
        await page.keyboard.press('Escape')
        await page.getByRole('button', { name: en ? 'Open the sidebar' : 'Abrir a barra lateral' }).click()
        await page.getByRole('navigation').getByRole('button', { name: en ? /^Reports/ : /^Relatórios/ }).click()
        await page.getByRole('heading', { level: 1 }).getByRole('button').first().click()
        await page.getByRole('menuitem', { name: en ? 'Productivity' : 'Produtividade' }).click()
        const title = en ? 'Focus time' : 'Tempo de foco'
        await page.getByRole('button', { name: title, exact: true }).click()
        const region = page.getByRole('region', { name: title })
        await expect(region.getByRole('listitem')).toHaveCount(2)
        await expect(region).toContainText(en ? 'No estimate' : 'Sem estimativa')
        expect(await region.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
        await check()
      } finally { await closeApp(h) }
    })
  }
}
for (const language of ['pt-BR', 'en'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test('E163: o nome do atalho permanece estável e o relógio descreve a sessão em ' + language + ' ' + theme, async () => {
      const en = language === 'en'
      const data = new BackupBuilder().setting('theme', theme).task('a', 'Leitura')
      const h = await launchApp(fixture(data, language), { language })
      try {
        const { page } = h
        await page.setViewportSize({ width: 1280, height: 720 })
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
        await page.getByText('Leitura', { exact: true }).first().click()
        const group = page.getByRole('group', { name: en ? 'Focus' : 'Foco', exact: true })
        const action = (name: string) => group.getByRole('button', { name, exact: true })
        await action(en ? 'Start focus' : 'Iniciar foco').click()
        await expect(action(en ? 'Pause focus' : 'Pausar foco')).toBeVisible()

        for (const paused of [false, true]) {
          if (paused) {
            await action(en ? 'Pause focus' : 'Pausar foco').click()
            await expect(action(en ? 'Resume focus' : 'Retomar foco')).toBeVisible()
          }
          await page.keyboard.press('Escape')
          await expect(group).toBeHidden()
          const state = paused ? (en ? 'Paused' : 'Em pausa') : (en ? 'Focusing' : 'Em foco')
          const side = page.getByRole('complementary')
          const link = side.getByRole('button', { name: state + ' — Leitura', exact: true })
          await link.focus()
          await expect(link).toBeFocused()
          const clock = side.getByRole('timer')
          await expect(clock).toHaveAttribute('aria-live', 'off')
          await expect(link).toHaveAccessibleDescription(/^\d{2}:\d{2}:\d{2}$/)
          const value = await clock.innerText()
          if (paused) await expect(link).toHaveAccessibleDescription(value)
          else {
            await expect(clock).not.toHaveText(value)
            await expect(link).not.toHaveAccessibleDescription(value)
            await expect(link).toHaveAccessibleDescription(/^\d{2}:\d{2}:\d{2}$/)
            await expect(link).toBeFocused()
          }
          await page.mouse.move(0, 0)
          const { violations } = await new AxeBuilder({ page }).setLegacyMode(true)
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
          expect(violations.filter(v => ['serious', 'critical'].includes(v.impact ?? ''))
            .map(v => [v.id, v.nodes.map(node => node.target)])).toEqual([])
          if (paused) await page.keyboard.press('Enter')
          else {
            const box = await clock.boundingBox()
            if (!box) throw new Error('Relógio fora da barra')
            await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
          }
          await expect(group).toBeVisible()
        }
      } finally { await closeApp(h) }
    })
  }
}
for (const finish of [false, true]) {
  test('E163: ao recolher a barra, Esc tem destino visível ' + (finish ? 'após encerrar' : 'com sessão ativa'), async () => {
    const h = await launchApp()
    try {
      const { page } = h
      await page.setViewportSize({ width: 1280, height: 600 })
      await addTask(page, 'Leitura')
      await openPanel(page, 'Leitura')
      await control(page, 'Iniciar foco').click()
      await expect(control(page, 'Pausar foco')).toBeVisible()
      await page.keyboard.press('Escape')
      const shortcut = page.getByRole('button', { name: 'Em foco — Leitura', exact: true })
      await shortcut.press('Enter')
      await expect(control(page, 'Encerrar foco')).toBeVisible()
      await page.setViewportSize({ width: 600, height: 480 })
      await expect(page.locator('[data-region="sidebar"][hidden]')).toHaveCount(1)
      if (finish) {
        await control(page, 'Encerrar foco').press('Enter')
        await expect(control(page, 'Iniciar foco')).toBeFocused()
      }
      await page.keyboard.press('Escape')
      await expect(details(page)).toBeHidden()
      const opener = page.getByRole('button', { name: 'Abrir a barra lateral', exact: true })
      await expect(opener).toBeFocused({ timeout: 2200 })
      await expect(opener).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('Enter')
      await expect(page.getByRole('complementary')).toBeVisible()
      await expect(shortcut).toHaveCount(finish ? 0 : 1)
    } finally { await closeApp(h) }
  })
}
