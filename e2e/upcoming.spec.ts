import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { IPC } from '../src/shared/ipc'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, dragTo, hold, launchApp, releaseWithoutPaint, runBackupImport, runCliStatus, type AppHandle } from './helpers'

const button = (scope: Page | Locator, name: string) => scope.getByRole('button', { name, exact: true })
const main = (page: Page) => page.getByRole('main')
const strip = (page: Page) => page.locator('[data-upcoming-bar]')
const month = (page: Page) => main(page).getByRole('button', { name: /^\p{Lu}\p{Ll}+ \d{4}$/u })
const group = (page: Page, id: string) => page.locator('[data-group="' + id + '"]')
const mini = (page: Page) => page.getByRole('dialog', { name: 'Ir para um dia' })
const selected = (page: Page) => strip(page).locator('[data-selected]')
const box = (item: Locator) => item.evaluate(node => {
  const { x, y, width, height } = node.getBoundingClientRect()
  return [x, y, width, height].map(Math.round)
})
const frame = (page: Page) => page.evaluate(() => new Promise<void>(resolve =>
  requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))

function sample(theme: 'dark' | 'light' = 'light', week: 'monday' | 'sunday' = 'monday') {
  return new BackupBuilder().setting('theme', theme).setting('startOfWeek', week).setting('language', 'pt-BR')
}

async function upcoming(data = sample(), date = '2026-12-17', zone = 'America/Sao_Paulo') {
  const profile = createProfile()
  const file = join(profile, 'agenda.json')
  writeFileSync(file, data.toJSON())
  runBackupImport(profile, file, zone)
  const handle = await launchApp(profile, { env: { TZ: zone }, language: 'pt-BR' })
  const { page } = handle
  try {
    await page.setViewportSize({ width: 1440, height: 900 })
    const instant = await page.evaluate(day => new Date(day + 'T10:15:00').getTime(), date)
    await page.clock.setFixedTime(instant)
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await page.getByRole('navigation').getByRole('button', { name: /^Em breve/ }).click()
    await expect(strip(page)).toBeVisible()
    return handle
  } catch (error) {
    await closeApp(handle)
    throw error
  }
}

const saved = (page: Page) => page.evaluate(async () => {
  const api = (window as unknown as { rea: DesktopApi }).rea
  const data = await api.bootstrap()
  const history = await api.history.status()
  if (!data.ok || !history.ok) throw new Error('Falha ao consultar a base de ensaio')
  return { tasks: data.data.tasks, history: history.data }
})

for (const theme of ['light', 'dark'] as const) {
  test('E151: navegação por semana, mês com rolagem e foco em ' + theme, async () => {
    const h = await upcoming(sample(theme).task('a', 'Ler', { due_date: '2026-12-12' }))
    try {
      const { page } = h
      const nav = main(page).getByRole('group', { name: 'Navegar pelas semanas' })
      expect(await box(nav)).toEqual([1144, 107, 105, 32])
      expect((await box(button(nav, 'Hoje'))).slice(-1)).toEqual([32])
      await expect(button(nav, 'Semana anterior')).toBeDisabled()
      const week = strip(page)
      await expect(week).toHaveRole('grid')
      await expect(week.getByRole('gridcell')).toHaveCount(7)
      await expect(week.getByRole('button').first()).toBeDisabled()
      await expect(week.getByRole('button').nth(3)).toHaveAttribute('aria-current', 'date')
      expect((await box(selected(page).locator('span'))).slice(2)).toEqual([23, 20])
      expect((await box(button(group(page, 'overdue'), 'Reagendar')))[1]).toBe(208)
      const picker = mini(page)
      const trigger = month(page)
      const [x, y, w, height] = await box(trigger)
      expect([x, y, height]).toEqual([445, 109, 28])
      await trigger.click()
      await expect(button(picker, 'Próximo mês')).toBeFocused()
      const [mx, my, mw, mh] = await box(picker)
      expect([my, mw, mh]).toEqual([141, 252, 242])
      expect(Math.abs(mx + mw / 2 - x - w / 2)).toBeLessThanOrEqual(1)
      const scroller = picker.locator('[data-picker-months]')
      expect((await box(scroller)).slice(2)).toEqual([250, 180])
      await expect(scroller.locator('[data-day]').first()).toHaveAttribute('data-day', '2026-12-17')
      await expect(scroller.locator('[data-day="2026-12-17"]')).toHaveCSS('font-weight', '700')
      await expect(scroller.locator('[data-day="2027-01-01"]')).toBeInViewport()
      await scroller.hover()
      await page.mouse.wheel(0, 238)
      await expect.poll(() => scroller.evaluate(el => el.scrollTop)).toBeGreaterThan(200)
      await page.keyboard.press('Escape')
      await expect(trigger).toBeFocused()
      await expect(selected(page)).toContainText('17')
      const next = button(nav, 'Próxima semana')
      await next.click()
      await next.click()
      await expect(selected(page)).toHaveCount(0)
      await expect(group(page, 'overdue')).toBeInViewport()
      await expect(trigger).toHaveText('Dezembro 2026')
      const first = week.getByRole('button').nth(4)
      await first.click()
      await expect(first).toBeFocused()
      await expect(selected(page)).toContainText('1')
      await expect(trigger).toHaveText('Janeiro 2027')
      await expect.poll(async () => (await box(group(page, '2027-01-01')))[1]).toBe(112)
      await expect.poll(async () => (await box(nav)).slice(0, 2)).toEqual([956, 12])
      await trigger.click()
      await expect(button(picker, 'Mês anterior')).toBeFocused()
      expect((await box(picker)).slice(0, 2)).toEqual([725, 51])
      await page.keyboard.press('Escape')
      await page.setViewportSize({ width: 600, height: 480 })
      await expect.poll(async () => (await box(week)).slice(0, 3)).toEqual([56, 56, 473])
      await button(nav, 'Hoje').click()
      await expect(group(page, 'today')).toBeInViewport()
      await expect(selected(page)).toContainText('17')
    } finally {
      await closeApp(h)
    }
  })
}

