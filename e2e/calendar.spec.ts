import { expect, test, type Locator, type Page } from '@playwright/test'
import { addTask, closeApp, createProject, launchApp, setLayout } from './helpers'

async function calendar(page: Page): Promise<void> {
  await page.getByRole('navigation').getByRole('button', { name: /^Em breve/ }).click()
  await setLayout(page, 'Calendário')
  await expect(page.locator('[data-time-grid]')).toBeVisible()
}

async function box(element: Locator) {
  const bounds = await element.boundingBox()
  if (!bounds) throw new Error('Área do calendário sem posição')
  return bounds
}

async function saved(page: Page, content: string) {
  return page.evaluate(async (name) => {
    const { rea } = window as unknown as { rea: import('../src/shared/api').DesktopApi }
    const snapshot = await rea.bootstrap()
    if (!snapshot.ok) throw new Error(snapshot.error)
    const task = snapshot.data.tasks.find((item) => item.content === name)
    if (!task) return null
    const date = task.dueDatetime ? new Date(task.dueDatetime) : null
    return {
      day: task.dueDate,
      time: date && [date.getHours(), date.getMinutes()],
      duration: task.durationAmount,
      recurring: task.isRecurring,
      project: task.projectId
    }
  }, content)
}

async function drag(page: Page, chip: Locator, x: number, y: number, offset?: number): Promise<void> {
  const from = await box(chip)
  await page.mouse.move(from.x + from.width / 2, from.y + (offset ?? from.height / 2))
  await page.mouse.down()
  await page.mouse.move(x, y, { steps: 18 })
  await expect(chip).toHaveAttribute('aria-pressed', 'true')
}

async function quickAdd(page: Page, text: string): Promise<void> {
  const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
  const title = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
  await title.fill(text)
  await title.press('Enter')
  await expect(dialog).toBeHidden()
}

test('clique na semana leva o horário local à prévia do Q e à tarefa (E111)', async () => {
  const handle = await launchApp(undefined, { env: { TZ: 'Pacific/Kiritimati' } })
  try {
    const { page } = handle
    await calendar(page)
    const column = page.locator('[data-hour-day]').nth(2)
    const day = await column.getAttribute('data-hour-day')
    const grid = page.locator('[data-time-grid]')
    await grid.evaluate((el) => { el.scrollTop = 8 * 68 + 11 })
    const slot = await box(column)
    const x = slot.x + slot.width / 2
    // A few pixels away from the exact mark, after scrolling.
    await page.mouse.click(x, slot.y + 10 * 68 + 10)
    const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
    await dialog.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Encontro E111')
    await expect(dialog).toContainText('10:15', { timeout: 1800 })
    await quickAdd(page, 'Encontro E111 for 45min')
    await expect(column).toContainText('10:15–11:00')
    expect(await saved(page, 'Encontro E111')).toMatchObject({ day, time: [10, 15], duration: 45 })
    await page.mouse.click(x, slot.y + 11 * 68 + 34)
    await quickAdd(page, 'Horário digitado E111 às 12:40')
    await expect(column).toContainText('12:40')
    expect(await saved(page, 'Horário digitado E111')).toMatchObject({ day, time: [12, 40] })
    await grid.evaluate((el) => { el.scrollTop = el.scrollHeight })
    const last = await box(column)
    await page.mouse.click(x, last.y + 24 * 68 - 3)
    await quickAdd(page, 'Fim do dia E111')
    expect(await saved(page, 'Fim do dia E111')).toMatchObject({ day, time: [23, 45] })
  } finally {
    await closeApp(handle)
  }
})

test('mover o bloco conserva a pega e a duração na mesma coluna e depois de rolar (E111)', async () => {
  const handle = await launchApp()
  try {
    const { page } = handle
    await page.keyboard.press('q')
    await quickAdd(page, 'Faixa E111 todo dia às 10h for 60min')
    await calendar(page)
    const grid = page.locator('[data-time-grid]')
    await grid.evaluate((el) => { el.scrollTop = 8 * 68 })
    const block = page.locator('[data-calendar-task]').filter({ hasText: 'Faixa E111' })
    const column = page.locator('[data-hour-day]').filter({ has: block })
    const day = await column.getAttribute('data-hour-day')
    const from = await box(block)
    const offset = 38
    await drag(page, block, from.x + from.width / 2, from.y + offset + 51, offset)
    await expect(column.locator('[data-drop-time]')).toHaveText('10:45', { timeout: 1800 })
    await page.mouse.up()
    await expect(block).toContainText('10:45–11:45', { timeout: 1800 })
    expect(await saved(page, 'Faixa E111')).toMatchObject({ day, time: [10, 45], duration: 60, recurring: true })
    const columns = page.locator('[data-hour-day]')
    const other = columns.nth(day === await columns.first().getAttribute('data-hour-day') ? 1 : 0)
    const target = await box(other)
    const newDay = await other.getAttribute('data-hour-day')
    const x = target.x + target.width / 2
    const y = target.y + 10 * 68 + 17 + offset
    await drag(page, block, x, y, offset)
    await grid.evaluate((el) => { el.scrollTop += 68 })
    await expect(other.locator('[data-drop-time]')).toHaveText('11:15', { timeout: 1800 })
    await page.mouse.up()
    await expect(other).toContainText('11:15–12:15')
    expect(await saved(page, 'Faixa E111')).toMatchObject({ day: newDay, time: [11, 15], duration: 60, recurring: true })
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.keyboard.press('Control+z')
    await expect(block).toContainText('10:45–11:45')
    expect(await saved(page, 'Faixa E111')).toMatchObject({ day, time: [10, 45] })
  } finally {
    await closeApp(handle)
  }
})

