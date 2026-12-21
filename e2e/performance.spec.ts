import { expect, test, type Page } from '@playwright/test'
import type { DesktopApi } from '../src/shared/api'
import { rmSync } from 'node:fs'
import path from 'node:path'
import { closeApp, createProfile, launchApp, runBackupImport, showExtraControls, showSidebarFiltersLabels, type AppHandle } from './helpers'
import { writePerformanceBackup } from './perf-fixture'

const TASK_COUNT = 10_000

/** Read both visible positions from one frame. An absent row is never a move. */
function rowOrder(page: Page): Promise<number | null> {
  return page.evaluate(() => {
    const a = document.querySelector('[data-task-id="perf-task-00000"]')
    const b = document.querySelector('[data-task-id="perf-task-00001"]')
    if (!a || !b) return null
    const first = a.getBoundingClientRect()
    const second = b.getBoundingClientRect()
    if (!first.height || !second.height) return null
    // During the drag the preview can already be lower than its sibling.
    const order = a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
    return Math.sign(first.top - second.top) === order ? order : null
  })
}

/** Outside the timers: verify what the main process stored. */
function storedOrder(page: Page) {
  return page.evaluate(async () => {
    const { rea } = window as unknown as { rea: DesktopApi }
    const snapshot = await rea.bootstrap()
    if (!snapshot.ok) throw new Error(snapshot.error)
    const tasks = snapshot.data.tasks
    return ['00000', '00001', '00002'].map((number) => {
      const row = tasks.find((task) => task.id === 'perf-task-' + number)
      if (!row) throw new Error('Tarefa ausente ' + number)
      return [row.parentId, row.childOrder]
    })
  })
}

function storedCompletions(page: Page) {
  return page.evaluate(async () => {
    const { rea } = window as unknown as { rea: DesktopApi }
    const snapshot = await rea.bootstrap()
    const totals = await rea.productivity.stats()
    if (!snapshot.ok || !totals.ok) throw new Error('Não foi possível conferir as conclusões')
    const group = snapshot.data.tasks.filter((task) => task.projectId === 'perf-project-01')
    return {
      tasks: group.length,
      completed: group.filter((task) => task.isCompleted).length,
      history: totals.data.totalCompleted
    }
  })
}

async function measureDragAndUndo(page: Page) {
  const first = page.locator('[data-task-id="perf-task-00000"]')
  const second = page.locator('[data-task-id="perf-task-00001"]')
  expect(await rowOrder(page)).toBe(-1)
  const beforeDrag = await storedOrder(page)
  expect(beforeDrag).toEqual([[null, 1], [null, 2], [null, 3]])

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
    // Preserve the handle's X. A horizontal move indents the task.
    sourceBox.x + sourceBox.width / 2,
    targetBox.y + targetBox.height / 2,
    { steps: 15 }
  )
  await page.mouse.up()
  // The simulated gesture alone takes a few hundred ms (each step is a
  // round trip to Chromium): the app's own part is from drop to update.
  const dropAt = Date.now()
  await expect.poll(() => rowOrder(page), { intervals: [10, 20, 50, 100] }).toBe(1)
  const reorderMs = Date.now() - reorderStart
  const dropToUpdateMs = Date.now() - dropAt
  const [[parent, position], secondStored, thirdStored] = await storedOrder(page)
  expect(parent).toBeNull()
  expect(position).toBeGreaterThan(2)
  expect(position).toBeLessThan(3)
  expect([secondStored, thirdStored]).toEqual(beforeDrag.slice(1))

  const undo = page.locator('button[aria-label="Desfazer"]')
  await expect(undo).toBeEnabled()
  const undoStart = Date.now()
  await undo.click()
  await expect.poll(() => rowOrder(page), { intervals: [10, 20, 50, 100] }).toBe(-1)
  const undoMs = Date.now() - undoStart
  expect(await storedOrder(page)).toEqual(beforeDrag)
  return { reorderMs, dropToUpdateMs, undoMs, undo }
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

    const { reorderMs, dropToUpdateMs, undoMs, undo } = await measureDragAndUndo(page)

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
      const { rea } = window as unknown as { rea: DesktopApi }
      const ipcStart = performance.now()
      const result = await rea.tasks.toggle({ id: 'perf-task-00003', completed: true })
      const ipcMs = Math.round(performance.now() - ipcStart)
      if (!result.ok || result.data.id !== 'perf-task-00003' || !result.data.isCompleted) {
        throw new Error('O processo principal não confirmou a conclusão da tarefa')
      }
      return { rowMs, ipcMs, longTasks }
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
    const beforeBatch = await storedCompletions(page)
    expect(beforeBatch).toMatchObject({ tasks: 500, completed: 0 })
    const bulkMs = await clickAndWait(
      { scope: '[role="menu"][aria-label="Ações em lote"]', text: 'Concluir' },
      { gone: '[data-task-id] button[aria-label="Concluir tarefa"]' }
    )

    expect(await storedCompletions(page)).toEqual({
      tasks: 500, completed: 500, history: beforeBatch.history + 500
    })
    await undo.click()
    await expect(page.locator('[data-task-id="perf-task-04000"]')).toBeVisible()
    expect(await storedCompletions(page)).toEqual(beforeBatch)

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

