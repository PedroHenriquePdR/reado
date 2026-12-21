import { expect, test, type Page } from '@playwright/test'
import Database from 'better-sqlite3'
import { createHash } from 'node:crypto'
import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import type { DesktopApi } from '../src/shared/api'
import { APP_TIME_ZONE, closeApp, createProfile, launchApp, runBackupImport, todayInAppZone, type AppHandle } from './helpers'
import { memory } from './linux-memory'
import { writePerformanceBackup } from './perf-fixture'

// Reserve a new, disposable profile for each run. Both versions in a pair
// use the same local date, time zone, fixture and one worker. No forced GC.
const minute = 60_000
const warmup = 5
const blocks = 6
const actions = 8
const resting = 2
const count = 25_000
const id = 'perf-task-00000'
const title = 'Tarefa de performance 00000 relatório'
const target = 'Tarefa de performance 24999 rotina'
const first = (page: Page) => page.locator('[data-task-id="' + id + '"]')
const panel = (page: Page) => page.getByRole('dialog', { name: 'Detalhes da tarefa' })
const editor = (page: Page) => panel(page).getByRole('textbox', { name: 'Conteúdo da tarefa' })
const log = (event: string, payload: object) => console.log('[endurance]', JSON.stringify({ event, ...payload }))
const elapsed = (start: number) => Math.round(performance.now() - start)

function withDatabase<T>(profile: string, read: (db: Database.Database) => T): T {
  // Never pin the WAL across a user action or a rest interval.
  const db = new Database(join(profile, 'reado.db'), { readonly: true, fileMustExist: true })
  try {
    return db.transaction(() => read(db))()
  } finally {
    db.close()
  }
}

function savedTitle(profile: string) {
  return withDatabase(profile, db => db.prepare('SELECT content FROM tasks WHERE id = ?').pluck().get(id))
}

function inspect(profile: string, complete = false) {
  return withDatabase(profile, db => {
    if (complete) {
      expect(db.pragma('integrity_check', { simple: true })).toBe('ok')
      expect(db.pragma('foreign_key_check')).toEqual([])
    }
    const counts = db.prepare(`SELECT
      (SELECT count(*) FROM tasks) AS tasks,
      (SELECT count(*) FROM tasks WHERE project_id IS NULL) AS inbox,
      (SELECT count(*) FROM tasks WHERE deleted_at IS NOT NULL OR archived_at IS NOT NULL) AS hidden,
      (SELECT count(*) FROM task_completions) AS completions,
      (SELECT count(*) FROM change_log) AS history,
      (SELECT count(*) FROM activity_log) AS activities,
      (SELECT count(*) FROM focus_sessions WHERE ended_at IS NULL) AS active,
      (SELECT count(*) FROM focus_sessions) AS sessions`).get() as Record<string, number>
    const sessions = db.prepare(`SELECT id, elapsed_ms FROM focus_sessions
      WHERE task_id = ? AND completion_id IS NULL AND state = 'finished' AND ended_at IS NOT NULL
        AND elapsed_ms > 0 ORDER BY rowid`).all(id) as Array<{ id: string; elapsed_ms: number }>
    expect(db.prepare('SELECT content FROM tasks WHERE id = ?').pluck().get(id)).toBe(title)
    return { counts, sessions }
  })
}

async function windows(h: AppHandle) {
  return h.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()
    .map(w => ({ id: w.id, contents: w.webContents.id, visible: w.isVisible(), pid: w.webContents.getOSProcessId() }))
    .sort((a, b) => a.id - b.id))
}

type Windows = Awaited<ReturnType<typeof windows>>

async function openAndClose(h: AppHandle, baseline: Windows) {
  const start = performance.now()
  const [page, opened] = await Promise.all([
    h.app.waitForEvent('window', { timeout: 12_000 }),
    h.page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.desktop.openWindow('inbox'))
  ])
  expect(opened.ok).toBe(true)
  await expect(first(page).getByText(title, { exact: true })).toBeVisible()
  const ref = await h.app.browserWindow(page)
  try {
    await expect.poll(() => ref.evaluate(w => w.isVisible()), { intervals: [15, 30, 60] }).toBe(true)
    const openMs = elapsed(start)
    const extra = await ref.evaluate(w => ({ id: w.id, contents: w.webContents.id }))
    const current = await windows(h)
    expect(current).toHaveLength(baseline.length + 1)
    expect(current).toContainEqual(expect.objectContaining({ ...extra, visible: true }))
    expect(baseline.some(w => w.id === extra.id || w.contents === extra.contents)).toBe(false)
    let closeMs: number | undefined
    const beginClose = performance.now()
    page.once('close', () => { closeMs = elapsed(beginClose) })
    await ref.evaluate(w => { w.close() })
    // A closing window can still be listed after its webContents was
    // destroyed. Count every window, including hidden ones, until it leaves.
    await expect.poll(() => h.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), {
      message: 'Fechar a janela libera o recurso, inclusive se a janela ficar oculta', timeout: 6_000
    }).toBe(baseline.length)
    expect(await windows(h)).toEqual(baseline)
    await expect.poll(() => page.isClosed()).toBe(true)
    expect(closeMs).toBeDefined()
    return { openMs, closeMs }
  } finally {
    await ref.dispose()
  }
}

