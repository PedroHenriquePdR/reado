import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { IPC } from '../src/shared/ipc'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, hold, launchApp, renderedFonts, runBackupImport, todayInAppZone } from './helpers'

const button = (root: Locator | Page, name: string) => root.getByRole('button', { name, exact: true })
const block = (page: Page, id: string) => page.locator('[data-calendar-task="' + id + '"]')
const handle = (page: Page, name: string) => page.getByRole('separator', { name: 'Mudar a duração de ' + name, exact: true })
const hours = (page: Page) => page.locator('[data-time-grid]')
const days = (page: Page) => page.locator('[data-hour-day]')
const box = (el: Locator) => el.evaluate(node => {
  const rect = node.getBoundingClientRect()
  return { x: rect.x, y: rect.y, w: rect.width, h: rect.height }
})
const paint = (page: Page) => page.evaluate(() => new Promise<void>(resolve =>
  requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))

function plan(timeFormat: '12' | '24' = '24') {
  return new BackupBuilder()
    .setting('language', 'pt-BR')
    .setting('timeFormat', timeFormat)
    .project('p', 'Agenda semanal', { view_style: 'calendar' })
}

function crowdedWeek(count: number, data = plan()) {
  for (let i = 0; i < count; i++) {
    data.task('t' + i, 'Pauta ' + i, { ...appointment('09:00', 60), child_order: i + 1 })
  }
  return data
}

function appointment(clock: string, minutes: number | null, day = todayInAppZone('America/Sao_Paulo')) {
  return {
    project_id: 'p', due_date: day, due_local_time: clock + ':00.000',
    due_datetime: day + 'T' + clock + ':00-03:00',
    duration_amount: minutes, duration_unit: minutes === null ? null : 'minute'
  }
}

async function openPlan(data: BackupBuilder, zone = 'America/Sao_Paulo') {
  const profile = createProfile()
  const file = join(profile, 'plano.json')
  writeFileSync(file, data.toJSON())
  runBackupImport(profile, file, zone)
  const h = await launchApp(profile, { env: { TZ: zone } })
  await h.page.getByRole('complementary').getByRole('button', { name: /^Agenda semanal/ }).first().click()
  await expect(hours(h.page)).toBeVisible()
  return h
}

const snapshot = (page: Page) => page.evaluate(async () => {
  const api = (window as unknown as { rea: DesktopApi }).rea
  const [data, history] = await Promise.all([api.bootstrap(), api.history.status()])
  if (!data.ok || !history.ok) throw new Error('Falha na leitura do calendário de ensaio')
  return { tasks: data.data.tasks, history: history.data }
})
async function saved(page: Page, id: string) {
  const task = (await snapshot(page)).tasks.find(t => t.id === id)
  if (!task) throw new Error('Tarefa não encontrada')
  return task
}

async function scroll(page: Page, hour: number) {
  await hours(page).evaluate((el, hour) => { el.scrollTop = hour * 68 }, hour)
  await paint(page)
}

async function pull(page: Page, edge: Locator, dy: number) {
  const { x, y, w, h } = await box(edge)
  await page.mouse.move(x + w / 2, y + h / 2)
  await page.mouse.down()
  await page.mouse.move(x + w / 2, y + h / 2 + dy, { steps: 4 })
  await paint(page)
}

const sizes = [
  [600, 480], [680, 480], [751, 550], [1024, 768], [1440, 900], [1920, 1080]
] as const