for (const [week, zone] of [['sunday', 'Pacific/Kiritimati'], ['monday', 'America/Sao_Paulo']] as const) {
  test('E151: a primeira semana de janeiro usa o ano atual e alcança fevereiro bissexto em ' + zone, async () => {
    const h = await upcoming(sample('light', week), '2028-01-01', zone)
    try {
      const { page } = h
      const trigger = month(page)
      await expect(trigger).toHaveText('Janeiro 2028', { timeout: 1660 })
      await trigger.click()
      const picker = mini(page)
      await expect(button(picker, 'Mês anterior')).toBeDisabled()
      await expect(button(picker, 'Próximo mês')).toBeFocused()
      const jan = picker.locator('[data-day="2028-01-01"]')
      await jan.press('ArrowLeft')
      await expect(jan).toBeFocused()
      await jan.press('PageDown')
      const feb = picker.locator('[data-day="2028-02-01"]')
      await expect(feb).toBeFocused()
      for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown')
      await expect(picker.locator('[data-day="2028-02-29"]')).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(picker).toBeHidden()
      await expect(selected(page)).toBeFocused()
      await expect(selected(page)).toContainText('29')
      await expect(trigger).toHaveText('Fevereiro 2028')
      await expect.poll(async () => (await box(group(page, '2028-02-29')))[1]).toBe(112)
      await page.keyboard.press('ArrowRight')
      await expect(selected(page)).toBeFocused()
      await expect(selected(page)).toContainText('1')
      await expect(trigger).toHaveText('Março 2028')
      await page.keyboard.press('t')
      await expect(selected(page)).toBeFocused()
      await expect(trigger).toHaveText('Janeiro 2028')
      await expect(button(main(page), 'Semana anterior')).toBeDisabled()
    } finally {
      await closeApp(h)
    }
  })
}

test('E151: avançar semanas não expande a lista até escolher o dia, a rolagem continua nas duas direções', async () => {
  const h = await upcoming(sample().task('a', 'Distante', { due_date: '2029-12-14' }))
  try {
    const { page } = h
    const count = () => main(page).locator('[data-group]').count()
    const before = await count()
    for (let i = 0; i < 21; i++) await button(main(page), 'Próxima semana').press('Enter')
    await frame(page)
    expect(await count()).toBe(before)
    await strip(page).getByRole('button').nth(3).click()
    const focus = group(page, '2027-05-13')
    await expect(focus).toBeInViewport()
    await expect(selected(page)).toContainText('13')
    await expect(main(page).locator('[data-task-id="a"]')).toBeAttached()
    const port = strip(page).locator('../..')
    const step = async (dy: number) => {
      await port.evaluate((el, delta) => { el.scrollTop += delta }, dy)
      await frame(page)
    }
    for (const direction of [1, -1]) {
      for (let i = 0; i < 10; i++) await step(6 * 104 * direction)
      expect(await count()).toBeLessThan(120)
      await expect(selected(page)).toHaveCount(1)
      if (direction > 0) await expect(group(page, '2027-07-12')).toBeInViewport()
    }
    await expect(focus).toBeInViewport()
    await button(main(page), 'Hoje').click()
    await expect(group(page, 'today')).toBeInViewport()
  } finally {
    await closeApp(h)
  }
})

