import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, launchApp, runBackupImport, runCliStatus } from './helpers'

const button = (scope: Page | Locator, name: string) => scope.getByRole('button', { name, exact: true })
const box = (item: Locator) => item.evaluate(el => {
  const { x, y, width, height } = el.getBoundingClientRect()
  return [x, y, width, height].map(Math.round)
})
const grid = (page: Page) => page.getByRole('grid')
const day = (page: Page, key: string) => grid(page).locator('[data-day="' + key + '"]')
const chip = (page: Page, id: string) => page.locator('[data-calendar-task="' + id + '"]')
const viewport = (page: Page) => page.locator('[data-month-scroll]')
const heading = (page: Page) => page.locator('main [aria-live="polite"]').filter({ has: page.locator('strong') })
const undated = (page: Page) => page.getByRole('region', { name: 'Sem data', exact: true })
const show = (page: Page) => page.getByRole('button', { name: /^Mostrar(: \d+)?$/ })
const display = (page: Page) => page.getByRole('dialog', { name: 'Opções de visão' })
const mode = (page: Page, name: string) => display(page).getByRole('radio', { name, exact: true })
const base = (theme: 'light' | 'dark' = 'light') => new BackupBuilder()
  .setting('theme', theme).setting('language', 'pt-BR').setting('startOfWeek', 'monday')
  .project('p', 'Encontros', { view_style: 'calendar' })
const inProject = (date: string) => ({ project_id: 'p', due_date: date })

async function open(data = base(), date = '2026-12-17', zone = 'America/Sao_Paulo', enter = true) {
  const profile = createProfile()
  const file = join(profile, 'mes.json')
  writeFileSync(file, data.toJSON(), 'utf8')
  runBackupImport(profile, file, zone)
  const handle = await launchApp(profile, { env: { TZ: zone }, language: 'pt-BR' })
  const { page } = handle
  await page.setViewportSize({ width: 1440, height: 900 })
  const instant = await page.evaluate(day => new Date(day + 'T10:15:00').getTime(), date)
  await page.clock.setFixedTime(instant)
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  if (enter) {
    await page.getByRole('complementary').getByRole('button', { name: /^Encontros/ }).first().click()
    await button(page, 'Mês').click()
  }
  return handle
}

async function tasks(page: Page) {
  return page.evaluate(async () => {
    const result = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
    if (!result.ok) throw new Error(result.error)
    return result.data.tasks
  })
}

for (const theme of ['light', 'dark'] as const) {
  test('E150: seis semanas na área útil e números junto à borda direita em ' + theme, async () => {
    const h = await open(base(theme))
    try {
      const { page } = h
      for (const [width, height, start, line] of [[1440, 900, 280, 117], [1040, 768, 280, 95], [600, 480, 0, 47]]) {
        await page.setViewportSize({ width, height })
        const frame = grid(page)
        await expect.poll(() => box(frame), { timeout: 2100 })
          .toEqual([start, 169, width - start, height - 169])
        expect(await box(viewport(page))).toEqual([start, 198, width - start, height - 198])
        await expect(frame.getByRole('columnheader')).toHaveText(['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'])
        await expect(frame.getByRole('columnheader').first()).toHaveCSS('font-size', '13px')
        const title = heading(page)
        expect((await box(title)).slice(0, 2)).toEqual([start + 16, 135])
        await expect(title.locator('strong')).toHaveCSS('font-weight', '700')
        await expect(title).toHaveCSS('font-size', '14px')
        await expect(title).toHaveText('dezembro 2026')
        await expect(button(page.getByRole('main'), 'Hoje')).toHaveCSS('height', '32px')
        const first = day(page, '2026-11-30')
        expect((await box(first)).slice(0, 2)).toEqual([start, 198])
        expect((await box(day(page, '2027-01-10')))[1]).toBe(198 + 5 * line)
        const today = day(page, '2026-12-17')
        const badge = today.locator('[data-day-number]')
        const [x, y, w, row] = await box(today)
        const [bx, by, bw, bh] = await box(badge)
        expect([row, by - y, bh]).toEqual([line, 3, 21])
        expect(Math.abs(x + w - bx - bw - 3)).toBeLessThanOrEqual(2)
        await expect(badge).toHaveCSS('border-radius', '6px')
        await expect(badge).toHaveCSS('font-size', '14px')
        await expect(badge).toHaveCSS('font-weight', '600')
        await expect(badge).toHaveCSS('background-color', theme === 'light' ? 'rgb(211, 51, 34)' : 'rgb(208, 67, 72)')
        await expect(day(page, '2027-01-01').locator('[data-day-number]')).toContainText(/jan/i)
        expect(await frame.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0)
      }
    } finally {
      await closeApp(h)
    }
  })
}