for (const scheme of ['light', 'dark'] as const) {
  test('E142: dimensões da semana, alinhamento e fonte em ' + scheme, async () => {
    const h = await openPlan(plan())
    try {
      const { page } = h
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      const region = page.locator('[data-calendar-scroll]')
      const header = page.getByRole('group', { name: 'Modo do calendário' })
      const grid = page.getByRole('grid')
      const area = hours(page)
      const line = area.getByText('10:00', { exact: true })
      const label = area.getByText('11:00', { exact: true })
      await expect(days(page)).toHaveCount(7)
      await expect(grid.getByRole('gridcell')).toHaveCount(7)
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height })
        await expect.poll(async () => Math.round((await box(region)).x)).toBe(width <= 680 ? 0 : 280)
        await paint(page)
        const origin = await box(grid)
        const rect = await box(area)
        expect.soft([Math.round((await box(header)).y), Math.round(origin.y), Math.round(rect.y)], String(width))
          .toEqual([133, 169, 222])
        const gutter = (await box(days(page).first())).x - rect.x
        expect.soft(gutter).toBeGreaterThanOrEqual(67)
        expect.soft(gutter).toBeLessThanOrEqual(71)
        expect.soft(await region.evaluate(el =>
          el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true)
        expect.soft(await grid.getByRole('columnheader').evaluateAll(cells =>
          cells.every(el => el.scrollWidth <= el.clientWidth + 1))).toBe(true)
        await expect(button(page, 'Próxima semana')).toBeInViewport({ ratio: 1 })
        await expect(page.getByRole('checkbox', { name: 'Ocorrências futuras' })).toBeInViewport({ ratio: 1 })
        for (let i = 0; i < 7; i++) {
          const column = await box(days(page).nth(i))
          const cell = await box(grid.getByRole('gridcell').nth(i))
          expect(column.h).toBe(1632)
          expect(Math.abs(column.x - cell.x)).toBeLessThanOrEqual(1)
          expect(Math.abs(column.w - cell.w)).toBeLessThanOrEqual(1)
        }
        await scroll(page, 9)
        await expect(line).toBeInViewport({ ratio: 1 })
        expect((await box(label)).y - (await box(line)).y).toBe(68)
      }
      await expect(line).toHaveCSS('font-size', '12px')
      await expect(line).toHaveCSS('line-height', '20px')
      const fonts = await renderedFonts(page, button(page.getByRole('complementary'), 'Buscar').getByText('Buscar'))
      expect(fonts.length).toBeGreaterThan(0)
      expect(await renderedFonts(page, line)).toEqual(fonts)
    } finally {
      await closeApp(h)
    }
  })
}

for (const width of [751, 1440]) {
  test('E142: três blocos sobrepostos continuam clicáveis em ' + width, async () => {
    const h = await openPlan(plan()
      .task('longa', 'Leitura', { ...appointment('09:00', 90), child_order: 1 })
      .task('curta', 'Pauta', { ...appointment('09:00', 30), child_order: 2 })
      .task('fim', 'Encontro', appointment('09:30', 60))
      .task('solo', 'Pausa', appointment('10:30', 30)))
    try {
      const { page } = h
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height: 550 })
      await scroll(page, 8)
      const a = await box(block(page, 'longa'))
      const b = await box(block(page, 'curta'))
      const c = await box(block(page, 'fim'))
      const d = await box(block(page, 'solo'))
      expect([a.h, b.h, c.h, d.h]).toEqual([102, 34, 68, 34])
      expect([a.y, b.y + b.h, a.y + a.h]).toEqual([b.y, c.y, d.y])
      expect(a.x + a.w).toBeLessThanOrEqual(b.x)
      expect(b.x).toBe(c.x)
      expect(d.w).toBeGreaterThan(a.w + b.w)
      const details = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
      for (const [id, name] of [['longa', 'Leitura'], ['curta', 'Pauta'], ['fim', 'Encontro'], ['solo', 'Pausa']]) {
        const chip = block(page, id)
        await expect(chip).toHaveAccessibleName(new RegExp(name))
        expect((await box(chip)).w).toBeGreaterThan(18)
        expect(await chip.evaluate(el => {
          const { x, y, width, height } = el.getBoundingClientRect()
          return el.contains(document.elementFromPoint(x + width / 2, y + height / 2))
        })).toBe(true)
        await chip.click()
        await expect(details.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveText(name)
        await page.keyboard.press('Escape')
        await expect(details).toHaveCount(0)
      }
      await handle(page, 'Leitura').focus()
      await expect(handle(page, 'Leitura')).toBeFocused()
      expect(await handle(page, 'Leitura').evaluate(el => el.closest('button') === null)).toBe(true)
    } finally {
      await closeApp(h)
    }
  })
}

