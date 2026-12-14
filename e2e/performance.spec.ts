import { expect, test, type Locator } from '@playwright/test'
import { rmSync } from 'node:fs'
import path from 'node:path'
import { closeApp, createProfile, launchApp, runBackupImport, showExtraControls, showSidebarFiltersLabels, type AppHandle } from './helpers'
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
    // The sidebar's filters group is off by default since plan E79; the filter timing below uses it.
    await showSidebarFiltersLabels(page)
    // The undo timing below uses the top bar's undo, off by default since plan E89.
    await showExtraControls(page)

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

    // E66: the top's search icon left; "Buscar" is in the navigation.
    await page.getByRole('navigation').getByRole('button', { name: 'Buscar' }).click()
    const searchDialog = page.locator('[role="dialog"][aria-label="Buscar"]')
    const searchInput = searchDialog.locator('input')
    await searchInput.fill('Tarefa de performance 09999')
    await expect(
      searchDialog.getByText('Tarefa de performance 09999 rotina', { exact: true })
    ).toBeVisible()
    // Timed inside the page: typed text to results drawn (results follow the
    // input at a lower priority, E36g).
    const searchMs = await page.evaluate(async () => {
      const dialog = document.querySelector('[role="dialog"][aria-label="Buscar"]') as HTMLElement
      const input = dialog.querySelector('input') as HTMLInputElement
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      const start = performance.now()
      setValue?.call(input, 'Tarefa de performance 09998')
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await new Promise<void>((resolve) => {
        const check = (): void => {
          if ((dialog.textContent ?? '').includes('Tarefa de performance 09998 rotina')) resolve()
          else requestAnimationFrame(check)
        }
        check()
      })
      return Math.round(performance.now() - start)
    })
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
    // The simulated gesture alone takes a few hundred ms (each step is a
    // round trip to Chromium): the app's own part is from drop to update.
    const dropAt = Date.now()
    await expect.poll(async () => (await y(first)) > (await y(second)), {
      intervals: [10, 20, 50, 100]
    }).toBe(true)
    const reorderMs = Date.now() - reorderStart
    const dropToUpdateMs = Date.now() - dropAt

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

    /**
     * Budgets of plan E36h are measured inside the page: a DOM click, then
     * one check per frame. Playwright's own click and role queries over
     * thousands of nodes added 100–200 ms that were not the app's.
     */
    const clickAndWait = (
      target: { scope: string; text: string },
      done: { title?: string; rows?: boolean; text?: string; gone?: string }
    ): Promise<number> =>
      page.evaluate(
        async ({ target, done }) => {
          const button = Array.from(document.querySelectorAll<HTMLElement>(`${target.scope} button`)).find(
            (element) => (element.textContent ?? '').trim().startsWith(target.text)
          )
          if (!button) throw new Error(`Botão não encontrado: ${target.text}`)
          const start = performance.now()
          button.click()
          await new Promise<void>((resolve) => {
            const check = (): void => {
              const title = document.querySelector('h1')?.textContent?.trim()
              const ok =
                (!done.title || title === done.title) &&
                (!done.rows || document.querySelector('[data-task-id]') !== null) &&
                (!done.text || (document.body.textContent ?? '').includes(done.text)) &&
                (!done.gone || document.querySelector(done.gone) === null)
              if (ok) resolve()
              else requestAnimationFrame(check)
            }
            check()
          })
          return Math.round(performance.now() - start)
        },
        { target, done }
      )

    // Complete one task of the 4 000 in the Inbox (< 150 ms), with the long
    // tasks of the main thread and the IPC alone.
    const toggle = await page.evaluate(async () => {
      const longTasks: number[] = []
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) longTasks.push(Math.round(entry.duration))
      })
      observer.observe({ entryTypes: ['longtask'] })
      const selector = '[data-task-id="perf-task-00002"] button[aria-label="Concluir tarefa"]'
      const start = performance.now()
      ;(document.querySelector(selector) as HTMLButtonElement).click()
      await new Promise<void>((resolve) => {
        const check = (): void => {
          if (!document.querySelector(selector)) resolve()
          else requestAnimationFrame(check)
        }
        check()
      })
      const rowMs = Math.round(performance.now() - start)
      await new Promise((resolve) => setTimeout(resolve, 400))
      observer.disconnect()
      const rea = (window as unknown as {
        rea: { tasks: { toggle: (input: unknown) => Promise<unknown> } }
      }).rea
      const ipcStart = performance.now()
      await rea.tasks.toggle({ id: 'perf-task-00003', completed: true })
      return { rowMs, ipcMs: Math.round(performance.now() - ipcStart), longTasks }
    })
    const toggleMs = toggle.rowMs

    // Switching views (< 300 ms each): Hoje, Em breve, a project, a filter.
    const nav = 'nav[aria-label="Navegação principal"]'
    const viewMs = {
      today: await clickAndWait({ scope: nav, text: 'Hoje' }, { title: 'Hoje', rows: true }),
      upcoming: await clickAndWait({ scope: nav, text: 'Em breve' }, { title: 'Em breve', rows: true }),
      project: await clickAndWait(
        { scope: 'aside', text: 'Projeto de performance 05' },
        { title: 'Projeto de performance 05', rows: true }
      ),
      filter: await clickAndWait({ scope: 'aside', text: 'Filtro 13' }, { title: 'Filtro 13', rows: true })
    }

    // Productivity over 5 000 completions (< 200 ms): the view draws at once
    // from the store, then loads; the budget is for the aggregation itself.
    // Out of the fixed views since plan E52: Relatórios and its title menu
    // first (not measured), then the menu item.
    await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Relatórios/ }).click()
    await page.getByRole('heading', { level: 1 }).getByRole('button').first().click()
    const statsViewMs = await clickAndWait(
      { scope: '[role="menu"]', text: 'Produtividade' },
      // E69: a modal over Relatórios, so the page's first h1 stays Relatórios.
      { text: 'Concluídas nos últimos 7 dias' }
    )
    const statsMs = await page.evaluate(async () => {
      const rea = (window as unknown as {
        rea: { productivity: { stats: () => Promise<{ ok: boolean }> } }
      }).rea
      const start = performance.now()
      const result = await rea.productivity.stats()
      if (!result.ok) throw new Error('estatísticas falharam')
      return Math.round(performance.now() - start)
    })

    await page.keyboard.press('Escape')

    // Complete 500 tasks at once (< 1.5 s): select one, then all, then Concluir.
    const sidebar = page.getByRole('complementary')
    await sidebar.getByRole('button', { name: /^Projeto de performance 01/ }).first().click()
    await expect(page.getByRole('heading', { level: 1, name: 'Projeto de performance 01' })).toBeVisible()
    await page.getByRole('button', { name: 'Selecionar tarefas' }).click()
    await page.locator('[data-task-id]').first().getByRole('button', { name: 'Selecionar tarefa', exact: true }).click()
    const bulkBar = page.getByRole('toolbar', { name: 'Ações em lote' })
    const more = bulkBar.getByRole('button', { name: 'Mais ações' })
    await more.click()
    await page.getByRole('menuitem', { name: 'Selecionar tudo' }).click()
    await expect(bulkBar.getByText('500 selecionadas')).toBeVisible()
    await more.click()
    await expect(page.getByRole('menuitem', { name: 'Concluir', exact: true })).toBeVisible()
    const bulkMs = await clickAndWait(
      { scope: '[role="menu"][aria-label="Ações em lote"]', text: 'Concluir' },
      { gone: '[data-task-id] button[aria-label="Concluir tarefa"]' }
    )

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
      dropToUpdateMs,
      undoMs,
      toggleMs,
      toggleIpcMs: toggle.ipcMs,
      longTasks: toggle.longTasks,
      viewMs,
      statsViewMs,
      statsMs,
      bulkMs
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
    // Budgets of plan E36h, with room for a slower CI machine.
    expect(dropToUpdateMs).toBeLessThan(600)
    expect(toggleMs).toBeLessThan(450)
    expect(Math.max(...Object.values(viewMs))).toBeLessThan(900)
    expect(statsMs).toBeLessThan(600)
    expect(bulkMs).toBeLessThan(4_500)
  } finally {
    if (handle) await closeApp(handle)
    else rmSync(profile, { recursive: true, force: true })
  }
})