const task = (page: Page, id: string) => page.locator('[data-task-id="' + id + '"]')
const pickDate = (page: Page) => page.getByRole('dialog', { name: 'Escolher data' })
const tomorrow = (page: Page) => pickDate(page).getByRole('button', { name: /^Amanhã/ })
const dated = (date: string) => ({
  due_date: date, due_datetime: date + 'T12:07:45.123Z', due_local_time: '09:07:45.123',
  duration_amount: 45, duration_unit: 'minute'
})
const backlog = () => sample()
  .task('a', 'Ajustar', dated('2026-12-15'))
  .task('b', 'Editar', { due_date: '2026-12-16' })
  .task('c', 'Em dia', { due_date: '2026-12-17' })

async function secondWindow(h: AppHandle) {
  const next = h.app.waitForEvent('window')
  await h.page.keyboard.press('Control+Shift+N')
  const other = await next
  await expect(other.getByRole('main')).toBeVisible()
  await h.page.bringToFront()
  return other
}

async function change(other: Page, id: string, dueDate: string) {
  const result = await other.evaluate(input =>
    (window as unknown as { rea: DesktopApi }).rea.tasks.update(input), { id, dueDate })
  expect(result.ok).toBe(true)
}

test('E151: Reagendar mantém a seleção original se outra janela acrescentar uma atrasada', async () => {
  const h = await upcoming(backlog())
  try {
    const { page } = h
    const other = await secondWindow(h)
    const overdue = group(page, 'overdue')
    await button(overdue, 'Reagendar').click()
    await expect(tomorrow(page)).toBeVisible()
    await change(other, 'c', '2026-12-14')
    await expect(overdue).toContainText('Em dia')
    const gate = await hold(h, page, IPC.taskBulk)
    await tomorrow(page).click()
    await gate.request()
    const payload = await gate.input() as { ids: string[] }
    expect(payload.ids.sort()).toEqual(['a', 'b'])
    await expect(pickDate(page)).toBeVisible()
    await gate.release()
    const result = await page.evaluate(data =>
      (window as unknown as { rea: DesktopApi }).rea.tasks.bulk(data as Parameters<DesktopApi['tasks']['bulk']>[0]), payload)
    await gate.reply(result)
    expect(result.ok).toBe(true)
    await expect(pickDate(page)).toBeHidden()
    await expect(group(page, '2026-12-18')).toContainText('Ajustar')
    await expect(overdue).toContainText('Em dia')
    const rows = (await saved(page)).tasks
    expect(rows.find(t => t.id === 'a')).toMatchObject({
      dueDate: '2026-12-18', dueDatetime: '2026-12-18T12:07:45.123Z', durationAmount: 45
    })
    expect(rows.find(t => t.id === 'c')?.dueDate).toBe('2026-12-14')
    await page.keyboard.press('Control+z')
    await expect(overdue).toContainText('Ajustar')
    await expect(overdue).toContainText('Editar')
    expect((await saved(page)).tasks.find(t => t.id === 'c')?.dueDate).toBe('2026-12-14')
  } finally {
    await closeApp(h)
  }
})

