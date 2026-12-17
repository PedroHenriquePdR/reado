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

test('o mês mantém o destino na quinta semana mesmo com o ponteiro perto do rodapé (E111)', async () => {
  const handle = await launchApp()
  try {
    const { page } = handle
    await calendar(page)
    await page.getByRole('button', { name: 'Mês', exact: true }).click()
    await page.locator('[data-day]').nth(16).press('Enter')
    await quickAdd(page, 'Mensal E111 às 8h for 45min')
    const day = await page.locator('[data-day]').nth(4 * 7 + 2).getAttribute('data-day')
    const cell = page.locator('[data-day="' + day + '"]')
    const chip = page.locator('[data-calendar-task]').filter({ hasText: 'Mensal E111' })
    await page.setViewportSize({ width: 1280, height: 540 })
    // Put the fifth week of the month at the bottom, with one earlier week above the month.
    const port = page.locator('[data-month-scroll]')
    await expect.poll(async () => (await box(port)).y + (await box(port)).height).toBe(540)
    const area = await box(port)
    const row = Math.round(area.height / 6)
    await expect.poll(async () => (await box(cell)).height).toBe(row)
    await port.evaluate((el, line) => { el.scrollTop -= line }, row)
    await expect.poll(async () => (await box(cell)).y).toBe(area.y + 5 * row)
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

test('ao rolar o mês, o cabeçalho não aceita uma soltura acima da grade (E111)', async () => {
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
    const date = await source.getAttribute('data-day')
    const same = page.locator('[data-day="' + date + '"] [data-calendar-task]')
    const before = await saved(page, 'Protegida E111')
    await page.locator('[data-month-scroll]').evaluate(el => { el.scrollTop += Math.round(el.clientHeight / 6) })
    await expect(page.locator('[data-day]').nth(31)).toHaveAttribute('data-day', date!)
    const heading = await box(page.getByRole('columnheader').nth(3))
    await drag(page, same, heading.x + 50, heading.y + 15)
    await page.mouse.up()
    expect(await saved(page, 'Protegida E111')).toEqual(before)
    await expect(same).toBeInViewport()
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
    await page.getByRole('button', { name: 'Sem data', exact: true }).click()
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

async function setLocalClock(page: Page, year: number, month: number, day: number, hour: number) {
  const instant = await page.evaluate(([y, m, d, h]) => new Date(y, m - 1, d, h, 30).getTime(), [year, month, day, hour])
  await page.clock.setFixedTime(instant)
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
}

test('E132: a primeira hora aparece inteira, inclusive nas extremidades do dia', async () => {
  const h = await launchApp()
  try {
    const { page } = h
    await page.setViewportSize({ width: 1440, height: 900 })
    await setLocalClock(page, 2026, 12, 2, 11)
    await calendar(page)
    const hours = page.locator('[data-time-grid]')
    const month = page.getByRole('button', { name: 'Mês', exact: true })
    for (const hour of [11, 0, 1, 2, 14, 19, 23]) {
      await setLocalClock(page, 2026, 12, 2, hour)
      await month.click()
      await setLayout(page, 'Semana')
      await expect(hours).toBeVisible()
      const result = await hours.evaluate(el => {
        const top = el.getBoundingClientRect().top + el.clientTop
        const first = [...el.querySelectorAll('span')].find(n => n.textContent?.includes(':') &&
          n.getBoundingClientRect().bottom > top)
        if (!first) throw new Error('Sem rótulo de horário')
        return { offset: first.getBoundingClientRect().top - top, label: first.textContent,
          scroll: el.scrollTop, max: el.scrollHeight - el.clientHeight, height: el.scrollHeight }
      })
      expect(result.height).toBe(24 * 68)
      expect(result.offset, result.label ?? '').toBeGreaterThanOrEqual(0)
      expect(result.offset).toBeLessThan(68)
      const top = Math.min(result.max, Math.max(0, (hour - 1) * 68 - 10))
      // At the lower scroll limit a full 20 px label takes precedence.
      const center = Math.round(top / 68) * 68
      const safe = center > 0 && Math.abs(top - center) < 10 ? center - 10 : top
      expect(result.scroll).toBe(safe)
      await hours.evaluate(el => { el.scrollTop = 185 })
      await setLocalClock(page, 2026, 12, 2, (hour + 1) % 24)
      expect(await hours.evaluate(el => el.scrollTop)).toBe(185)
    }
  } finally {
    await closeApp(h)
  }
})

test('E132: PageDown muda o mês mesmo quando o destino já está na grade', async () => {
  const h = await launchApp()
  try {
    const { page } = h
    await setLocalClock(page, 2026, 12, 2, 10)
    await calendar(page)
    await page.getByRole('button', { name: 'Mês', exact: true }).click()
    const cell = (date: string) => page.locator('[role="gridcell"][data-day="' + date + '"]')
    const title = page.locator('main [aria-live="polite"]').filter({ has: page.locator('strong') })
    const december = cell('2026-12-02')
    const january = cell('2027-01-02')
    await expect(january).toBeAttached()
    await december.press('PageDown')
    await expect(january).toBeFocused()
    await expect(title).toHaveText(/janeiro\s*2027/i, { timeout: 1800 })
    await page.keyboard.press('PageUp')
    await expect(december).toBeFocused()
    await expect(title).toHaveText(/dezembro\s*2026/i)
    await cell('2026-12-31').press('ArrowRight')
    await expect(cell('2027-01-01')).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(cell('2026-12-31')).toBeFocused()
    await expect(page.locator('[role="gridcell"][tabindex="0"]')).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

async function openPicker(page: Page) {
  await page.getByRole('navigation').getByRole('button', { name: /^Hoje/ }).click()
  await page.keyboard.press('q')
  const q = page.getByRole('dialog', { name: 'Adicionar tarefa' })
  await q.getByRole('button', { name: 'Ações da tarefa' }).click()
  await page.getByRole('menuitem', { name: 'Data', exact: true }).click()
  const picker = page.getByRole('dialog', { name: 'Escolher data' })
  await expect(picker.locator('input').first()).toBeFocused()
  return picker
}

for (const theme of ['light', 'dark'] as const) {
  test('E132: navegar pelo seletor e voltar ao mês atual sem escolher outra data em ' + theme, async () => {
    const h = await launchApp()
    try {
      const { page } = h
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      await page.setViewportSize({ width: 1440, height: 900 })
      await setLocalClock(page, 2028, 1, 31, 10)
      const picker = await openPicker(page)
      const current = picker.getByRole('button', { name: 'Voltar ao mês atual' })
      const prev = picker.getByRole('button', { name: 'Mês anterior' })
      const next = picker.getByRole('button', { name: 'Próximo mês' })
      const day = (date: string) => picker.locator('[data-day="' + date + '"]')
      const jan31 = day('2028-01-31')
      await expect(jan31).toHaveAttribute('aria-pressed', 'true')
      await expect(current).toBeDisabled({ timeout: 1800 })
      expect(await box(picker)).toMatchObject({ width: 252, height: 555 })
      for (const control of [prev, current, next]) expect(await box(control)).toMatchObject({ width: 24, height: 24 })
      expect((await box(next)).x - (await box(prev)).x).toBeCloseTo(59.7, 1)
      const days = await picker.locator('[data-day]').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-day')))
      expect(days).toHaveLength(30 + 31 + 31 + 29 + 31)
      expect(new Set(days).size).toBe(days.length)
      await expect(picker.locator('[data-day][tabindex="0"]')).toHaveCount(1)
      expect((await box(day('2028-01-17'))).y - (await box(day('2028-01-10'))).y).toBe(32)
      expect(await box(jan31)).toMatchObject({ height: 28 })
      expect(await box(jan31.locator('span'))).toMatchObject({ width: 24, height: 24 })
      await next.click()
      const leap = day('2028-02-29')
      await expect(leap).toHaveAttribute('tabindex', '0')
      await expect(current).toBeEnabled()
      await current.click()
      await expect(jan31).toBeFocused()
      await expect(current).toBeDisabled()
      await prev.click()
      await expect(day('2027-12-31')).toHaveAttribute('tabindex', '0')
      await current.click()
      await expect(jan31).toHaveAttribute('aria-pressed', 'true')
      await page.setViewportSize({ width: 680, height: 480 })
      await expect.poll(async () => (await box(picker)).height).toBe(448)
      await page.keyboard.press('PageDown')
      await expect(leap).toBeFocused()
      await expect(leap).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('ArrowRight')
      await expect(day('2028-03-01')).toBeFocused()
      await page.keyboard.press('ArrowLeft')
      await expect(leap).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(picker).toBeHidden()
      await expect(page.getByRole('dialog', { name: 'Adicionar tarefa' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.locator('[data-task-id]')).toHaveCount(0)
    } finally {
      await closeApp(h)
    }
  })
}

test('E132: ao tentar ultrapassar a série com a lista rolada, o aviso e o campo voltam à vista', async () => {
  const h = await launchApp()
  try {
    const { page } = h
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 680, height: 480 })
    await setLocalClock(page, 2026, 12, 1, 11)
    await page.keyboard.press('q')
    const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
    const picker = page.getByRole('dialog', { name: 'Escolher data' })
    await dialog.getByRole('button', { name: 'Ações da tarefa' }).click()
    await page.getByRole('menuitem', { name: 'Data', exact: true }).click()
    const field = picker.getByLabel('Digite a data')
    await field.fill('todo dia até hoje')
    await field.press('Enter')
    await expect(picker).toBeHidden()
    await dialog.getByRole('button', { name: 'Data', exact: true }).click()
    const last = picker.locator('[data-day="2026-12-31"]')
    await picker.evaluate(el => { el.scrollTop = el.scrollHeight })
    await expect(last).toBeInViewport()
    await expect(field).not.toBeInViewport()
    await last.click()
    const warning = picker.getByText('Essa data fica depois do fim da repetição')
    await expect(warning).toBeInViewport({ ratio: 1, timeout: 1800 })
    await expect(field).toBeFocused()
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await expect(field).toHaveAccessibleDescription('Essa data fica depois do fim da repetição')
    await field.fill('amanhã')
    await expect(warning).toHaveCount(0)
    await expect(field).not.toHaveAttribute('aria-invalid', 'true')
    await field.press('Escape')
    await expect(picker).toBeHidden()
    await expect(dialog).toBeVisible()
    await expect(page.locator('[data-task-id]')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E132: o fim da rolagem mantém íntegro o rótulo superior e deixa alcançar 23h45', async () => {
  const h = await launchApp()
  try {
    const { page } = h
    await page.setViewportSize({ width: 1440, height: 739 })
    await setLocalClock(page, 2026, 12, 2, 23)
    await calendar(page)
    const grid = page.locator('[data-time-grid]')
    for (const height of [739, 875, 735, 743, 900]) {
      await page.getByRole('button', { name: 'Mês', exact: true }).click()
      await page.setViewportSize({ width: 1440, height })
      await setLayout(page, 'Semana')
      const result = await grid.evaluate(el => {
        const top = el.getBoundingClientRect().top + el.clientTop
        const first = [...el.querySelectorAll('span')].find(n => n.textContent?.includes(':') &&
          n.getBoundingClientRect().bottom > top)
        if (!first) throw new Error('Falta o horário')
        return { offset: first.getBoundingClientRect().top - top, remaining: el.scrollHeight - el.clientHeight - el.scrollTop }
      })
      expect(result.offset, String(height)).toBeGreaterThanOrEqual(0)
      expect(result.remaining).toBeLessThan(20)
      await grid.evaluate(el => { el.scrollTop = el.scrollHeight })
      const column = page.locator('[data-hour-day]').nth(2)
      const rect = await box(column)
      await page.mouse.click(rect.x + rect.width / 2, rect.y + 24 * 68 - 3)
      const add = page.getByRole('dialog', { name: 'Adicionar tarefa' })
      // The collapsed composer reveals the date chip when given a title.
      const title = add.getByRole('textbox', { name: 'Adicionar tarefa' })
      await title.fill('Fim do dia')
      await expect(add).toContainText('23:45', { timeout: 1800 })
      await title.fill('')
      await page.keyboard.press('Escape')
      await expect(add).toBeHidden()
    }
  } finally {
    await closeApp(h)
  }
})
