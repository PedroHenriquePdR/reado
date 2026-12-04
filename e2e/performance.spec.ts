import { expect, test, type Locator } from '@playwright/test'
import { rmSync } from 'node:fs'
import path from 'node:path'
import { closeApp, createProfile, launchApp, runBackupImport, type AppHandle } from './helpers'
import { writePerformanceBackup } from './perf-fixture'

const TASK_COUNT = 10_000

async function y(locator: Locator): Promise<number> {
  const box = await locator.boundingBox()
  return box?.y ?? Number.POSITIVE_INFINITY
}

test('10 mil tarefas: carga, busca, reordenação e undo', async () => {
  const profile = createProfile()
  const backupPath = path.join(profile, 'performance-backup.json')
  let handle: AppHandle | null = null

  try {
    const generateStart = Date.now()
    writePerformanceBackup(backupPath, { count: TASK_COUNT })
    const generateMs = Date.now() - generateStart

    const importStart = Date.now()
    runBackupImport(profile, backupPath)
    const importMs = Date.now() - importStart

    const launchStart = Date.now()
    handle = await launchApp(profile)
    const { page } = handle
    const firstTask = page.locator('[data-task-id="perf-task-00000"]')
    await expect(firstTask).toBeVisible()
    const startupMs = Date.now() - launchStart
    console.log(`[perf] startup ${startupMs}ms`)

    const renderedRows = await page.locator('[data-task-id]').count()
    const domNodes = await page.evaluate(() => document.getElementsByTagName('*').length)

    const bootstrap = await page.evaluate(async () => {
      const rea = (
        window as unknown as {
          rea: {
            bootstrap: () => Promise<{
              ok: boolean
              data?: { tasks: unknown[] }
            }>
          }
        }
      ).rea
      const start = performance.now()
      const result = await rea.bootstrap()
      if (!result.ok || !result.data) throw new Error('bootstrap falhou')
      return {
        ms: performance.now() - start,
        taskCount: result.data.tasks.length
      }
    })
    const bootstrapMs = bootstrap.ms
    console.log(`[perf] bootstrap ${Math.round(bootstrapMs)}ms`)

    await page.locator('button[aria-label="Buscar"]').click()
    const searchDialog = page.locator('[role="dialog"][aria-label="Buscar"]')
    const searchInput = searchDialog.locator('input')
    const searchStart = Date.now()
    await searchInput.fill('Tarefa de performance 09999')
    await expect(
      searchDialog.getByText('Tarefa de performance 09999 rotina', { exact: true })
    ).toBeVisible()
    const searchMs = Date.now() - searchStart
    await page.keyboard.press('Escape')
    await expect(searchDialog).toBeHidden()

    const first = page.locator('[data-task-id="perf-task-00000"]')
    const second = page.locator('[data-task-id="perf-task-00001"]')
    expect(await y(first)).toBeLessThan(await y(second))

    const dragHandle = first.locator('button[aria-label="Mover tarefa"]')
    const sourceBox = await dragHandle.boundingBox()
    const targetBox = await second.boundingBox()
    if (!sourceBox || !targetBox) throw new Error('Tarefa sem posição para arrastar')

    const reorderStart = Date.now()
    await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2)
    await page.mouse.down()
    await page.mouse.move(
      sourceBox.x + sourceBox.width / 2,
      sourceBox.y + sourceBox.height / 2 + 24,
      { steps: 8 }
    )
    await page.mouse.move(
      targetBox.x + targetBox.width / 2,
      targetBox.y + targetBox.height / 2,
      { steps: 15 }
    )
    await page.mouse.up()
    await expect.poll(async () => (await y(first)) > (await y(second)), {
      intervals: [10, 20, 50, 100]
    }).toBe(true)
    const reorderMs = Date.now() - reorderStart

    const undo = page.locator('button[aria-label="Desfazer"]')
    await expect(undo).toBeEnabled()
    const undoStart = Date.now()
    await undo.click()
    await expect.poll(async () => (await y(first)) < (await y(second)), {
      intervals: [10, 20, 50, 100]
    }).toBe(true)
    const undoMs = Date.now() - undoStart

    const loadMore = page.getByRole('button', { name: /Mostrar mais tarefas/ })
    await expect(loadMore).toBeVisible()
    const beforeLoadMore = await page.locator('[data-task-id]').count()
    await loadMore.click()
    await expect.poll(async () => page.locator('[data-task-id]').count()).toBeGreaterThan(
      beforeLoadMore
    )
    const afterLoadMoreRows = await page.locator('[data-task-id]').count()

    const metrics = {
      tasks: TASK_COUNT,
      bootstrapTaskCount: bootstrap.taskCount,
      renderedRows,
      afterLoadMoreRows,
      domNodes,
      generateMs,
      importMs,
      startupMs,
      bootstrapMs: Math.round(bootstrapMs),
      searchMs,
      reorderMs,
      undoMs
    }
    console.log(`[perf] ${JSON.stringify(metrics)}`)
    test.info().annotations.push({
      type: 'performance',
      description: JSON.stringify(metrics)
    })

    expect(bootstrap.taskCount).toBe(TASK_COUNT)
    expect(renderedRows).toBeGreaterThan(0)
    expect(renderedRows).toBeLessThanOrEqual(250)
    expect(startupMs).toBeLessThan(20_000)
    expect(bootstrapMs).toBeLessThan(3_000)
    expect(searchMs).toBeLessThan(2_000)
    expect(reorderMs).toBeLessThan(3_000)
    expect(undoMs).toBeLessThan(3_000)
  } finally {
    if (handle) await closeApp(handle)
    else rmSync(profile, { recursive: true, force: true })
  }
})