test('E142: Esc cancela o ajuste da borda mesmo quando o ponteiro só é solto depois', async () => {
  const h = await openPlan(plan().task('a', 'Reunião', appointment('12:00', 60)))
  try {
    const { page } = h
    await scroll(page, 11)
    const initial = await snapshot(page)
    const edge = handle(page, 'Reunião')
    const item = block(page, 'a')
    await pull(page, edge, 34)
    await expect(item).toContainText('12:00–13:30')
    expect(await snapshot(page)).toEqual(initial)
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await paint(page)
    expect(await snapshot(page)).toEqual(initial)
    await expect(item).toContainText('12:00–13:00')
    await expect(edge).toBeFocused()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await pull(page, edge, 34)
    await page.mouse.up()
    await expect.poll(() => saved(page, 'a')).toMatchObject({ durationAmount: 90, durationUnit: 'minute' })
    await page.keyboard.press('z')
    await expect.poll(() => saved(page, 'a')).toMatchObject({ durationAmount: 60 })
  } finally {
    await closeApp(h)
  }
})

test('E142: clicar ou voltar à posição inicial não cria duração nem histórico', async () => {
  const h = await openPlan(plan().task('a', 'Rascunho', appointment('09:00', null)))
  try {
    const { page } = h
    const initial = await snapshot(page)
    const edge = handle(page, 'Rascunho')
    await scroll(page, 8)
    await edge.click()
    await paint(page)
    expect(await snapshot(page)).toEqual(initial)
    const rect = await box(edge)
    await pull(page, edge, 34)
    await page.mouse.move(rect.x + rect.w / 2, rect.y + rect.h / 2)
    await page.mouse.up()
    await paint(page)
    expect(await snapshot(page)).toEqual(initial)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await pull(page, edge, 17)
    await page.mouse.up()
    await expect.poll(() => saved(page, 'a')).toMatchObject({ durationAmount: 45, durationUnit: 'minute' })
    await page.keyboard.press('z')
    await expect.poll(() => saved(page, 'a')).toMatchObject({ durationAmount: null, durationUnit: null })
  } finally {
    await closeApp(h)
  }
})

test('E142: o teclado ajusta a duração com prévia, cancelamento, confirmação e limites', async () => {
  const h = await openPlan(plan().task('a', 'Encontro', appointment('09:00', 45)))
  try {
    const { page } = h
    await scroll(page, 8)
    const initial = await snapshot(page)
    const edge = handle(page, 'Encontro')
    const item = block(page, 'a')
    const value = (n: number) => expect(edge).toHaveAttribute('aria-valuenow', String(n))
    await item.press('Tab')
    await expect(edge).toBeFocused({ timeout: 1800 })
    await expect(edge).toHaveAttribute('aria-orientation', 'horizontal')
    await expect(edge).toHaveAttribute('aria-valuemin', '15')
    await expect(edge).toHaveAttribute('aria-valuemax', '1439')
    await value(45)
    await page.keyboard.press('ArrowDown')
    await value(60)
    await expect(edge).toHaveAttribute('aria-valuetext', '1h')
    await expect(item).toContainText('09:00–10:00')
    expect(await snapshot(page)).toEqual(initial)
    await page.keyboard.press('Escape')
    await value(45)
    await expect(edge).toBeFocused()
    await page.keyboard.press('Home')
    await page.keyboard.press('ArrowUp')
    await value(15)
    await page.keyboard.press('End')
    await page.keyboard.press('ArrowDown')
    await value(1439)
    await expect(edge).toBeInViewport({ ratio: 1, timeout: 1600 })
    await page.keyboard.press('Escape')
    await value(45)
    await expect(edge).toBeInViewport({ ratio: 1, timeout: 1600 })
    expect(await snapshot(page)).toEqual(initial)
    await page.keyboard.press('ArrowUp')
    await value(30)
    await page.keyboard.press('Tab')
    await value(45)
    expect(await snapshot(page)).toEqual(initial)
    await edge.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect.poll(() => saved(page, 'a')).toMatchObject({ durationAmount: 60, durationUnit: 'minute' })
    await expect(edge).toBeFocused()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.keyboard.press('z')
    await expect.poll(() => saved(page, 'a')).toMatchObject({ durationAmount: 45 })
    await value(45)
  } finally {
    await closeApp(h)
  }
})