async function editAndUndo(h: AppHandle, index: number) {
  const { page, profile } = h
  const changed = 'Revisão de carga ' + index
  await first(page).getByText(title, { exact: true }).click()
  await editor(page).fill(changed)
  const save = performance.now()
  await panel(page).getByRole('button', { name: 'Fechar detalhes' }).click()
  await expect(panel(page)).toBeHidden()
  await expect(first(page).getByText(changed, { exact: true })).toBeVisible()
  const editMs = elapsed(save)
  expect(savedTitle(profile)).toBe(changed)
  const undo = performance.now()
  await page.keyboard.press('Control+z')
  await expect(first(page).getByText(title, { exact: true })).toBeVisible()
  const undoMs = elapsed(undo)
  expect(savedTitle(profile)).toBe(title)
  return { editMs, undoMs }
}

async function searchAndFocus(page: Page) {
  await page.keyboard.press('Control+k')
  const dialog = page.getByRole('dialog', { name: 'Buscar', exact: true })
  const field = dialog.getByRole('combobox')
  // Use a different previous hit even if the last search was remembered.
  const tasks = dialog.getByRole('group', { name: 'Tarefas', exact: true })
  const result = (name: string) => tasks.getByText(name, { exact: true })
  await field.fill(title)
  await expect(result(title)).toBeVisible()
  const begin = performance.now()
  await field.fill(target)
  await expect(result(target)).toBeVisible()
  await expect(result(title)).toHaveCount(0)
  const searchMs = elapsed(begin)
  await expect(tasks.getByRole('option')).toHaveCount(1)
  await result(target).click()
  await expect(editor(page)).toHaveText(target)
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()

  await first(page).getByText(title, { exact: true }).click()
  const button = (name: string) => panel(page).getByRole('button', { name, exact: true })
  await expect(button('Iniciar foco')).toBeVisible()
  const start = performance.now()
  await button('Iniciar foco').click()
  await expect(button('Pausar foco')).toBeVisible()
  const startMs = elapsed(start)
  await expect(panel(page).getByRole('timer')).not.toHaveText('00:00:00')
  const finish = performance.now()
  await button('Encerrar foco').click()
  await expect(button('Iniciar foco')).toBeVisible()
  const finishMs = elapsed(finish)
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()
  return { searchMs, startMs, finishMs }
}

async function sample(h: AppHandle, baseline: Windows) {
  await expect(h.page.locator('[data-task-id]')).toHaveCount(200)
  await expect(first(h.page).getByText(title, { exact: true })).toBeVisible()
  await expect(h.page.getByRole('dialog')).toHaveCount(0)
  const current = await windows(h)
  expect(current).toEqual(baseline)
  const elements = await h.page.evaluate(() => document.getElementsByTagName('*').length)
  const { mainPid, processes } = await h.app.evaluate(({ app }) => ({
    mainPid: process.pid,
    processes: app.getAppMetrics().map(p => ({ pid: p.pid, type: p.type }))
  }))
  const renderer = baseline.find(w => w.visible)!.pid
  const pids = new Set(processes.map(p => p.pid))
  expect(pids.size).toBe(processes.length)
  expect(pids.has(renderer) && pids.has(mainPid)).toBe(true)
  const usage = processes.map(({ pid, type }) => ({ pid, type, ...memory(pid) }))
  const total = usage.reduce((sum, m) => sum + m.pss, 0)
  const mainPss = usage.find(m => m.pid === mainPid)!.pss
  const rendererPss = usage.find(m => m.pid === renderer)!.pss
  expect(mainPss).toBeGreaterThan(0)
  expect(rendererPss).toBeGreaterThan(0)
  expect(total).toBeGreaterThanOrEqual(mainPss + rendererPss)
  return {
    windows: current.length, processes: processes.length, elements, pss: total, mainPss, rendererPss,
    processTypes: processes.map(p => p.type).sort()
  }
}