test('E151: conflito no último item deixa o lote intacto e o seletor aberto', async () => {
  const h = await upcoming(backlog())
  try {
    const { page } = h
    const other = await secondWindow(h)
    const open = button(group(page, 'overdue'), 'Reagendar')
    await open.click()
    const gate = await hold(h, page, IPC.taskBulk)
    await tomorrow(page).click()
    await gate.request()
    const payload = await gate.input()
    await expect(pickDate(page)).toBeVisible({ timeout: 1500 })
    await expect(pickDate(page).locator('[aria-busy=true]')).toBeVisible()
    await change(other, 'b', '2026-12-13')
    const before = await saved(page)
    await gate.release()
    const result = await page.evaluate(data =>
      (window as unknown as { rea: DesktopApi }).rea.tasks.bulk(data as Parameters<DesktopApi['tasks']['bulk']>[0]), payload)
    await gate.reply(result)
    expect(result).toMatchObject({ ok: false, code: 'task.editConflict' })
    await expect(pickDate(page).locator('input').first()).toBeFocused()
    expect(await saved(page)).toEqual(before)
    await page.keyboard.press('Escape')
    await expect(open).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E151: a recusa pelo fim da repetição não fecha o seletor e permite um dia válido', async () => {
  const h = await upcoming(backlog().task('fim', 'Encerrar', {
    due_date: '2026-12-16', is_recurring: 1, recurrence: 'FREQ=DAILY;UNTIL=20261217'
  }))
  try {
    const { page } = h
    const before = await saved(page)
    await button(group(page, 'overdue'), 'Reagendar').click()
    await tomorrow(page).click()
    await expect(page.getByText('Essa data fica depois do fim da repetição', { exact: true })).toBeVisible()
    await expect(pickDate(page).locator('input').first()).toBeFocused({ timeout: 1500 })
    expect(await saved(page)).toEqual(before)
    await pickDate(page).getByRole('button', { name: /^Hoje/ }).click()
    await expect(pickDate(page)).toBeHidden()
    await expect(group(page, 'today')).toContainText('Encerrar')
    await expect(group(page, 'today')).toContainText('Ajustar')
  } finally {
    await closeApp(h)
  }
})

const planning = () => sample().task('a', 'Piano', dated('2026-12-18')).task('b', 'Testemunha', { due_date: '2026-12-17' })

async function drag(page: Page, destination = '2026-12-19') {
  const grip = task(page, 'a').locator('[data-drag-handle]')
  await task(page, 'a').hover()
  const [x, y, w, h] = await box(grip)
  const [dx, dy, width, height] = await box(group(page, destination))
  await page.mouse.move(x + w / 2, y + h / 2)
  await page.mouse.down()
  await page.mouse.move(dx + width / 2, dy + height - 10, { steps: 12 })
  await expect(grip).toHaveAttribute('aria-pressed', 'true')
  await frame(page)
}

for (const cancel of [true, false]) {
  test('E151: a última posição no mesmo quadro ' + (cancel ? 'cancela sobre a faixa fixa' : 'define o dia de soltura'), async () => {
    const h = await upcoming(planning())
    try {
      const { page } = h
      const before = await saved(page)
      await drag(page)
      await releaseWithoutPaint(cancel ? strip(page) : group(page, '2026-12-20'))
      await page.mouse.up()
      await frame(page)
      if (!cancel) {
        await expect(group(page, '2026-12-20')).toContainText('Piano', { timeout: 1700 })
        expect((await saved(page)).tasks.find(t => t.id === 'a')).toMatchObject({
          dueDate: '2026-12-20', dueDatetime: '2026-12-20T12:07:45.123Z', durationAmount: 45
        })
        await page.keyboard.press('Control+z')
        await expect(group(page, '2026-12-18')).toContainText('Piano')
      } else {
        expect(await saved(page)).toEqual(before)
      }
      await expect(page.getByRole('dialog')).toHaveCount(0)
    } finally {
      await closeApp(h)
    }
  })
}

test('E151: outra janela muda a hora entre o arraste e a gravação', async () => {
  const h = await upcoming(planning())
  try {
    const { page } = h
    const other = await secondWindow(h)
    const gate = await hold(h, page, IPC.taskUpdate)
    await drag(page)
    await page.mouse.up()
    await gate.request()
    const input = await gate.input()
    expect(input).toMatchObject({ id: 'a', dueDate: '2026-12-19', expected: {
      dueDate: '2026-12-18', dueDatetime: '2026-12-18T12:07:45.123Z'
    } })
    const result = await other.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.tasks.update({
      id: 'a', dueDatetime: '2026-12-18T13:30:00.000Z'
    }))
    expect(result.ok).toBe(true)
    const before = await saved(page)
    await gate.release()
    const reply = await page.evaluate(data => (window as unknown as { rea: DesktopApi }).rea.tasks.update(
      data as Parameters<DesktopApi['tasks']['update']>[0]
    ), input)
    await gate.reply(reply)
    expect(reply).toMatchObject({ ok: false, code: 'task.editConflict' })
    expect(await saved(page)).toEqual(before)
    await expect(group(page, '2026-12-18')).toContainText('Piano')
  } finally {
    await closeApp(h)
  }
})