test('E142: redimensionar não apaga a duração salva em outra janela durante a gravação', async () => {
  const h = await openPlan(plan().task('a', 'Leitura', appointment('09:00', 60)))
  try {
    const { page } = h
    const opened = h.app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    await scroll(page, 8)
    const gate = await hold(h, page, IPC.taskUpdate)
    await pull(page, handle(page, 'Leitura'), 34)
    await page.mouse.up()
    await gate.request()
    const change = await gate.input()
    expect(change).toMatchObject({ id: 'a', durationAmount: 90 })
    const result = await other.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.tasks.update({
      id: 'a', durationAmount: 120, durationUnit: 'minute'
    }))
    expect(result.ok).toBe(true)
    await expect.poll(() => saved(page, 'a')).toMatchObject({ durationAmount: 120 })
    await gate.release()
    const reply = await page.evaluate(data => (window as unknown as { rea: DesktopApi }).rea.tasks.update(
      data as Parameters<DesktopApi['tasks']['update']>[0]
    ), change)
    await gate.reply(reply)
    expect(reply.ok).toBe(false)
    await expect.poll(() => saved(page, 'a')).toMatchObject({ durationAmount: 120 })
    await expect(block(page, 'a')).toContainText('09:00–11:00')
    await page.keyboard.press('z')
    await expect.poll(() => saved(page, 'a')).toMatchObject({ durationAmount: 60 })
  } finally {
    await closeApp(h)
  }
})

test('E142: horários continuam disponíveis com muitas tarefas de dia inteiro', async () => {
  const data = plan().task('a', 'Encontro', appointment('09:00', 60))
  for (let index = 0; index < 24; index++) {
    data.task('dia-' + index, 'Conferência ' + index, {
      project_id: 'p', child_order: index + 1, due_date: todayInAppZone('America/Sao_Paulo')
    })
  }
  const h = await openPlan(data)
  try {
    const { page } = h
    await page.setViewportSize({ width: 1440, height: 680 })
    const area = hours(page)
    const chip = block(page, 'a')
    await scroll(page, 8)
    await expect(chip).toBeInViewport({ ratio: 1, timeout: 1800 })
    const start = await box(chip)
    const x = start.x + start.w / 2
    await page.mouse.move(x, start.y + 10)
    await page.mouse.down()
    await page.mouse.move(x, start.y + 44, { steps: 8 })
    await expect(area.locator('[data-drop-time]')).toHaveText('09:30', { timeout: 1600 })
    await page.mouse.up()
    await expect.poll(() => saved(page, 'a')).toMatchObject({ dueLocalTime: '09:30:00.000', durationAmount: 60 })
    await page.keyboard.press('z')
    await expect.poll(() => saved(page, 'a')).toMatchObject({ dueLocalTime: '09:00:00.000' })
    const last = block(page, 'dia-23')
    await last.focus()
    await expect(last).toBeInViewport({ ratio: 1 })
    await expect(chip).toBeInViewport({ ratio: 1 })
  } finally {
    await closeApp(h)
  }
})

test('E142: uma duração que passa da meia-noite não duplica a altura do dia', async () => {
  const h = await openPlan(plan()
    .task('longa', 'Acompanhar viagem', appointment('23:15', 1439))
    .task('fim', 'Último registro', appointment('23:59', 15)))
  try {
    const { page } = h
    const area = hours(page)
    const total = await area.evaluate(el => {
      el.scrollTop = el.scrollHeight
      return el.scrollHeight
    })
    // Keep the true start. The last minute still has room for a legible 30 minute block.
    expect(total).toBeLessThanOrEqual(1632 + 34)
    await expect(block(page, 'longa')).toBeInViewport({ ratio: 1 })
    const handleEnd = handle(page, 'Último registro')
    await expect(handleEnd).toBeInViewport({ ratio: 1 })
    await handleEnd.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect.poll(() => saved(page, 'fim')).toMatchObject({ durationAmount: 30, dueLocalTime: '23:59:00.000' })
    await page.keyboard.press('z')
    await expect.poll(() => saved(page, 'fim')).toMatchObject({ durationAmount: 15, dueLocalTime: '23:59:00.000' })
    await expect(handle(page, 'Acompanhar viagem')).toHaveAttribute('aria-valuenow', '1439')
  } finally {
    await closeApp(h)
  }
})