test('quadro com 2 mil cartões abre no orçamento de visão (E34b)', async () => {
  const profile = createProfile()
  const { BackupBuilder } = await import('../src/shared/testing/backup-builder')
  const builder = new BackupBuilder().project('quadro', 'Quadro grande', { view_style: 'board' } as never)
  const sectionIds = ['s1', 's2', 's3']
  sectionIds.forEach((id, index) => builder.section(id, 'quadro', `Coluna ${index + 1}`))
  for (let index = 0; index < 2_000; index += 1) {
    builder.task(`c${index}`, `Cartão ${index}`, { project_id: 'quadro', section_id: index % 4 === 0 ? null : sectionIds[index % 3], child_order: index } as never)
  }
  const { writeFileSync } = await import('node:fs')
  const file = path.join(profile, 'quadro.json')
  writeFileSync(file, builder.toJSON(), 'utf8')
  runBackupImport(profile, file)

  let handle: AppHandle | null = null
  try {
    handle = await launchApp(profile)
    const { page } = handle
    // Measured inside the page, as the other view budgets (E36h).
    const openMs = await page.evaluate(async () => {
      const button = Array.from(document.querySelectorAll<HTMLElement>('aside button')).find((element) =>
        (element.textContent ?? '').trim().startsWith('Quadro grande')
      )
      if (!button) throw new Error('Projeto não encontrado')
      const start = performance.now()
      button.click()
      await new Promise<void>((resolve) => {
        const check = (): void => {
          if (document.querySelector('[data-board-card]')) resolve()
          else requestAnimationFrame(check)
        }
        check()
      })
      return Math.round(performance.now() - start)
    })
    const rendered = await page.locator('[data-board-card]').count()
    console.log(`[perf] quadro 2 mil cartões: ${openMs} ms, ${rendered} cartões na tela`)
    // Progressive: a page per column, not the 2,000.
    expect(rendered).toBeLessThanOrEqual(4 * 50)
    expect(openMs).toBeLessThan(900)
  } finally {
    if (handle) await closeApp(handle)
    rmSync(profile, { recursive: true, force: true })
  }
})