test('E150: a roda avança em semanas, encaixa na grade e muda o título sem mover tarefas', async () => {
  const h = await open(base().task('t', 'Leitura', inProject('2026-12-17')))
  try {
    const { page } = h
    const original = await tasks(page)
    await page.setViewportSize({ width: 600, height: 480 })
    await expect.poll(async () => (await box(day(page, '2026-12-17')))[3], { timeout: 2000 }).toBe(47)
    await page.mouse.move(332, 316)
    await page.mouse.wheel(0, 280)
    await expect.poll(async () => (await box(day(page, '2027-01-11')))[1]).toBe(198)
    await expect(heading(page)).toHaveText('janeiro 2027')
    await expect(day(page, '2027-02-21')).toBeInViewport({ ratio: 0.9 })
    await page.mouse.wheel(0, -280)
    await expect.poll(async () => (await box(day(page, '2026-11-30')))[1]).toBe(198)
    await expect(heading(page)).toHaveText('dezembro 2026')
    expect(await tasks(page)).toEqual(original)
  } finally {
    await closeApp(h)
  }
})

test('E150: Mostrar alterna o período e leva a semana até o dia escolhido sem perder filtros', async () => {
  const h = await open(base()
    .task('one', 'Primeira', { ...inProject('2026-12-24'), priority: 1 })
    .task('two', 'Segunda', { ...inProject('2026-12-24'), priority: 2 }))
  try {
    const { page } = h
    const filtered = async () => {
      await expect(chip(page, 'one')).toHaveCount(1)
      await expect(chip(page, 'two')).toHaveCount(0)
    }
    await expect(chip(page, 'two')).toHaveCount(1)
    await show(page).click()
    await display(page).getByRole('combobox', { name: 'Prioridade', exact: true }).press('Enter')
    await display(page).getByRole('option', { name: 'Prioridade 1', exact: true }).click()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await filtered()
    await day(page, '2026-12-17').press('ArrowDown')
    await expect(day(page, '2026-12-24')).toBeFocused()
    await show(page).click()
    const group = display(page).getByRole('radiogroup', { name: 'Modo do calendário' })
    await expect(group).toBeVisible({ timeout: 1800 })
    expect((await box(group))[3]).toBe(36)
    await expect(mode(page, 'Mês')).toHaveAttribute('aria-checked', 'true')
    await mode(page, 'Mês').press('ArrowLeft')
    await expect(mode(page, 'Semana')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.locator('[data-time-grid]')).toBeVisible()
    await expect(day(page, '2026-12-24')).toHaveAttribute('tabindex', '0')
    await filtered()
    await show(page).click()
    await mode(page, 'Mês').click()
    await page.keyboard.press('Escape')
    await expect(day(page, '2026-12-24')).toHaveAttribute('tabindex', '0')
    await expect(viewport(page)).toBeVisible()
    await filtered()
    await expect(show(page)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E150: atalhos de mês preservam o foco, o Enter e a volta do Q no ano bissexto', async () => {
  const h = await open(base(), '2028-01-31')
  try {
    const { page } = h
    await day(page, '2028-01-31').press('Shift+ArrowRight')
    const leap = day(page, '2028-02-29')
    await expect(leap).toBeFocused({ timeout: 1700 })
    await leap.press('Enter')
    const q = page.getByRole('dialog', { name: 'Adicionar tarefa' })
    await expect(q).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(leap).toBeFocused()
    await page.keyboard.press('t')
    await expect(day(page, '2028-01-31')).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E150: Sem data alcança a tarefa 31, fecha por Esc e restaura o foco', async () => {
  const data = base()
  for (let i = 1; i <= 43; i++) data.task('n' + i, 'Tema ' + i, { project_id: 'p', child_order: i })
  const h = await open(data)
  try {
    const { page } = h
    const toggle = button(page, 'Sem data')
    await expect(toggle).toBeVisible({ timeout: 1750 })
    await toggle.click()
    const list = undated(page)
    await expect(list).toBeVisible()
    await button(list, 'Carregar mais').click()
    const last = chip(page, 'n43')
    await last.focus()
    await expect(last).toBeInViewport({ ratio: 0.9 })
    await page.keyboard.press('Escape')
    await expect(list).toBeHidden()
    await expect(toggle).toBeFocused()
    expect((await tasks(page)).filter(task => !task.dueDate)).toHaveLength(43)
  } finally {
    await closeApp(h)
  }
})

test('E150: Shift+G revela e foca a tarefa além da terceira no mês do projeto', async () => {
  const date = '2028-02-29'
  const data = base()
  for (let i = 1; i <= 6; i++) data.task('a' + i, 'Nota ' + i, { ...inProject(date), child_order: i })
  const h = await open(data, date, 'America/Sao_Paulo', false)
  try {
    const { page } = h
    await page.evaluate(() => localStorage.setItem('reado.calendarMode', 'month'))
    await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Hoje/ }).click()
    await page.locator('[data-task-id=a6] [data-row-focus]').first().press('Shift+G')
    await expect(grid(page)).toBeVisible()
    await expect(chip(page, 'a6')).toBeFocused({ timeout: 1900 })
    await expect(chip(page, 'a6')).toBeInViewport({ ratio: 0.9 })
  } finally {
    await closeApp(h)
  }
})

test('E150: o período curto de Mostrar mantém a hora e as datas ao cruzar o ano', async () => {
  const h = await open(base().task('a', 'Consulta', {
    ...inProject('2027-01-01'), due_datetime: '2027-01-01T14:33:00-03:00', due_local_time: '14:33:00.000'
  }), '2026-12-31')
  try {
    const { page } = h
    await show(page).click()
    await expect(mode(page, '3 dias')).toBeVisible({ timeout: 1600 })
    await mode(page, '3 dias').click()
    await page.keyboard.press('Escape')
    await expect(page.locator('[data-hour-day]')).toHaveCount(3)
    await expect(day(page, '2026-12-31')).toHaveAttribute('tabindex', '0')
    await expect(day(page, '2027-01-02')).toHaveCount(1)
    await expect(chip(page, 'a')).toContainText('14:33')
    await day(page, '2026-12-31').press('ArrowDown')
    await expect(day(page, '2027-01-03')).toBeFocused()
    await page.keyboard.press('Shift+ArrowLeft')
    await expect(day(page, '2026-12-31')).toBeFocused()
    expect((await tasks(page))[0]).toMatchObject({ dueDate: '2027-01-01', dueLocalTime: '14:33:00.000' })
  } finally {
    await closeApp(h)
  }
})

for (const [date, key, step, prev] of [
  ['1000-01-01', 'ArrowLeft', 'PageUp', 'Mês anterior'],
  ['9999-12-31', 'ArrowRight', 'PageDown', 'Próximo mês']
]) {
  test('E150: o limite de ' + date + ' fica na tela e não gera alvos inválidos', async () => {
    const h = await open(base(), date)
    try {
      const { page } = h
      const cell = day(page, date)
      await cell.focus()
      await cell.press(key)
      await expect(cell).toBeFocused({ timeout: 1650 })
      await cell.press(step)
      await expect(cell).toBeFocused()
      await expect(button(page, prev)).toBeDisabled()
      const keys = await grid(page).locator('[data-day]').evaluateAll(ns => ns.map(n => n.getAttribute('data-day')))
      expect(keys.every(d => d && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(d))).toBe(true)
      await expect(grid(page).getByRole('gridcell', { disabled: true }).first()).toBeVisible()
      await expect(grid(page).getByRole('gridcell', { disabled: true }).getByRole('button')).toHaveCount(0)
    } finally {
      await closeApp(h)
    }
  })
}

test('E150: as projeções contam para +N mais e não ganham ações de tarefas reais', async () => {
  const data = base()
  for (let i = 0; i < 19; i++) data.task('rec' + i, 'Rotina ' + i, {
    ...inProject('2026-12-16'), is_recurring: 1, recurrence: 'FREQ=DAILY;COUNT=3'
  })
  data.task('a', 'Avulsa', inProject('2026-12-17'))
  const h = await open(data, '2026-12-17', 'America/Sao_Paulo', false)
  try {
    const { page } = h
    await page.evaluate(() => localStorage.setItem('reado.calendarFuture', '1'))
    await page.getByRole('complementary').getByRole('button', { name: /^Encontros/ }).first().click()
    await button(page, 'Mês').click()
    const today = day(page, '2026-12-17')
    const ghosts = today.getByTitle(/^Próxima ocorrência de/)
    await expect(ghosts).toHaveCount(2, { timeout: 1650 })
    const more = button(today, '+17 mais')
    await more.click()
    await expect(ghosts).toHaveCount(19)
    expect(await ghosts.evaluateAll(nodes => nodes.every(n => !n.closest('button,[role=button]')))).toBe(true)
    await expect(today.locator('[data-calendar-task]')).toHaveCount(1)
    await button(today, 'Mostrar menos').press('Enter')
    await expect(more).toBeFocused()
    await expect(ghosts).toHaveCount(2)
    await expect(more).toBeInViewport({ ratio: 0.9 })
  } finally {
    await closeApp(h)
  }
})

async function grab(page: Page, task: string, target: string) {
  const item = chip(page, task)
  await item.scrollIntoViewIfNeeded()
  const [x, y, width, height] = await box(item)
  const [left, top, w, h] = await box(day(page, target))
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  await page.mouse.move(left + w / 2, top + h / 2, { steps: 10 })
  await expect(item).toHaveAttribute('aria-pressed', 'true')
  await expect(day(page, target)).toHaveClass(/dayOver/)
}

test('E150: a prévia e o anúncio do mês acompanham a hora civil na entrada do horário de verão', async () => {
  const clock = '02:30:45.123'
  const saturday = '2036-03-08'
  const sunday = '2036-03-09'
  const before = saturday + 'T07:30:45.123Z'
  const data = base().task('gap', 'Piano', {
    ...inProject(saturday), due_local_time: clock, due_datetime: before,
    duration_amount: 45, duration_unit: 'minute', is_recurring: 1, recurrence: 'FREQ=DAILY'
  })
  const h = await open(data, saturday, 'America/New_York')
  try {
    const { page } = h
    const overlay = page.locator('[data-calendar-overlay]')
    const live = page.locator('[role=status]').filter({ hasText: 'Piano' })
    const expected = { dueLocalTime: clock, dueDate: saturday, dueDatetime: before, durationAmount: 45, isRecurring: true }
    expect((await tasks(page))[0]).toMatchObject(expected)
    await grab(page, 'gap', sunday)
    await expect(overlay).toContainText('03:30–04:15', { timeout: 1550 })
    await expect(live).toContainText('03:30')
    await page.mouse.up()
    await expect.poll(async () => (await tasks(page))[0]).toMatchObject({
      ...expected, dueDate: sunday, dueDatetime: sunday + 'T07:30:45.123Z'
    })
    await expect(chip(page, 'gap')).toContainText('03:30–04:15')
    await grab(page, 'gap', saturday)
    await expect(overlay).toContainText('02:30–03:15')
    await expect(live).toContainText('02:30')
    await page.mouse.up()
    await expect.poll(async () => (await tasks(page))[0]).toMatchObject(expected)
  } finally {
    await closeApp(h)
  }
})

test('E150: a busca por link durante o arraste cancela a soltura sob a janela', async () => {
  const h = await open(base().task('sel', 'Leitura', inProject('2026-12-17')))
  try {
    const { page } = h
    const before = await tasks(page)
    await grab(page, 'sel', '2026-12-18')
    runCliStatus(h.profile, ['reado://search?query=Leitura'])
    const search = page.getByRole('dialog', { name: 'Buscar' })
    await expect(search).toBeVisible()
    await expect(page.locator('[data-calendar-overlay]')).toHaveCount(0, { timeout: 1650 })
    await page.mouse.up()
    await expect(search.getByRole('combobox')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(chip(page, 'sel')).toBeVisible()
    expect(await tasks(page)).toEqual(before)
  } finally {
    await closeApp(h)
  }
})

test('E150: soltar e cancelar depois de rolar oito semanas mantém a prévia, o destino e Desfazer', async () => {
  const h = await open(base().task('sel', 'Leitura', { ...inProject('2026-12-17'),
    due_datetime: '2026-12-17T14:07:00-03:00', due_local_time: '14:07:00.000' }))
  try {
    const { page } = h
    const before = (await tasks(page))[0]
    const dest = '2027-02-12'
    const origin = '2026-12-17'
    const overlay = page.locator('[data-calendar-overlay]')
    for (const cancel of [true, false]) {
      await grab(page, 'sel', '2026-12-18')
      await page.mouse.wheel(0, 8 * 117)
      await expect(day(page, dest)).toHaveClass(/dayOver/, { timeout: 2000 })
      await expect(day(page, origin)).toHaveCount(0)
      await expect(overlay).toContainText('14:07')
      if (cancel) await page.keyboard.press('Escape')
      await page.mouse.up()
      await expect(overlay).toHaveCount(0)
      if (cancel) {
        expect((await tasks(page))[0]).toEqual(before)
      } else {
        await expect(day(page, dest)).toContainText('Leitura')
        expect((await tasks(page))[0]).toMatchObject({ dueDate: dest, dueLocalTime: before.dueLocalTime })
        await page.keyboard.press('Control+z')
        await expect.poll(async () => (await tasks(page))[0]).toMatchObject({
          dueDate: origin, dueDatetime: before.dueDatetime
        })
      }
      await page.keyboard.press('t')
      await expect(day(page, origin)).toContainText('Leitura')
    }
  } finally {
    await closeApp(h)
  }
})

test('E150: o calendário da Entrada deixa os itens dos projetos no próprio projeto', async () => {
  const data = base().setting('viewOptions', { inbox: { layout: 'calendar' } })
    .task('a', 'Da Entrada', { due_date: '2026-12-17' }).task('b', 'Com projeto', inProject('2026-12-17'))
    .task('c', 'Solta').task('d', 'Com projeto sem dia', { project_id: 'p' })
  const h = await open(data, '2026-12-17', 'America/Sao_Paulo', false)
  try {
    const { page } = h
    await page.getByRole('navigation').getByRole('button', { name: /^Entrada/ }).click()
    await button(page.getByRole('main'), 'Hoje').click()
    await expect(chip(page, 'a')).toBeVisible()
    await expect(chip(page, 'c')).toBeVisible()
    await expect(chip(page, 'b')).toHaveCount(0, { timeout: 1600 })
    await expect(chip(page, 'd')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

for (const undated of [false, true]) {
  test('E150: Shift+G encontra o destino fora da página atual ' + (undated ? 'em Sem data' : 'na semana'), async () => {
    const data = base().label('l', 'Visita', { is_favorite: 1 })
    for (let i = 1; i <= 39; i++) data.task('t' + i, 'Assunto ' + i, {
      project_id: 'p', child_order: i, ...(undated ? {} : { due_date: '2027-03-03' })
    })
    data.taskLabel('t39', 'l')
    const h = await open(data, '2026-12-17', 'America/Sao_Paulo', false)
    try {
      const { page } = h
      if (undated) await page.evaluate(() => localStorage.setItem('reado.calendarMode', 'month'))
      await page.getByRole('complementary').getByRole('button', { name: /^Visita/ }).first().click()
      await page.locator('[data-task-id=t39] [data-row-focus]').first().press('Shift+G')
      await expect(grid(page)).toBeVisible()
      await expect(chip(page, 't39')).toBeFocused({ timeout: 1800 })
      await expect(chip(page, 't39')).toBeInViewport({ ratio: 0.91 })
    } finally {
      await closeApp(h)
    }
  })
}

test('E150: selecionar texto no menu de data de um cartão conserva o mês e o foco', async () => {
  const h = await open(base().task('a', 'Ler', inProject('2026-12-17')))
  try {
    const { page } = h
    const item = chip(page, 'a')
    await item.click({ button: 'right' })
    await page.getByRole('menuitem', { name: 'Escolher data…', exact: true }).click()
    const picker = page.getByRole('dialog', { name: 'Escolher data' })
    const input = picker.locator('input').first()
    await input.fill('10/01/2027')
    await input.press('Shift+ArrowLeft')
    await expect(input).toBeFocused()
    await expect(heading(page)).toHaveText('dezembro 2026', { timeout: 1600 })
    await input.press('Escape')
    await expect(picker).toBeHidden()
    await expect(item).toBeFocused()
    expect((await tasks(page))[0].dueDate).toBe('2026-12-17')
  } finally {
    await closeApp(h)
  }
})

test('E150: Shift e seta partem da célula focada pelo mouse, mesmo depois do dia 28', async () => {
  const h = await open(base(), '2027-01-11')
  try {
    const { page } = h
    const end = day(page, '2027-01-31')
    await end.click()
    await expect(end).toBeFocused()
    await page.keyboard.press('Shift+ArrowRight')
    await expect(day(page, '2027-02-28')).toBeFocused({ timeout: 1600 })
    await page.keyboard.press('t')
    await expect(day(page, '2027-01-11')).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E150: um salto longo mantém as seis semanas após redimensionar e permite voltar até Hoje', async () => {
  const h = await open()
  try {
    const { page } = h
    const top = () => grid(page).locator('[data-day]').first().getAttribute('data-day')
    const scroll = viewport(page)
    await expect(scroll).toBeVisible({ timeout: 1300 })
    await scroll.evaluate(el => { el.scrollTop += 102 * 117 })
    await expect.poll(top).toBe('2028-11-13')
    await page.setViewportSize({ width: 600, height: 480 })
    await expect.poll(async () => (await box(day(page, '2028-11-13')))[3]).toBe(47)
    await scroll.evaluate(el => { el.scrollTop += 24 * 47 })
    await expect.poll(top).toBe('2029-04-30')
    await expect(grid(page).getByRole('gridcell')).toHaveCount(42)
    await button(page.getByRole('main'), 'Hoje').click()
    await expect.poll(top).toBe('2026-11-30')
    await expect(day(page, '2026-12-17')).toHaveAttribute('tabindex', '0')
  } finally {
    await closeApp(h)
  }
})

for (const [anchor, edge, next, action, top] of [
  ['1000-05-17', 'janeiro 1000', 'fevereiro 1000', 'Próximo mês', 0],
  ['9999-08-17', 'dezembro 9999', 'novembro 9999', 'Mês anterior', 100_000]
] as const) {
  test('E150: trocar de mês após rolar até ' + edge + ' conserva as prévias e a navegação', async () => {
    const data = base().task('r', 'Verificar', {
      ...inProject(anchor), is_recurring: 1, recurrence: 'FREQ=DAILY;COUNT=2'
    })
    const h = await open(data, anchor, 'America/Sao_Paulo', false)
    try {
      const { page } = h
      await page.evaluate(() => localStorage.setItem('reado.calendarFuture', '1'))
      await page.getByRole('complementary').getByRole('button', { name: /^Encontros/ }).first().click()
      await button(page, 'Mês').click()
      const preview = page.getByTitle(/^Próxima ocorrência de/)
      await expect(preview).toBeVisible()
      await viewport(page).evaluate((el, y) => { el.scrollTop = y }, top)
      await expect(heading(page)).toHaveText(edge)
      await button(page, action).click()
      await expect(heading(page)).toHaveText(next)
      await button(page.getByRole('main'), 'Hoje').click()
      await expect(day(page, anchor)).toHaveAttribute('tabindex', '0')
      await expect(preview).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

test('E150: trocar o mês com Shift e seta durante o arraste cancela o gesto', async () => {
  const h = await open(base().task('sel', 'Leitura', inProject('2026-12-17')))
  try {
    const { page } = h
    const before = await tasks(page)
    await grab(page, 'sel', '2026-12-18')
    await page.keyboard.press('Shift+ArrowRight')
    await expect(heading(page)).toHaveText('janeiro 2027', { timeout: 1800 })
    await expect(page.locator('[data-calendar-overlay]')).toHaveCount(0)
    await page.mouse.up()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(await tasks(page)).toEqual(before)
    await page.keyboard.press('Shift+ArrowLeft')
    await expect(chip(page, 'sel')).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E150: Shift+G descarta a data impossível de um backup, inclusive após correção em outra janela', async () => {
  const data = base().label('l', 'Visita', { is_favorite: 1 })
    .task('d', 'Legado', inProject('2026-02-31')).taskLabel('d', 'l')
  const h = await open(data, '2026-12-17', 'America/Sao_Paulo', false)
  try {
    const { page } = h
    const created = h.app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await created
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    expect((await tasks(page))[0].dueDate).toBe('2026-02-31')
    await page.evaluate(() => localStorage.setItem('reado.calendarMode', 'month'))
    await page.getByRole('complementary').getByRole('button', { name: /^Visita/ }).first().click()
    await page.locator('[data-task-id=d] [data-row-focus]').first().press('Shift+G')
    await expect(heading(page)).toHaveText('dezembro 2026', { timeout: 1800 })
    await button(page.getByRole('main'), 'Hoje').click()
    await expect(chip(page, 'd')).toHaveCount(0)
    const cell = day(page, '2026-12-12')
    await cell.focus()
    const reply = await other.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.tasks.update({
      id: 'd', dueDate: '2026-12-17'
    }))
    expect(reply.ok).toBe(true)
    await expect(chip(page, 'd')).toBeVisible()
    await expect(cell).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E150: a faixa de 3 dias avança inteira sem pular datas quando o foco está na última coluna', async () => {
  const h = await open(base(), '2026-12-31')
  try {
    const { page } = h
    await show(page).click()
    await mode(page, '3 dias').click()
    await page.keyboard.press('Escape')
    const here = ['2026-12-31', '2027-01-01', '2027-01-02']
    const after = ['2027-01-03', '2027-01-04', '2027-01-05']
    const keys = () => grid(page).locator('[data-day]').evaluateAll(ns => ns.map(n => n.getAttribute('data-day')))
    const check = (dates: string[]) => expect.poll(keys, { timeout: 1400 }).toEqual(dates)
    await check(here)
    await day(page, here[2]).focus()
    await button(page, 'Próximos 3 dias').click()
    await check(after)
    await button(page, '3 dias anteriores').click()
    await check(here)
    await day(page, here[1]).press('Shift+ArrowRight')
    await check(after)
    await expect(day(page, after[1])).toBeFocused()
    await page.keyboard.press('PageUp')
    await check(here)
    await expect(day(page, here[1])).toBeFocused()
    await day(page, here[2]).press('ArrowDown')
    await check(after)
    await expect(day(page, after[2])).toBeFocused()
    await day(page, after[0]).press('ArrowLeft')
    await check(here)
    await expect(day(page, here[2])).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E150: voltar ao mês inicial durante o arraste após rolar também cancela a soltura', async () => {
  const h = await open(base().task('sel', 'Leitura', inProject('2027-01-17')))
  try {
    const { page } = h
    const before = await tasks(page)
    await viewport(page).evaluate(el => { el.scrollTop += 4 * 117 })
    await expect(heading(page)).toHaveText('janeiro 2027')
    await grab(page, 'sel', '2027-01-18')
    await expect(page.locator('[data-calendar-overlay]')).toHaveCount(1)
    await page.keyboard.press('Shift+ArrowLeft')
    await expect(heading(page)).toHaveText('dezembro 2026', { timeout: 1800 })
    await expect(page.locator('[data-calendar-overlay]')).toHaveCount(0, { timeout: 900 })
    await page.mouse.up()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(await tasks(page)).toEqual(before)
  } finally {
    await closeApp(h)
  }
})

test('E150: as setas mantêm visível a data do Enter numa janela com menos de seis semanas de altura', async () => {
  const h = await open()
  try {
    const { page } = h
    await page.setViewportSize({ width: 480, height: 360 })
    const scroll = viewport(page)
    await expect.poll(() => scroll.evaluate(el => el.clientHeight)).toBeLessThan(200)
    await expect.poll(async () => (await box(day(page, '2026-12-17')))[3]).toBe(47)
    await day(page, '2026-12-17').focus()
    for (const target of ['2026-12-24', '2026-12-31', '2027-01-07']) {
      await page.keyboard.press('ArrowDown')
      const active = day(page, target)
      await expect(active).toBeFocused()
      await expect(active).toBeInViewport({ ratio: 0.97, timeout: 1600 })
    }
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog', { name: 'Adicionar tarefa' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(day(page, '2027-01-07')).toBeFocused()
    await expect(day(page, '2027-01-07')).toBeInViewport({ ratio: 0.97 })
  } finally {
    await closeApp(h)
  }
})

async function waitForSnap(page: Page) {
  // Wait for the compositor and the scrollend listener before measuring.
  await expect.poll(() => viewport(page).evaluate(async box => {
    const frame = () => new Promise<void>(done => requestAnimationFrame(() => done()))
    const top = box.scrollTop
    await frame()
    await frame()
    await frame()
    const row = box.querySelector('[role=row]')?.getBoundingClientRect()
    return Boolean(row?.height && top === box.scrollTop && top % row.height === 0)
  })).toBe(true)
}

test('E150: manter o último dia visível no fim da rolagem em janela compacta', async () => {
  const h = await open(base(), '9999-12-17')
  try {
    const { page } = h
    await page.setViewportSize({ width: 480, height: 360 })
    await expect.poll(async () => (await box(day(page, '9999-12-17')))[3]).toBe(47)
    await day(page, '9999-12-17').press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    const last = day(page, '9999-12-31')
    await expect(last).toBeFocused()
    await waitForSnap(page)
    await expect(last).toBeInViewport({ ratio: 0.97, timeout: 900 })
  } finally {
    await closeApp(h)
  }
})

test('E150: o primeiro dia do ano 1000 é acessível pelos botões de 3 dias', async () => {
  const h = await open(base(), '1000-01-02')
  try {
    const { page } = h
    await show(page).click()
    await mode(page, '3 dias').click()
    await page.keyboard.press('Escape')
    const back = button(page, '3 dias anteriores')
    await expect(back).toBeEnabled({timeout: 950})
    await back.click()
    await expect(day(page, '1000-01-01')).toBeVisible()
    await expect(back).toBeDisabled()
  } finally {
    await closeApp(h)
  }
})

test('E150: Shift+G mantém o cartão visível depois do encaixe em janela baixa', async () => {
  const data = base().label('l', 'Visita', { is_favorite: 1 })
    .task('d', 'Livro', inProject('2026-12-31')).taskLabel('d', 'l')
  const h = await open(data, '2026-12-17', 'America/Sao_Paulo', false)
  try {
    const { page } = h
    await page.evaluate(() => localStorage.setItem('reado.calendarMode', 'month'))
    await page.getByRole('complementary').getByRole('button', { name: /^Visita/ }).first().click()
    await page.setViewportSize({ width: 480, height: 382 })
    await page.locator('[data-task-id=d] [data-row-focus]').first().press('Shift+G')
    await expect(chip(page, 'd')).toBeFocused()
    await waitForSnap(page)
    await expect(chip(page, 'd')).toBeInViewport({ ratio: 0.9, timeout: 1400 })
    await expect(chip(page, 'd')).toBeFocused()
  } finally {
    await closeApp(h)
  }
})