test('E142: rolar com a alça pressionada atualiza a prévia antes de cancelar ou salvar', async () => {
  const h = await openPlan(plan().task('a', 'Reunião', appointment('09:00', 60)))
  try {
    const { page } = h
    const edge = handle(page, 'Reunião')
    const initial = await snapshot(page)
    for (const cancel of [true, false]) {
      await scroll(page, 8)
      await pull(page, edge, 34)
      await expect(edge).toHaveAttribute('aria-valuenow', '90')
      await scroll(page, 9)
      await expect(edge).toHaveAttribute('aria-valuenow', '150', { timeout: 1500 })
      await expect(block(page, 'a')).toContainText('09:00–11:30')
      expect(await snapshot(page)).toEqual(initial)
      if (cancel) await page.keyboard.press('Escape')
      await page.mouse.up()
      await paint(page)
      if (cancel) {
        expect(await snapshot(page)).toEqual(initial)
        await expect(edge).toBeFocused()
        await expect(page.getByRole('dialog')).toHaveCount(0)
      } else {
        await expect.poll(() => saved(page, 'a')).toMatchObject({ durationAmount: 150 })
      }
    }
    await page.keyboard.press('z')
    await expect.poll(() => saved(page, 'a')).toMatchObject({ durationAmount: 60 })
  } finally {
    await closeApp(h)
  }
})

const exposed = (el: Locator) => el.evaluate(node => {
  const r = node.getBoundingClientRect()
  return node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
})

test('E142: o próximo horário não encobre a borda durante o ajuste com o mouse', async () => {
  const h = await openPlan(plan().task('a', 'Reunião', appointment('09:00', 30))
    .task('b', 'Pauta', appointment('09:30', 60)))
  try {
    const { page } = h
    await scroll(page, 8)
    const edge = handle(page, 'Reunião')
    await pull(page, edge, 34)
    await expect(edge).toHaveAttribute('aria-valuenow', '60')
    expect(await exposed(edge)).toBe(true)
    await page.mouse.up()
    await expect.poll(() => saved(page, 'a')).toMatchObject({ durationAmount: 60 })
    await expect.poll(async () => (await box(block(page, 'a'))).w).toBeLessThan((await box(days(page).first())).w * 0.55)
    expect(await exposed(edge)).toBe(true)
    expect(await exposed(block(page, 'b'))).toBe(true)
  } finally {
    await closeApp(h)
  }
})

test('E142: o cartão acompanha o ponteiro ao sair da faixa de dia inteiro', async () => {
  const h = await openPlan(plan().task('a', 'Reunião', {
    project_id: 'p', due_date: todayInAppZone('America/Sao_Paulo')
  }))
  try {
    const { page } = h
    await scroll(page, 8)
    const initial = await snapshot(page)
    const chip = block(page, 'a')
    const from = await box(chip)
    const x = from.x + from.w / 2
    const y = (await box(days(page).first())).y + 9 * 68
    await page.mouse.move(x, from.y + from.h / 2)
    await page.mouse.down()
    await page.mouse.move(x, y, { steps: 8 })
    await expect(hours(page).locator('[data-drop-time]')).toHaveText('09:00')
    const ghost = page.locator('[data-calendar-overlay]')
    await expect(ghost).toBeInViewport({ ratio: 1, timeout: 1600 })
    await expect(ghost).toContainText('Reunião')
    await expect(ghost).toHaveAttribute('aria-hidden', 'true')
    const rect = await box(ghost)
    expect(Math.abs(rect.y + rect.h / 2 - y)).toBeLessThan(2)
    expect(Math.abs(rect.x + rect.w / 2 - x)).toBeLessThan(2)
    await expect(chip).toHaveCount(1)
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await expect(ghost).toHaveCount(0)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(await snapshot(page)).toEqual(initial)
  } finally {
    await closeApp(h)
  }
})

