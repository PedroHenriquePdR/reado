import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { closeApp, createProfile, launchApp, runBackupImport } from './helpers'
import { writePerformanceBackup } from './perf-fixture'

type Sample = {
  open: number
  pss: number
  rss: number
  renderer: number
  processes: number
  rows: number
  elements: number
}

function memory(pid: number) {
  const counters = readFileSync('/proc/' + pid + '/smaps_rollup', 'utf8')
  const value = (name: 'Pss' | 'Rss') => {
    const result = counters.match(new RegExp('^' + name + ':\\s+(\\d+) kB', 'm'))
    if (!result) throw new Error('Contador de memória indisponível, ' + name)
    return Number(result[1])
  }
  return { pss: value('Pss'), rss: value('Rss') }
}

async function sample(now: Date, version: string, count: number): Promise<Sample> {
  const profile = createProfile()
  const file = join(profile, 'massa.json')
  writePerformanceBackup(file, { count, now })
  runBackupImport(profile, file)
  const start = performance.now()
  const h = await launchApp(profile)
  try {
    const { app, page } = h
    await expect(page.locator('[data-task-id="perf-task-00000"]')).toBeVisible()
    const open = Math.round(performance.now() - start)
    // Fixed sampling instant, independent of the startup timer above.
    await page.waitForTimeout(1500)
    const { rows, elements } = await page.evaluate(() => ({
      rows: document.querySelectorAll('[data-task-id]').length,
      elements: document.querySelectorAll('*').length
    }))
    const info = await app.evaluate(({ app, BrowserWindow }) => ({
      version: app.getVersion(),
      packaged: app.isPackaged,
      renderer: BrowserWindow.getAllWindows().find(w => w.isVisible())?.webContents.getOSProcessId(),
      pids: app.getAppMetrics().map(p => p.pid)
    }))
    expect(info.version).toBe(version)
    expect(info.packaged).toBe(true)
    expect(rows).toBe(200)
    expect(info.pids).toContain(info.renderer)
    const usage = info.pids.map(memory)
    const pss = usage.reduce((sum, m) => sum + m.pss, 0)
    const rss = usage.reduce((sum, m) => sum + m.rss, 0)
    const renderer = usage[info.pids.indexOf(info.renderer!)].pss
    expect(pss).toBeGreaterThanOrEqual(renderer)
    expect(renderer).toBeGreaterThan(0)
    expect(rss).toBeGreaterThanOrEqual(pss)
    // Count the imported tasks after sampling so a second bootstrap does
    // not influence memory. Both a truncated and a complete list can show 200 rows.
    const counts = await page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      if (!result.ok) throw new Error('Não foi possível conferir as tarefas importadas')
      const { tasks } = result.data
      return { total: tasks.length, inbox: tasks.filter(t => t.projectId === null).length }
    })
    expect(counts).toEqual({ total: count, inbox: 4_000 })
    return { open, pss, rss, renderer, processes: info.pids.length, rows, elements }
  } finally {
    await closeApp(h)
  }
}

for (const [stage, count] of [['E145', 10_000], ['E154', 25_000], ['E164', 50_000]] as const) {
  test(`${stage}: mediana de cinco aberturas da Entrada com ${count / 1000} mil tarefas na base, no Linux`, async () => {
    test.skip(process.platform !== 'linux', 'A medida usa smaps_rollup do Linux')
    const version: string = JSON.parse(readFileSync('package.json', 'utf8')).version
    const date = new Date()
    date.setDate(date.getDate() + 1)
    const samples: Sample[] = []
    for (let index = 1; index <= 5; index++) {
      const result = await sample(date, version, count)
      console.log('[memória]', count, index, version, JSON.stringify(result))
      samples.push(result)
    }
    const keys = Object.keys(samples[0]) as (keyof Sample)[]
    const medians = Object.fromEntries(keys.map(key => [key, samples.map(m => m[key]).sort((a, b) => a - b)[2]]))
    console.log('[memória] Medianas em ms e KiB', count, version, JSON.stringify(medians))
  })
}