test('dia todo, hora e Sem data são destinos distintos na semana (E111)', async () => {
  const handle = await launchApp()
  try {
    const { page } = handle
    await addTask(page, 'Livre E111')
    await calendar(page)
    const chip = page.locator('[data-calendar-task]').filter({ hasText: 'Livre E111' })
    const undated = page.getByRole('region', { name: 'Sem data' })
    await expect(undated).toContainText('Livre E111')
    await page.locator('[data-time-grid]').evaluate((el) => { el.scrollTop = 7 * 68 })
    const column = page.locator('[data-hour-day]').nth(3)
    const day = await column.getAttribute('data-hour-day')
    const target = await box(column)
    await drag(page, chip, target.x + 15, target.y + 9 * 68 + 34)
    await page.mouse.up()
    await expect(column).toContainText('09:30', { timeout: 1800 })
    expect(await saved(page, 'Livre E111')).toMatchObject({ day, time: [9, 30] })
    const allDay = page.locator(`[data-day="${day}"]`)
    const cell = await box(allDay)
    await drag(page, chip, cell.x + 25, cell.y + cell.height / 2)
    await page.mouse.up()
    await expect(allDay).toContainText('Livre E111')
    expect(await saved(page, 'Livre E111')).toMatchObject({ day, time: null })
    const side = await box(undated)
    await drag(page, chip, side.x + 5, side.y + 55)
    await page.mouse.up()
    await expect(undated).toContainText('Livre E111')
    expect(await saved(page, 'Livre E111')).toMatchObject({ day: null, time: null })
  } finally {
    await closeApp(handle)
  }
})

test('o mês mantém o destino na quinta linha mesmo com o ponteiro perto do rodapé (E111)', async () => {
  const handle = await launchApp()
  try {
    const { page } = handle
    await calendar(page)
    await page.getByRole('button', { name: 'Mês', exact: true }).click()
    await page.locator('[data-day]').nth(16).press('Enter')
    await quickAdd(page, 'Mensal E111 às 8h for 45min')
    const cell = page.locator('[data-day]').nth(4 * 7 + 2)
    const day = await cell.getAttribute('data-day')
    const chip = page.locator('[data-calendar-task]').filter({ hasText: 'Mensal E111' })
    const initial = await box(cell)
    await page.setViewportSize({ width: 1280, height: Math.round(initial.y + initial.height / 2 + 20) })
    const target = await box(cell)
    const bottom = await page.evaluate(() => window.innerHeight)
    const y = target.y + target.height / 2
    expect(bottom - y).toBeGreaterThan(0)
    expect(bottom - y).toBeLessThan(60)
    await drag(page, chip, target.x + target.width / 2, y)
    // Keep the pointer still for several auto-scroll ticks at the edge.
    await page.evaluate(() => new Promise<void>((resolve) => {
      let frames = 12
      const tick = (): void => { if (--frames) requestAnimationFrame(tick); else resolve() }
      requestAnimationFrame(tick)
    }))
    await page.mouse.up()
    await expect.poll(async () => (await saved(page, 'Mensal E111'))?.day, { timeout: 1800 }).toBe(day)
    await expect(cell).toContainText('Mensal E111')
    expect(await saved(page, 'Mensal E111')).toMatchObject({ day, time: [8, 0], duration: 45 })
    expect(Math.abs((await box(cell)).y - target.y)).toBeLessThanOrEqual(1)
  } finally {
    await closeApp(handle)
  }
})