test('E154: 25 mil tarefas com troca de busca até a última da base', () => measureSearch(25_000))
test('E164: 50 mil tarefas, busca até a tarefa 49999, reordenação e desfazer', () => measureSearch(50_000))

async function measureSearch(count: 25_000 | 50_000) {
  const profile = createProfile()
  const backupPath = path.join(profile, 'performance-backup.json')
  const last = String(count - 1)
  let handle: AppHandle | null = null
  try {
    const start = Date.now()
    writePerformanceBackup(backupPath, { count })
    const generated = Date.now()
    runBackupImport(profile, backupPath)
    const imported = Date.now()
    handle = await launchApp(profile)
    const { page } = handle
    await expect(page.locator('[data-task-id="perf-task-00000"]')).toBeVisible()
    const startupMs = Date.now() - imported
    // The first frame may contain only 60 or 140 items. Sample the DOM
    // once the first page settles, outside the first-visible-row timer.
    await expect(page.locator('[data-task-id]')).toHaveCount(200)
    const rows = await page.locator('[data-task-id]').count()
    const dom = await page.evaluate(() => document.getElementsByTagName('*').length)
    const snapshot = await page.evaluate(async last => {
      const start = performance.now()
      const result = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      if (!result.ok) throw new Error(result.error)
      const ms = Math.round(performance.now() - start)
      const tasks = result.data.tasks
      return {
        ms, total: tasks.length, inbox: tasks.filter(t => t.projectId === null).length,
        matches: tasks.filter(t => t.id === 'perf-task-' + last).map(t => t.content)
      }
    }, last)
    const title = 'Tarefa de performance ' + last + ' rotina'
    expect(snapshot.total).toBe(count)
    expect(snapshot.inbox).toBe(4_000)
    expect(snapshot.matches).toEqual([title])
    expect(rows).toBeGreaterThan(0)
    expect(rows).toBeLessThanOrEqual(250)
    await page.getByRole('navigation').getByRole('button', { name: 'Buscar' }).click()
    const dialog = page.getByRole('dialog', { name: 'Buscar', exact: true })
    const field = dialog.getByRole('combobox')
    const previous = 'Tarefa de performance 09999 rotina'
    await field.fill(previous)
    const resultIds = () => dialog.locator('[role="option"][data-result-task-id]')
      .evaluateAll(items => items.map(item => item.getAttribute('data-result-task-id')))
    await expect(dialog.getByText(previous, { exact: true })).toBeVisible()
    expect(await resultIds()).toEqual(['perf-task-09999'])

    // Time a change between two real results. Reading the input or finding
    // the previous result still in the DOM is not a successful search.
    const searchMs = await field.evaluate(async (el, { title, previous }) => {
      const root = el.closest('[role="dialog"]')!
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      const start = performance.now()
      set.call(el, title)
      el.dispatchEvent(new Event('input', { bubbles: true }))
      for (;;) {
        await new Promise(requestAnimationFrame)
        const labels = Array.from(root.querySelectorAll('[role="option"]'), item => item.textContent ?? '')
        if (labels.some(text => text.includes(title)) && !labels.some(text => text.includes(previous))) break
        if (performance.now() - start > 15000) throw new Error('A busca não chegou à última tarefa')
      }
      return Math.round(performance.now() - start)
    }, { title, previous })
    await expect(dialog.getByText(previous, { exact: true })).toHaveCount(0)
    expect(await resultIds()).toEqual(['perf-task-' + last])
    const hit = dialog.getByRole('option').filter({ hasText: title })
    await expect(hit).toHaveCount(1)
    await expect(hit).toBeVisible()
    await hit.click()
    const detail = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
    const heading = detail.locator('[data-detail-task-id]')
    await expect(heading).toHaveAttribute('data-detail-task-id', 'perf-task-' + last)
    await expect(heading.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveText(title)
    await page.keyboard.press('Escape')
    await expect(detail).toBeHidden()
    await showExtraControls(page)
    const { reorderMs, dropToUpdateMs, undoMs } = await measureDragAndUndo(page)

    const metrics = {
      tasks: count, inbox: snapshot.inbox, generateMs: generated - start, importMs: imported - generated,
      startupMs, bootstrapMs: snapshot.ms, renderedRows: rows, domNodes: dom, searchMs,
      reorderMs, dropToUpdateMs, undoMs
    }
    console.log(`[perf] ${JSON.stringify(metrics)}`)
    test.info().annotations.push({ type: 'performance', description: JSON.stringify(metrics) })
  } finally {
    if (handle) await closeApp(handle)
    else rmSync(profile, { recursive: true, force: true })
  }
}