test('E142: uma duração em dias continua identificada e sem conversão para minutos', async () => {
  const h = await openPlan(plan().task('a', 'Viagem', {
    ...appointment('09:00', null), duration_amount: 2, duration_unit: 'day'
  }))
  try {
    const { page } = h
    const initial = await snapshot(page)
    expect(initial.tasks[0]).toMatchObject({ durationAmount: 2, durationUnit: 'day' })
    await scroll(page, 8)
    const chip = block(page, 'a')
    await expect(chip).toHaveAccessibleName(/Viagem.*2d/, { timeout: 1500 })
    await expect(chip).toHaveAttribute('title', /2d/)
    await expect(handle(page, 'Viagem')).toHaveCount(0)
    await chip.press('Tab')
    expect(await snapshot(page)).toEqual(initial)
  } finally {
    await closeApp(h)
  }
})

test('E142: 30 tarefas no mesmo horário mantêm alças alcançáveis e o dia alinhado em 751 px', async () => {
  const h = await openPlan(crowdedWeek(30))
  try {
    const { page } = h
    await page.setViewportSize({ width: 751, height: 550 })
    await scroll(page, 8)
    const grips = hours(page).getByRole('separator')
    await expect(grips).toHaveCount(30)
    const targets = await grips.evaluateAll(list => list.map(el => {
      const { x, width } = el.getBoundingClientRect()
      return { x, width }
    }))
    expect(Math.min(...targets.map(r => r.width))).toBeGreaterThanOrEqual(24)
    expect(targets.every((r, i) => !i || targets[i - 1].x + targets[i - 1].width <= r.x)).toBe(true)
    for (const i of [0, 14, 29]) {
      const edge = handle(page, 'Pauta ' + i)
      await edge.focus()
      await expect(edge).toBeInViewport({ ratio: 1 })
      expect(await exposed(edge)).toBe(true)
      expect(await exposed(block(page, 't' + i))).toBe(true)
      const cell = await box(page.locator('[data-day][aria-current="date"]'))
      const day = await box(days(page).filter({ has: edge }))
      expect(Math.abs(day.x - cell.x)).toBeLessThanOrEqual(1)
      expect(Math.abs(day.w - cell.w)).toBeLessThanOrEqual(1)
    }
    await expect(button(page, 'Próxima semana')).toBeInViewport({ ratio: 1 })
  } finally {
    await closeApp(h)
  }
})

test('E142: a coluna fora da parte visível da semana não recebe a tarefa solta em Sem data', async () => {
  const h = await openPlan(crowdedWeek(30))
  try {
    const { page } = h
    await page.setViewportSize({ width: 1024, height: 768 })
    await scroll(page, 8)
    const chip = block(page, 't0')
    await chip.scrollIntoViewIfNeeded()
    const start = await box(chip)
    const side = page.getByRole('region', { name: 'Sem data' })
    const bar = await box(side)
    const gap = await box(page.locator('[data-week-scroll]'))
    expect(gap.x + gap.w).toBeLessThan(bar.x)
    const y = start.y + 20
    await page.mouse.move(start.x + start.w / 2, y)
    await page.mouse.down()
    await page.mouse.move(gap.x + gap.w - 20, y, { steps: 12 })
    await expect(hours(page).locator('[data-drop-time]')).toHaveCount(1)
    await page.mouse.move((gap.x + gap.w + bar.x) / 2, y, { steps: 5 })
    await paint(page)
    await expect.soft(hours(page).locator('[data-drop-time]')).toHaveCount(0, { timeout: 1100 })
    await page.mouse.move(bar.x + 22, y, { steps: 5 })
    await paint(page)
    await page.mouse.up()
    await expect.poll(() => saved(page, 't0'), { timeout: 1600 }).toMatchObject({ dueDate: null, dueDatetime: null })
    await expect(side).toContainText('Pauta 0')
    await page.keyboard.press('z')
    await expect.poll(() => saved(page, 't0')).toMatchObject({ dueLocalTime: '09:00:00.000', durationAmount: 60 })
  } finally {
    await closeApp(h)
  }
})