test('o projeto do calendário acompanha a hora e a remoção da data no Q (E111)', async () => {
  const handle = await launchApp()
  try {
    const { page } = handle
    await createProject(page, 'Agenda E111')
    await page.getByRole('complementary').getByRole('button', { name: /^Agenda E111/ }).click()
    await setLayout(page, 'Calendário')
    const grid = page.locator('[data-time-grid]')
    await grid.evaluate((el) => { el.scrollTop = 0 })
    const column = page.locator('[data-hour-day]').nth(4)
    const slot = await box(column)
    const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
    await page.mouse.click(slot.x + 20, slot.y + 4)
    await dialog.getByRole('textbox', { name: 'Adicionar tarefa' }).fill('Início E111')
    await expect(dialog).toContainText('Agenda E111', { timeout: 1800 })
    await quickAdd(page, 'Início E111')
    await expect(column).toContainText('00:00')
    const first = await saved(page, 'Início E111')
    expect(first?.project).toBeTruthy()
    expect(first?.time).toEqual([0, 0])
    await page.mouse.click(slot.x + 20, slot.y + 120)
    const title = dialog.getByRole('textbox', { name: 'Adicionar tarefa' })
    await title.fill('Avulsa E111')
    await dialog.getByRole('button', { name: 'Remover data' }).click()
    await title.press('Enter')
    await expect(page.getByRole('region', { name: 'Sem data' })).toContainText('Avulsa E111')
    expect(await saved(page, 'Avulsa E111')).toMatchObject({ day: null, time: null, project: first?.project })
  } finally {
    await closeApp(handle)
  }
})

test('ao rolar o mês, o cabeçalho não aceita uma soltura na barra encoberta (E111)', async () => {
  const handle = await launchApp()
  try {
    const { page } = handle
    await page.setViewportSize({ width: 1280, height: 540 })
    await calendar(page)
    await page.getByRole('button', { name: 'Mês', exact: true }).click()
    const source = page.locator('[data-day]').nth(38)
    await source.press('Enter')
    await quickAdd(page, 'Protegida E111 às 9h for 45min')
    const chip = source.locator('[data-calendar-task]')
    await expect(chip).toBeVisible()
    await source.evaluate((el) => el.scrollIntoView({ block: 'end' }))
    const side = await box(page.getByRole('region', { name: 'Sem data' }))
    expect(side.y).toBeLessThan(25)
    const before = await saved(page, 'Protegida E111')
    await drag(page, chip, side.x + 50, 25)
    await page.mouse.up()
    expect(await saved(page, 'Protegida E111')).toEqual(before)
    await expect(chip).toBeVisible()
  } finally {
    await closeApp(handle)
  }
})

test('mover na horizontal mantém minutos fora da grade e não abre detalhes (E111)', async () => {
  const handle = await launchApp()
  try {
    const { page } = handle
    await page.keyboard.press('q')
    await quickAdd(page, 'Exata E111 hoje às 10:07')
    await calendar(page)
    await page.locator('[data-time-grid]').evaluate((el) => { el.scrollTop = 8 * 68 })
    const chip = page.locator('[data-calendar-task]').filter({ hasText: 'Exata E111' })
    const original = await saved(page, 'Exata E111')
    const columns = page.locator('[data-hour-day]')
    const next = columns.nth(original?.day === await columns.first().getAttribute('data-hour-day') ? 1 : 0)
    const from = await box(chip)
    const target = await box(next)
    await drag(page, chip, target.x + target.width / 2, from.y + from.height / 2)
    await page.mouse.up()
    await expect(next).toContainText('10:07', { timeout: 1500 })
    await expect(page.getByRole('dialog')).toHaveCount(0)
    // Finish this separate click outside dnd-kit's 50 ms capture after a drag.
    await chip.click({ delay: 80 })
    await expect(page.getByRole('dialog', { name: 'Detalhes da tarefa' })).toBeVisible()
  } finally {
    await closeApp(handle)
  }
})

test('a divisa exata entre colunas pertence ao novo dia (E111)', async () => {
  const handle = await launchApp()
  try {
    const { page } = handle
    await addTask(page, 'Divisa E111')
    await calendar(page)
    await page.getByRole('button', { name: 'Mês', exact: true }).click()
    const chip = page.locator('[data-calendar-task]').filter({ hasText: 'Divisa E111' })
    const row = page.locator('[data-day]').nth(15)
    const target = await box(row)
    const day = await row.getAttribute('data-day')
    const y = target.y + target.height / 2
    expect(await page.evaluate(([x, y]) =>
      document.elementFromPoint(x, y)?.closest('[data-day]')?.getAttribute('data-day'), [target.x, y]
    )).toBe(day)
    await drag(page, chip, target.x, y)
    await page.mouse.up()
    await expect.poll(async () => (await saved(page, 'Divisa E111'))?.day, { timeout: 1500 }).toBe(day)
  } finally {
    await closeApp(handle)
  }
})