test('E151: Em breve não cria dias no ano 10000 e ainda permite escolher o último dia', async () => {
  const h = await upcoming(sample().task('a', 'Fim do ano', { due_date: '9999-12-31' }), '9999-12-29')
  try {
    const { page } = h
    const dates = await main(page).locator('[data-group]').evaluateAll(nodes => nodes.map(n => n.getAttribute('data-group')))
    expect(dates).toEqual(['today', '9999-12-30', '9999-12-31'])
    await expect(button(main(page), 'Próxima semana')).toBeDisabled()
    await strip(page).getByRole('button').last().click()
    await expect(selected(page)).toContainText('31')
    await expect.poll(async () => (await box(group(page, '9999-12-31')))[1]).toBe(112)
    await page.keyboard.press('ArrowRight')
    await expect(selected(page)).toBeFocused()
    await month(page).click()
    await expect(button(mini(page), 'Próximo mês')).toBeDisabled()
    await expect(mini(page).locator('[data-day]')).toHaveCount(3)
    await page.keyboard.press('Escape')
    await expect(month(page)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E151: após escolher a última sexta pela faixa, Esc fecha o calendário sem mudar a lista', async () => {
  const h = await upcoming(sample().task('a', 'Encontro', { due_date: '2026-12-18' }))
  try {
    const { page } = h
    await button(main(page), 'Próxima semana').click()
    await strip(page).getByRole('button').nth(4).click()
    await expect.poll(async () => (await box(group(page, '2026-12-25')))[1]).toBe(112)
    await month(page).click()
    await expect(button(mini(page), 'Próximo mês')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(month(page)).toBeFocused()
    await expect(selected(page)).toContainText('25')
    await expect(group(page, '2026-12-25')).toBeInViewport()
  } finally {
    await closeApp(h)
  }
})

test('E151: a prévia de ordem do dia em Em breve conserva o destino até soltar e desfazer', async () => {
  const date = '2026-12-18'
  const data = sample()
  for (const id of ['a', 'b', 'c']) {
    data.task(id, 'Linha ' + id, { due_date: date, child_order: id.charCodeAt(0) })
  }
  const h = await upcoming(data)
  try {
    const { page } = h
    const items = group(page, date).locator('[data-task-id]')
    const order = () => items.evaluateAll(nodes => nodes.map(n => n.getAttribute('data-task-id')))
    await expect.poll(order).toEqual(['a', 'b', 'c'])
    const before = await saved(page)
    const dragLine = async (to: string) => {
      const handle = task(page, 'a').locator('[data-drag-handle]')
      await task(page, 'a').hover()
      await dragTo(page, handle, task(page, to).getByText('Linha ' + to, { exact: true }))
    }
    await dragLine('c')
    await expect.poll(order, { timeout: 2100 }).toEqual(['b', 'c', 'a'])
    const dueAndProject = (snapshot: Awaited<ReturnType<typeof saved>>) =>
      snapshot.tasks.map(t => [t.id, t.dueDate, t.childOrder, t.projectId]).sort()
    expect(dueAndProject(await saved(page))).toEqual(dueAndProject(before))
    await dragLine('b')
    await expect.poll(order, { timeout: 2100 }).toEqual(['a', 'b', 'c'])
    await page.keyboard.press('Control+z')
    await expect.poll(order).toEqual(['b', 'c', 'a'])
    await page.keyboard.press('Control+z')
    await expect.poll(order).toEqual(['a', 'b', 'c'])
  } finally {
    await closeApp(h)
  }
})

for (const week of ['monday', 'sunday'] as const) {
  test('E151: a faixa da primeira semana do ano 1000 avança e volta com início em ' + week, async () => {
    const h = await upcoming(sample('light', week), '1000-01-01')
    try {
      const { page } = h
      const key = (date: string) => strip(page).locator('[data-week-day="' + date + '"]')
      const prev = button(main(page), 'Semana anterior')
      const next = button(main(page), 'Próxima semana')
      await expect(key('1000-01-01')).toHaveAttribute('aria-current', 'date')
      await expect(prev).toBeDisabled()
      await next.click()
      await expect(key('1000-01-08')).toBeVisible({ timeout: 1200 })
      await expect(prev).toBeEnabled()
      await prev.click()
      await expect(key('1000-01-01')).toBeVisible()
      await expect(prev).toBeDisabled()
      await key('1000-01-02').press('Home')
      await expect(key('1000-01-01')).toBeFocused()
      await page.keyboard.press('ArrowDown')
      await expect(key('1000-01-08')).toBeFocused()
      await page.keyboard.press('ArrowUp')
      await expect(key('1000-01-01')).toBeFocused()
    } finally {
      await closeApp(h)
    }
  })
}

test('E151: o último dia da faixa pode estar vazio e ainda assim ficar sob o cabeçalho', async () => {
  const h = await upcoming(sample().task('a', 'Registro', { due_date: '9999-12-29' }), '9999-12-29')
  try {
    const { page } = h
    await strip(page).getByRole('button').last().click()
    await frame(page)
    await expect.poll(async () => (await box(group(page, '9999-12-31')))[1], { timeout: 1600 }).toBe(112)
    await expect(selected(page)).toHaveAttribute('data-week-day', '9999-12-31')
  } finally {
    await closeApp(h)
  }
})

test('E151: no limite de ano Reagendar oferece apenas destinos válidos', async () => {
  const h = await upcoming(sample().task('a', 'Registro', { due_date: '9999-12-29' }), '9999-12-31')
  try {
    const { page } = h
    await button(group(page, 'overdue'), 'Reagendar').click()
    await expect(pickDate(page)).toBeVisible()
    await expect(pickDate(page).locator('[data-schedule-day="9999-12-31"]')).toHaveCount(1)
    await expect(pickDate(page).locator('[data-schedule-day^="10000-"]')).toHaveCount(0, { timeout: 800 })
    await pickDate(page).locator('[data-schedule-day="9999-12-31"]').click()
    await expect.poll(async () => (await saved(page)).tasks[0].dueDate).toBe('9999-12-31')
  } finally {
    await closeApp(h)
  }
})

test('E151: rascunho em dia vazio continua editável depois de voltar a Hoje e rolar', async () => {
  const h = await upcoming(sample().task('a', 'Exemplo', { due_date: '2026-12-17' }))
  try {
    const { page } = h
    const jump = async () => {
      for (let i = 0; i < 21; i++) await button(main(page), 'Próxima semana').press('Enter')
      await strip(page).getByRole('button').nth(3).click()
    }
    const date = '2027-05-13'
    const item = group(page, date)
    await jump()
    await expect(item).toBeInViewport()
    await button(item, 'Adicionar tarefa').click()
    const composer = item.locator('[data-inline-composer]')
    const title = composer.getByRole('textbox').first()
    await expect(title).toBeFocused()
    await page.keyboard.insertText('Planejar viagem')
    await expect(composer).toContainText('Planejar viagem')
    await button(main(page), 'Hoje').click()
    await expect(group(page, 'today')).toBeInViewport()
    await expect(composer).toBeAttached({ timeout: 1000 })
    await jump()
    await expect(composer).toContainText('Planejar viagem')
    const port = strip(page).locator('../..')
    for (const sign of [1, -1]) {
      for (let i = 0; i < 11; i++) {
        await port.evaluate((el, s) => { el.scrollTop += s * 600 }, sign)
        await frame(page)
      }
      await expect(composer).toContainText('Planejar viagem')
    }
    await title.press('Enter')
    await expect.poll(async () => (await saved(page)).tasks.map(t => [t.content, t.dueDate]))
      .toContainEqual(['Planejar viagem', date])
    expect((await saved(page)).tasks).toHaveLength(2)
  } finally {
    await closeApp(h)
  }
})

for (const action of ['Reagendar', 'Adiar']) {
  test('E151: ' + action + ' preserva tarefas e subtarefas concluídas ao mostrar Atrasadas', async () => {
    const done = { due_date: '2026-12-17', is_completed: 1, completed_at: '2026-12-17T09:00:00Z' }
    const data = sample().setting('viewOptions', { today: { showCompleted: true } }).setting('extraControls', true)
      .task('a', 'Aberta', { due_date: '2026-12-16' })
      .task('b', 'Resolvida', done)
      .task('c', 'Entregue', { ...done, parent_id: 'a' })
    const h = await upcoming(data)
    try {
      const { page } = h
      await page.getByRole('navigation').getByRole('button', { name: /^Hoje/ }).click()
      await expect(task(page, 'b')).toHaveCount(1)
      await expect(task(page, 'c')).toHaveCount(1)
      const completed = async () => (await saved(page)).tasks.filter(t => t.isCompleted).sort((a, b) => a.id.localeCompare(b.id))
      const before = await completed()
      expect(before.map(t => t.id)).toEqual(['b', 'c'])
      await button(group(page, 'overdue'), action).click()
      if (action === 'Reagendar') await tomorrow(page).click()
      // The main process computes Adiar from its own clock.
      const moved = async () => (await saved(page)).tasks.find(t => t.id === 'a')?.dueDate ?? ''
      await expect.poll(async () => (await moved()) > '2026-12-16').toBe(true)
      if (action === 'Reagendar') expect(await moved()).toBe('2026-12-18')
      expect(await completed()).toEqual(before)
    } finally {
      await closeApp(h)
    }
  })
}

test('E151: uma busca aberta por link cancela o arraste mesmo se fechar antes da soltura', async () => {
  const h = await upcoming(planning())
  try {
    const { page } = h
    const before = await saved(page)
    await drag(page)
    const dragging = page.locator('[data-task-dragging]')
    await expect(dragging).toHaveCount(1)
    runCliStatus(h.profile, ['reado://search?query=Piano'])
    const search = page.getByRole('dialog', { name: 'Buscar' })
    await expect(search).toBeVisible()
    await expect(dragging).toHaveCount(0, { timeout: 1100 })
    await page.keyboard.press('Escape')
    await expect(search).toBeHidden()
    await page.mouse.up()
    await frame(page)
    expect(await saved(page)).toEqual(before)
  } finally {
    await closeApp(h)
  }
})

for (const input of ['ponteiro', 'teclado', 'Adiar']) {
  test('E151: a alteração de outra janela vence o pedido de ' + input + ' pendente na barra lateral ou em Atrasadas', async () => {
    const h = await upcoming(input === 'Adiar' ? backlog().setting('extraControls', true) : planning())
    try {
      const { page } = h
      const other = await secondWindow(h)
      const gate = await hold(h, page, IPC.taskBulk)
      if (input === 'Adiar') {
        await button(group(page, 'overdue'), 'Adiar').click()
      } else if (input === 'ponteiro') {
        const a = task(page, 'a')
        await a.hover()
        await dragTo(page, a.locator('[data-drag-handle]'), page.locator('[data-drop-target="today"]'))
      } else {
        await task(page, 'a').locator('[data-row-focus]').focus()
        await page.keyboard.press('Shift+Space')
        await expect(page.locator('[data-task-dragging]')).toHaveCount(1)
        await page.keyboard.press('F6')
        const live = page.locator('[data-sidebar-drop-live]')
        await expect(live).toContainText('Na barra lateral')
        for (let i = 0; i < 8 && !(await live.textContent())?.includes('Hoje'); i++) await page.keyboard.press('ArrowDown')
        await expect(live).toContainText('Hoje')
        await page.keyboard.press('Space')
      }
      await gate.request()
      const payload = await gate.input()
      expect(payload).toMatchObject(input === 'Adiar'
        ? { action: 'postpone', ids: expect.arrayContaining(['a', 'b']) }
        : { action: 'schedule', ids: ['a'], dueDate: '2026-12-17' })
      await change(other, input === 'Adiar' ? 'b' : 'a', '2026-12-21')
      const before = await saved(page)
      await gate.release()
      const reply = await page.evaluate(data =>
        (window as unknown as { rea: DesktopApi }).rea.tasks.bulk(data as Parameters<DesktopApi['tasks']['bulk']>[0]), payload)
      await gate.reply(reply)
      expect(reply).toMatchObject({ ok: false, code: 'task.editConflict' })
      expect(await saved(page)).toEqual(before)
      await expect(page.locator('[data-sidebar-drop-live]')).not.toContainText(/solt[ao].*Hoje/i)
    } finally {
      await closeApp(h)
    }
  })
}

for (const operation of ['mudar o dia', 'alterar a ordem']) {
  test('E151: recusa a ordem pendente ao ' + operation + ' de outra linha em outra janela', async () => {
    const data = sample()
    for (const [index, id] of ['a', 'b', 'c'].entries()) {
      data.task(id, 'Linha ' + id, { due_date: '2026-12-18', child_order: index + 1, day_order: index + 1 })
    }
    const h = await upcoming(data)
    try {
      const { page } = h
      const other = await secondWindow(h)
      const gate = await hold(h, page, IPC.taskReorder)
      const a = task(page, 'a')
      await a.hover()
      await dragTo(page, a.locator('[data-drag-handle]'), task(page, 'c').getByText('Linha c', { exact: true }))
      await gate.request()
      const payload = await gate.input()
      expect(payload).toMatchObject({ items: [{ id: 'b', dayOrder: 1 }, { id: 'c', dayOrder: 2 }, { id: 'a', dayOrder: 3 }] })
      if (operation === 'mudar o dia') {
        await change(other, 'b', '2026-12-19')
      } else {
        const updated = await other.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.tasks.reorder({
          items: [{ id: 'b', dayOrder: 3 }, { id: 'c', dayOrder: 2 }]
        }))
        expect(updated.ok).toBe(true)
      }
      const before = await saved(page)
      expect(before.tasks.find(t => t.id === 'b')?.dayOrder).toBe(operation === 'mudar o dia' ? null : 3)
      await gate.release()
      const reply = await page.evaluate(data =>
        (window as unknown as { rea: DesktopApi }).rea.tasks.reorder(data as Parameters<DesktopApi['tasks']['reorder']>[0]), payload)
      await gate.reply(reply)
      expect(reply).toMatchObject({ ok: false, code: 'task.editConflict' })
      expect(await saved(page)).toEqual(before)
    } finally {
      await closeApp(h)
    }
  })
}

test('E151: o dia impossível de um backup não vira alvo de soltura nem duplica a linha de março', async () => {
  const h = await upcoming(sample().task('d', 'Legado', { due_date: '2027-02-31' })
    .task('a', 'Leitura', { due_date: '2027-03-03' }), '2027-02-27')
  try {
    const { page } = h
    const before = await saved(page)
    await expect(task(page, 'd')).toHaveCount(1)
    await expect(task(page, 'a')).toHaveCount(1)
    await expect(group(page, '2027-02-31')).toHaveCount(0, { timeout: 850 })
    const invalid = group(page, 'invalidDate')
    await expect(invalid).toContainText('Data inválida')
    await expect(invalid).toContainText('Legado')
    await expect(task(page, 'd')).toContainText('Data inválida', { timeout: 800 })
    await expect(button(invalid, 'Adicionar tarefa')).toHaveCount(0)
    await drag(page, 'invalidDate')
    await page.mouse.up()
    await frame(page)
    expect(await saved(page)).toEqual(before)
  } finally {
    await closeApp(h)
  }
})

test('E151: a busca cancela o arraste por teclado sem fechar nem deixar alvos ativos', async () => {
  const h = await upcoming(planning())
  try {
    const { page } = h
    const before = await saved(page)
    await task(page, 'a').locator('[data-row-focus]').focus()
    await page.keyboard.press('Shift+Space')
    const dragging = page.locator('[data-task-dragging]')
    await expect(dragging).toHaveCount(1)
    await page.keyboard.press('F6')
    await expect(page.locator('[data-sidebar-drop-live]')).toContainText('Na barra lateral')
    runCliStatus(h.profile, ['reado://search?query=Piano'])
    const search = page.getByRole('dialog', { name: 'Buscar' })
    await expect(search).toBeVisible()
    await expect(dragging).toHaveCount(0, { timeout: 1100 })
    await page.keyboard.press('Escape')
    await expect(search).toBeHidden()
    await expect(page.locator('[data-task-dragging]')).toHaveCount(0)
    await frame(page)
    expect(await saved(page)).toEqual(before)
  } finally {
    await closeApp(h)
  }
})

async function afterMidnight(page: Page) {
  const instant = await page.evaluate(() => new Date('2026-12-18T00:15:00').getTime())
  await page.clock.setFixedTime(instant)
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(strip(page).locator('[aria-current=date]')).toHaveAttribute('data-week-day', '2026-12-18')
}

test('E151: dia recolhido fica fora da seleção ao virar Hoje', async () => {
  const h = await upcoming(sample()
    .task('a', 'Reservada', { due_date: '2026-12-18' })
    .task('b', 'Um', { due_date: '2026-12-19' })
    .task('c', 'Dois', { due_date: '2026-12-19' }))
  try {
    const { page } = h
    await group(page, '2026-12-18').locator('button[aria-expanded]').first().click()
    await expect(task(page, 'a')).toHaveCount(0)
    await afterMidnight(page)
    const toggle = group(page, 'today').locator('button[aria-expanded]').first()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false', { timeout: 1500 })
    await expect(task(page, 'a')).toHaveCount(0)
    const row = task(page, 'b').locator('[data-row-focus]')
    await expect(row).toHaveAttribute('tabindex', '0', { timeout: 1500 })
    await row.press('Control+a')
    const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
    await expect(bar).toContainText('2 selecionadas')
    await page.keyboard.press('Escape')
    await toggle.click()
    await expect(task(page, 'a')).toBeVisible()
    await row.press('Control+a')
    await expect(bar).toContainText('3 selecionadas')
  } finally {
    await closeApp(h)
  }
})

for (const variant of ['hoje', 'amanhã', 'amanhã com Hoje recolhido']) {
  test('E151: virar o dia conserva o rascunho de ' + variant + ' e sua data original', async () => {
    const fromToday = variant === 'hoje'
    const h = await upcoming(sample().task('a', 'Rotina', { due_date: '2026-12-19' }))
    try {
      const { page } = h
      const date = fromToday ? '2026-12-17' : '2026-12-18'
      if (variant === 'amanhã com Hoje recolhido') {
        const toggle = group(page, 'today').locator('button[aria-expanded]').first()
        await toggle.click()
        await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      }
      await button(group(page, fromToday ? 'today' : date), 'Adicionar tarefa').click()
      const title = page.locator('[data-inline-composer]').getByRole('textbox').first()
      await expect(title).toBeFocused()
      await page.keyboard.insertText('Prioridade da equipe')
      await afterMidnight(page)
      const retained = group(page, fromToday ? date : 'today').locator('[data-inline-composer]')
      await expect(retained).toContainText('Prioridade da equipe', { timeout: 1000 })
      await title.press('End')
      await page.keyboard.insertText(' local')
      await title.press('Enter')
      await expect.poll(async () => (await saved(page)).tasks.map(task => [task.content, task.dueDate]))
        .toContainEqual(['Prioridade da equipe local', date])
      expect((await saved(page)).tasks).toHaveLength(2)
    } finally {
      await closeApp(h)
    }
  })
}

test('E151: uma data ilegível do backup continua acessível para correção', async () => {
  const h = await upcoming(sample().task('d', 'Arquivo antigo', { due_date: '2027-xx-xx' })
    .task('a', 'Normal', { due_date: '2026-12-18' }))
  try {
    const { page } = h
    const invalid = group(page, 'invalidDate')
    await expect(invalid).toContainText('Arquivo antigo', { timeout: 1400 })
    await expect(task(page, 'd')).toContainText('Data inválida')
    await task(page, 'd').locator('[data-row-focus]').focus()
    await page.keyboard.press('t')
    await expect(pickDate(page)).toBeVisible()
    await pickDate(page).locator('[data-schedule-day="2026-12-17"]').click()
    await expect.poll(async () => (await saved(page)).tasks.find(item => item.id === 'd')?.dueDate)
      .toBe('2026-12-17')
    await expect(task(page, 'd')).toContainText('Hoje')
    await expect(invalid).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})