async function quit(h: AppHandle) {
  const exit = h.app.waitForEvent('close', { timeout: 15_000 })
  await h.app.evaluate(({ app }) => { setImmediate(() => app.quit()) })
  await exit
}

async function version(h: AppHandle, expected: string) {
  expect(await h.app.evaluate(({ app }) => [app.isPackaged, app.getVersion()])).toEqual([true, expected])
  await expect(first(h.page)).toBeVisible()
}

test('E165: fechar a janela libera o recurso e o trabalho persiste ao reabrir', async () => {
  test.skip(process.platform !== 'linux', 'A medição usa smaps_rollup do Linux')
  const expected: string = process.env.READO_BENCH_VERSION ?? JSON.parse(readFileSync('package.json', 'utf8')).version
  const date = process.env.READO_BENCH_DAY ?? todayInAppZone()
  expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  const now = new Date(date + 'T12:00:00')
  expect(new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIME_ZONE }).format(now)).toBe(date)
  const profile = createProfile()
  let h: AppHandle | null = null
  try {
    const file = join(profile, 'massa.json')
    writePerformanceBackup(file, { count, now })
    const digest = () => createHash('sha256').update(readFileSync(file)).digest('hex')
    const source = digest()
    runBackupImport(profile, file)
    h = await launchApp(profile)
    await version(h, expected)
    const baseline = await windows(h)
    expect(baseline.filter(w => w.visible)).toHaveLength(1)
    const base = inspect(profile)
    const stable = { tasks: count, inbox: 4_000, completions: 5_000, hidden: 0, active: 0 }
    expect(base.counts).toMatchObject({ ...stable, sessions: 0 })
    log('start', { version: expected, date, source, zone: APP_TIME_ZONE, warmup, blocks, actions, resting, minute, ...base.counts })

    let saved = base.sessions
    const origin = performance.now()
    const at = async (index: number) => {
      const deadline = origin + index * minute
      while (performance.now() < deadline) await delay(Math.ceil(deadline - performance.now()))
      return elapsed(deadline)
    }
    const block = actions + resting
    const length = warmup + blocks * block
    for (let index = 0; index < length; index++) {
      const offset = index - warmup
      const phase = offset < 0 ? 'warmup' : offset % block < actions ? 'cycle' : 'rest'
      const lateMs = await at(index)
      const begin = performance.now()
      const latencies = phase === 'rest' ? {} : {
        ...await openAndClose(h, baseline),
        ...await editAndUndo(h, index),
        ...await searchAndFocus(h.page)
      }
      const workMs = elapsed(begin)
      // Let temporary windows, notifications and drag layers settle.
      await delay(5_000)
      const state = await sample(h, baseline)
      const result = inspect(profile)
      const done = saved.length + (phase === 'rest' ? 0 : 1)
      expect(result.counts).toMatchObject({ ...stable, sessions: done })
      expect(result.sessions).toHaveLength(done)
      expect(result.sessions.slice(0, saved.length)).toEqual(saved)
      saved = result.sessions
      log(phase, {
        index, today: todayInAppZone(), block: offset < 0 ? 0 : Math.floor(offset / block) + 1, lateMs, workMs, atMs: elapsed(origin),
        ...state, ...latencies, ...result.counts
      })
      expect(elapsed(origin)).toBeLessThan((index + 1) * minute)
    }
    await at(length)
    const durationMs = elapsed(origin) - warmup * minute
    expect(durationMs).toBeGreaterThanOrEqual(blocks * block * minute)
    const final = await sample(h, baseline)
    expect(saved).toHaveLength(warmup + blocks * actions)
    log('end', { durationMs, ...final, sessions: saved.length })
    await quit(h)
    h = null
    h = await launchApp(profile)
    await version(h, expected)
    await expect(first(h.page).getByText(title, { exact: true })).toBeVisible()
    const current = await h.page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.focus.read())
    expect(current).toMatchObject({ ok: true, data: { active: null } })
    const persisted = inspect(profile, true)
    expect(persisted.counts).toMatchObject({ ...stable, sessions: saved.length })
    expect(persisted.sessions).toEqual(saved)
    expect(digest()).toBe(source)
    log('restart', { version: expected, source, ...persisted.counts })
    await quit(h)
    h = null
  } finally {
    if (h) await closeApp(h)
    else rmSync(profile, { recursive: true, force: true, maxRetries: 3 })
  }
})