test('E142: o marcador da nova hora fica na frente do cartão arrastado', async () => {
  const h = await openPlan(plan().task('a', 'Pauta', appointment('09:00', 60)))
  try {
    const { page } = h
    await scroll(page, 8)
    const from = await box(block(page, 'a'))
    await page.mouse.move(from.x + from.w / 2, from.y + 10)
    await page.mouse.down()
    await page.mouse.move(from.x + from.w / 2, from.y + 44, { steps: 8 })
    const marker = hours(page).locator('[data-drop-time]')
    await expect(marker).toHaveText('09:30')
    await paint(page)
    const visible = await marker.evaluate(node => {
      const label = node as HTMLElement
      const overlay = document.querySelector<HTMLElement>('[data-calendar-overlay]')!
      const r = node.getBoundingClientRect()
      const x = r.x + r.width / 2
      const y = r.y + r.height / 2
      // Ask Chromium for paint order. Both targets normally ignore the pointer.
      overlay.inert = false
      overlay.style.pointerEvents = 'auto'
      label.style.pointerEvents = 'auto'
      try {
        const list = document.elementsFromPoint(x, y)
        return [list.includes(overlay), list.includes(node), list.indexOf(node) < list.indexOf(overlay)]
      } finally {
        overlay.inert = true
        overlay.style.pointerEvents = ''
        label.style.pointerEvents = ''
      }
    })
    expect(visible).toEqual([true, true, true])
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E142: o texto da prévia cabe no trecho visível de um dia largo', async () => {
  const h = await openPlan(crowdedWeek(40))
  try {
    const { page } = h
    await page.setViewportSize({ width: 751, height: 550 })
    await scroll(page, 8)
    await handle(page, 'Pauta 39').focus()
    const rect = await box(block(page, 't39'))
    await page.mouse.move(rect.x + 12, rect.y + 10)
    await page.mouse.down()
    await page.mouse.move(rect.x + 12, rect.y + 44, { steps: 8 })
    const marker = hours(page).locator('[data-drop-time]')
    await expect(marker).toHaveText('09:30')
    const region = await box(page.locator('[data-week-scroll]'))
    const text = await marker.evaluate(el => {
      const range = document.createRange()
      range.selectNodeContents(el)
      const { left, right } = range.getBoundingClientRect()
      return { left, right }
    })
    expect(text.left).toBeGreaterThanOrEqual(region.x)
    expect(text.right).toBeLessThanOrEqual(region.x + region.w)
    await page.keyboard.press('Escape')
    await page.mouse.up()
  } finally {
    await closeApp(h)
  }
})

test('E142: a prévia com AM cabe em uma coluna estreita de uma semana larga', async () => {
  const h = await openPlan(crowdedWeek(40, plan('12').task('livre', 'Pausa', { project_id: 'p' })))
  try {
    const { page } = h
    await page.evaluate(() => { document.body.style.fontFamily = '"DejaVu Sans", sans-serif' })
    await page.setViewportSize({ width: 1440, height: 900 })
    const first = days(page).first()
    const index = await first.locator('[data-calendar-task]').count() ? 6 : 0
    await page.getByRole('gridcell').nth(index).scrollIntoViewIfNeeded()
    await scroll(page, 9)
    const col = days(page).nth(index)
    const rect = await box(col)
    expect(rect.w).toBeLessThan(55)
    const chip = await box(block(page, 'livre'))
    await page.mouse.move(chip.x + chip.w / 2, chip.y + chip.h / 2)
    await page.mouse.down()
    await page.mouse.move(rect.x + rect.w / 2, rect.y + 10 * 68 + 17, { steps: 12 })
    const marker = col.locator('[data-drop-time]')
    await expect(marker).toHaveText('10:15 AM')
    const fits = await marker.evaluate(el => {
      const range = document.createRange()
      range.selectNodeContents(el)
      const { left, right, top, bottom } = el.getBoundingClientRect()
      const r = range.getBoundingClientRect()
      return { lines: range.getClientRects().length, horizontal: r.left >= left && r.right <= right,
        vertical: r.top >= top && r.bottom <= bottom + 1 }
    })
    expect(fits).toEqual({ lines: 1, horizontal: true, vertical: true })
    await page.keyboard.press('Escape')
    await page.mouse.up()
  } finally {
    await closeApp(h)
  }
})
