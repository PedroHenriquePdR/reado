import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { IPC } from '../src/shared/ipc'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, hold, launchApp, openPanel, runBackupImport } from './helpers'

const button = (root: Locator | Page, name: string) => root.getByRole('button', { name, exact: true })
const dateBox = (page: Page) => page.getByRole('dialog', { name: 'Escolher data', exact: true })
const timeBox = (page: Page) => page.getByRole('dialog', { name: 'Hora e duração', exact: true })
const clock = (page: Page) => timeBox(page).getByRole('combobox', { name: 'Hora', exact: true })
const lengthField = (page: Page) => timeBox(page).getByRole('combobox', { name: 'Duração', exact: true })
const box = (l: Locator) => l.evaluate(n => {
  const r = n.getBoundingClientRect()
  return [r.width, r.height].map(Math.round)
})
const settle = (page: Page) => page.evaluate(() => new Promise<void>(resolve =>
  requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
const series = 'FREQ=WEEKLY;INTERVAL=2'

function sample(theme: 'light' | 'dark' = 'light') {
  return new BackupBuilder().setting('language', 'pt-BR').setting('theme', theme).setting('timeFormat', '24')
}

async function openSample(builder = sample(), language: 'pt-BR' | 'en' = 'pt-BR', tz = 'America/Sao_Paulo') {
  const profile = createProfile()
  const file = join(profile, 'horarios.json')
  writeFileSync(file, builder.toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile, { language, env: { TZ: tz, READO_LANGUAGE: '' } })
  h.page.setDefaultTimeout(3600)
  return h
}

async function saved(page: Page) {
  return page.evaluate(async () => {
    const response = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
    if (!response.ok) throw new Error(response.error)
    return response.data.tasks.map(t => ({
      name: t.content, day: t.dueDate, time: t.dueDatetime, amount: t.durationAmount,
      unit: t.durationUnit, local: t.dueLocalTime, series: t.recurrence, mode: t.recurrenceMode
    }))
  })
}

async function newTask(page: Page, value: string) {
  await page.keyboard.press('q')
  const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
  const title = dialog.getByRole('textbox', { name: 'Adicionar tarefa', exact: true })
  await title.fill(value)
  await button(dialog, 'Data').click()
  await expect(dateBox(page)).toBeVisible()
  return { dialog, title }
}

async function editClock(page: Page) {
  const action = button(dateBox(page), 'Hora')
  await expect(action).toBeVisible({ timeout: 1200 })
  await action.click()
  await expect(clock(page)).toBeFocused()
}

for (const theme of ['light', 'dark'] as const) {
  test('E146: geometria, fonte, listas e retorno ao disparador em ' + theme, async () => {
    const h = await openSample(sample(theme))
    try {
      const { page } = h
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.clock.setFixedTime(new Date('2031-06-18T22:20:00-03:00'))
      await page.evaluate(() => window.dispatchEvent(new Event('focus')))
      const { dialog } = await newTask(page, 'Anotar hoje')
      const picker = dateBox(page)
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      expect(await box(picker)).toEqual([252, 555])
      const tomorrow = picker.getByRole('button', { name: /^Amanhã/ })
      expect(await box(tomorrow)).toEqual([235, 32])
      expect(await box(tomorrow.locator('svg'))).toEqual([24, 24])
      await expect(tomorrow.getByText('Amanhã')).toHaveCSS('font-weight', '500')
      expect(await box(button(picker, 'Hora'))).toEqual([211, 32])
      await editClock(page)
      const editor = timeBox(page)
      expect(await box(editor)).toEqual([306, 159])
      await expect(editor).toHaveCSS('background-color', theme === 'dark' ? 'rgb(40, 40, 40)' : 'rgb(255, 255, 255)')
      await expect(clock(page)).toHaveCSS('font-size', '14px')
      await expect(clock(page)).toHaveCSS('line-height', '21px')
      await clock(page).click()
      const list = editor.getByRole('listbox')
      await expect(list.getByRole('option')).toHaveCount(96)
      expect(await box(list)).toEqual([170, 250])
      await expect(list.getByRole('option').first()).toHaveText('22:30')
      await expect(list.getByRole('option').last()).toHaveText('22:15')
      await page.keyboard.press('Tab')
      await expect(list).toBeHidden()
      await expect(clock(page)).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(lengthField(page)).toBeFocused()
      await page.keyboard.press('ArrowDown')
      await expect(list.getByRole('option')).toHaveCount(50)
      await expect(list.getByRole('option').last()).toHaveText('23h30m')
      await list.getByRole('option', { name: '1h30m', exact: true }).click()
      await expect(lengthField(page)).toHaveValue('1h30m')
      await page.keyboard.press('Tab')
      await expect(button(editor, 'Remover duração')).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(button(editor, 'Salvar')).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(button(editor, 'Cancelar')).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(button(picker, 'Hora')).toBeFocused()
      await editClock(page)
      await expect(lengthField(page)).toHaveValue('Sem duração')
      await lengthField(page).click()
      await expect(list).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(picker).toBeHidden()
      await expect(button(dialog, 'Data')).toBeFocused()
      expect(await saved(page)).toEqual([])
    } finally {
      await closeApp(h)
    }
  })
}

test('E146: Tab, lista e clique no Q compacto preservam uma hora livre e a série até criar', async () => {
  const h = await openSample()
  try {
    const { page } = h
    await page.setViewportSize({ width: 600, height: 480 })
    const { dialog, title } = await newTask(page, 'Pauta a cada! 2 semanas')
    await editClock(page)
    await clock(page).click()
    const list = timeBox(page).getByRole('listbox')
    await expect(list).toBeInViewport({ ratio: 1 })
    await clock(page).fill('09:07')
    await expect(list.getByRole('option')).toHaveText('09:07')
    await page.keyboard.press('Tab')
    await expect(clock(page)).toHaveValue('09:07')
    await expect(timeBox(page).getByText('Fuso horário')).toBeVisible()
    await lengthField(page).fill('1h15m')
    await lengthField(page).press('Enter')
    await expect(dateBox(page)).toBeHidden()
    await expect(title).toBeFocused()
    await expect(dialog.getByLabel('Duração: 1h15m')).toBeVisible()
    expect(await saved(page)).toEqual([])
    await title.press('Enter')
    await expect(dialog).toBeHidden()
    await expect.poll(() => saved(page)).toEqual([expect.objectContaining({
      name: 'Pauta', local: '09:07:00.000', series, mode: 'completion', amount: 75, unit: 'minute'
    })])
    await page.keyboard.press('Control+z')
    await expect.poll(() => saved(page)).toEqual([])
  } finally {
    await closeApp(h)
  }
})

test('E146: hora e duração inválidas não fecham nem antecipam a gravação dos Detalhes', async () => {
  const h = await openSample(sample().task('x', 'Revisão', { due_date: '2030-03-10' }))
  try {
    const { page } = h
    const panel = await openPanel(page, 'Revisão')
    const before = await saved(page)
    await panel.getByRole('button', { name: /^Data:/ }).click()
    await editClock(page)
    for (const bad of ['24:00', '22:61', '08:05 texto', '9:']) {
      await clock(page).fill(bad)
      await clock(page).press('Enter')
      await expect(clock(page)).toHaveAttribute('aria-invalid', 'true')
    }
    await clock(page).fill('8h05')
    for (const bad of ['0m', '24h', '1h60m', '-7', '30m extra']) {
      await lengthField(page).fill(bad)
      await button(timeBox(page), 'Salvar').click()
      await expect(lengthField(page)).toHaveAttribute('aria-invalid', 'true')
    }
    expect(await saved(page)).toEqual(before)
    await lengthField(page).fill('23h59m')
    await button(timeBox(page), 'Salvar').click()
    await expect.poll(() => saved(page)).toEqual([expect.objectContaining({
      day: '2030-03-10', time: '2030-03-10T11:05:00.000Z', amount: 1439, unit: 'minute'
    })])
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+z')
    await expect.poll(() => saved(page)).toEqual(before)
  } finally {
    await closeApp(h)
  }
})

test('E146: a grade rola entre meses, alcança fevereiro bissexto e não duplica dias', async () => {
  const h = await openSample(sample().task('x', 'Viagem', { due_date: '2028-01-31' }))
  try {
    const { page } = h
    const panel = await openPanel(page, 'Viagem')
    await panel.getByRole('button', { name: /^Data:/ }).click()
    const picker = dateBox(page)
    const january = picker.locator('[data-day="2028-01-31"]')
    const february = picker.locator('[data-day="2028-02-29"]')
    await expect(january).toBeInViewport()
    await expect(february).toHaveCount(1, { timeout: 1300 })
    await january.focus()
    await page.keyboard.press('PageDown')
    await expect(february).toBeFocused()
    await expect(february).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('ArrowRight')
    await expect(picker.locator('[data-day="2028-03-01"]')).toBeFocused()
    await page.keyboard.press('PageUp')
    await expect(picker.locator('[data-day="2028-02-01"]')).toBeFocused()
    const scroll = picker.locator('[data-picker-months]')
    await expect(scroll).toHaveCSS('height', '180px')
    await scroll.hover()
    const top = await scroll.evaluate(n => n.scrollTop)
    const outer = await picker.evaluate(n => n.scrollTop)
    await page.mouse.wheel(0, 251)
    await expect.poll(() => scroll.evaluate(n => n.scrollTop)).toBeGreaterThan(top)
    expect(await picker.evaluate(n => n.scrollTop)).toBe(outer)
    expect(await saved(page)).toEqual([expect.objectContaining({ day: '2028-01-31' })])
    await button(picker, 'Mês anterior').click()
    await february.click()
    await expect.poll(() => saved(page)).toEqual([expect.objectContaining({ day: '2028-02-29' })])
  } finally {
    await closeApp(h)
  }
})

test('E146: o término atravessa a meia-noite e atualiza o rascunho nos dois sentidos', async () => {
  const h = await openSample()
  try {
    const { page } = h
    const { title } = await newTask(page, 'Plantão amanhã')
    await editClock(page)
    await clock(page).fill('23:45')
    await clock(page).press('Tab')
    await lengthField(page).fill('45m')
    await lengthField(page).press('Tab')
    const editor = timeBox(page)
    expect(await box(editor)).toEqual([306, 216])
    const end = editor.getByRole('combobox', { name: 'Término' })
    await expect(end).toHaveValue('00:30')
    await end.click()
    const options = editor.getByRole('option')
    await expect(options).toHaveCount(49)
    await expect(options.first()).toContainText(/00:00\s*15m/)
    await end.fill('00:45')
    await end.press('Tab')
    await expect(lengthField(page)).toHaveValue('1h')
    await end.fill('23:45')
    await end.press('Tab')
    await expect(end).toBeHidden()
    await expect(lengthField(page)).toBeFocused({ timeout: 1300 })
    await expect(lengthField(page)).toHaveValue('Sem duração')
    await lengthField(page).fill('0:40')
    await lengthField(page).press('Tab')
    await expect(end).toHaveValue('00:25')
    await end.fill('25:00')
    await end.press('Enter')
    await expect(end).toHaveAttribute('aria-invalid', 'true')
    await end.fill('00:26')
    await end.press('Enter')
    await expect(title).toBeFocused()
    expect(await saved(page)).toEqual([])
    await title.press('Enter')
    await expect.poll(() => saved(page)).toEqual([expect.objectContaining({
      name: 'Plantão', local: '23:45:00.000', amount: 41, unit: 'minute'
    })])
  } finally {
    await closeApp(h)
  }
})

test('E146: duração avulsa antes do título, remoção da data, texto, descarte e limpeza', async () => {
  const h = await openSample()
  try {
    const { page } = h
    await page.keyboard.press('q')
    const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa' })
    const title = dialog.getByRole('textbox', { name: 'Adicionar tarefa', exact: true })
    await button(dialog, 'Ações da tarefa').click()
    await page.getByRole('menuitem', { name: 'Data', exact: true }).click()
    await editClock(page)
    await lengthField(page).fill('27')
    await lengthField(page).press('Enter')
    await expect(dialog.getByLabel('Duração: 27m')).toBeVisible()
    await title.press('Escape')
    await button(page.getByRole('alertdialog'), 'Cancelar').click()
    await title.fill('Esboço')
    await button(dialog, 'Data').click()
    await dateBox(page).getByRole('button', { name: /^Amanhã/ }).click()
    await expect(dialog.getByLabel('Duração: 27m')).toBeVisible()
    await button(dialog, 'Remover data').click()
    await title.fill('Esboço for 45min')
    await expect(dialog.getByLabel('Duração: 45m')).toBeVisible()
    await button(dialog, 'Data').click()
    await editClock(page)
    await button(timeBox(page), 'Remover duração').click()
    await button(timeBox(page), 'Salvar').click()
    await expect(dialog.getByLabel(/^Duração:/)).toHaveCount(0)
    await title.fill('Esboço 09:07-09:52')
    await expect(dialog.getByLabel('Duração: 45m')).toBeVisible()
    await title.fill('Esboço 09:07-10:08')
    await expect(dialog.getByLabel('Duração: 1h1m')).toBeVisible()
    await title.press('Enter')
    await expect.poll(() => saved(page)).toEqual([expect.objectContaining({
      name: 'Esboço', local: '09:07:00.000', amount: 61, unit: 'minute'
    })])
    await page.keyboard.press('q')
    await title.fill('Segundo')
    await expect(dialog.getByLabel(/^Duração:/)).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

for (const [day, local, stamp] of [
  ['2030-03-10', '02:30:44.123', '07:30:44.123Z'],
  ['2030-11-03', '01:30:58.007', '06:30:58.007Z']
]) {
  test('E146: duração isolada preserva o relógio, os dias e a precisão em ' + day, async () => {
    const h = await openSample(sample().task('x', 'Relógio', {
      due_date: day, due_datetime: day + 'T' + stamp, due_local_time: local, duration_amount: 2, duration_unit: 'day'
    }), 'pt-BR', 'America/New_York')
    try {
      const { page } = h
      const panel = await openPanel(page, 'Relógio')
      const original = await saved(page)
      const date = panel.getByRole('button', { name: /^Data:/ })
      const gate = await hold(h, page, IPC.taskUpdate)
      await date.click()
      await editClock(page)
      await expect(lengthField(page)).toHaveValue('2d')
      await button(timeBox(page), 'Salvar').click()
      await expect(dateBox(page)).toBeHidden()
      expect(await gate.count()).toBe(0)
      await date.click()
      await editClock(page)
      await lengthField(page).fill('37m')
      await page.mouse.click(2, 2)
      await expect(dateBox(page)).toBeHidden()
      expect(await gate.count()).toBe(0)
      expect(await saved(page)).toEqual(original)
      if (!await panel.isVisible()) await openPanel(page, 'Relógio')
      await date.click()
      await editClock(page)
      await lengthField(page).fill('37m')
      await lengthField(page).press('Enter')
      await gate.request()
      const input = await gate.input() as Parameters<DesktopApi['tasks']['update']>[0]
      expect(input).toEqual({ id: 'x', durationAmount: 37, durationUnit: 'minute',
        expected: expect.objectContaining({ durationAmount: 2, durationUnit: 'day' }) })
      await gate.release()
      const reply = await page.evaluate(changes => (window as unknown as { rea: DesktopApi }).rea.tasks.update(changes), input)
      await gate.reply(reply)
      expect(reply.ok).toBe(true)
      await expect.poll(() => saved(page)).toEqual([{ ...original[0], local, amount: 37, unit: 'minute' }])
      await expect(dateBox(page)).toBeHidden()
      await page.keyboard.press('Escape')
      await page.keyboard.press('Control+z')
      await expect.poll(() => saved(page)).toEqual(original)
    } finally {
      await closeApp(h)
    }
  })
}

test('E146: o rascunho aberto não sobrescreve a mudança de outra janela', async () => {
  const h = await openSample(sample().task('x', 'Intervalo', { due_date: '2030-04-12' }))
  try {
    const { page } = h
    const created = h.app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await created
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    const panel = await openPanel(page, 'Intervalo')
    await panel.getByRole('button', { name: /^Data:/ }).click()
    await editClock(page)
    await clock(page).fill('13:20')
    await lengthField(page).fill('23m')
    const reply = await other.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.tasks.update({
      id: 'x', dueDate: '2030-04-13', durationAmount: 45, durationUnit: 'minute'
    }))
    expect(reply.ok).toBe(true)
    await expect.poll(() => saved(page)).toEqual([expect.objectContaining({ day: '2030-04-13', amount: 45 })])
    await expect(panel.getByRole('button', { name: /^Data:/ })).toContainText('13')
    await lengthField(page).press('Enter')
    await expect(page.getByText(/A tarefa mudou durante a edição/).first()).toBeVisible()
    await expect(clock(page)).toBeFocused({ timeout: 1400 })
    await expect(lengthField(page)).toHaveValue('23m')
    await expect(clock(page)).toHaveValue('13:20')
    expect(await saved(page)).toEqual([expect.objectContaining({ day: '2030-04-13', time: null, amount: 45 })])
    await page.keyboard.press('Escape')
    await expect(dateBox(page)).toBeHidden()
    await panel.getByRole('button', { name: /^Data:/ }).click()
    await editClock(page)
    await expect(lengthField(page)).toHaveValue('45m')
  } finally {
    await closeApp(h)
  }
})

test('E146: hora no formato de 12 horas, opção ativa e limpeza em inglês', async () => {
  const h = await openSample(new BackupBuilder().setting('language', 'en').setting('timeFormat', '12'), 'en')
  try {
    const { page } = h
    await page.keyboard.press('q')
    const dialog = page.getByRole('dialog', { name: 'Add task' })
    const title = dialog.getByRole('textbox').first()
    await title.fill('Reading')
    await button(dialog, 'Date').click()
    const picker = page.getByRole('dialog', { name: 'Pick a date' })
    await expect(button(picker, 'Time')).toBeVisible({ timeout: 1300 })
    await button(picker, 'Time').click()
    const time = picker.getByRole('combobox', { name: 'Time', exact: true })
    await time.press('ArrowUp')
    await time.press('End')
    const list = picker.getByRole('listbox')
    const last = list.getByRole('option').last()
    await expect(last).toBeInViewport({ ratio: 1 })
    await expect(time).toHaveAttribute('aria-activedescendant', (await last.getAttribute('id'))!)
    await time.press('Enter')
    await expect(list).toBeHidden()
    await expect(time).toBeFocused()
    await time.fill('5:02 PM')
    await time.press('Tab')
    await expect(time).toHaveValue(/05:02\s*PM/i)
    await expect(picker.getByText('Time zone')).toBeVisible()
    await button(picker, 'Save').click()
    await expect(title).toBeFocused()
    await button(dialog, 'Date').click()
    await button(picker, 'Time').click()
    await expect(time).toHaveValue(/05:02\s*PM/i)
    await time.fill('')
    await time.press('Enter')
    await expect(title).toBeFocused()
    await title.press('Enter')
    await expect.poll(() => saved(page)).toEqual([expect.objectContaining({ day: expect.any(String), time: null })])
  } finally {
    await closeApp(h)
  }
})

test('E146: ao colar, cada linha herda a duração a menos que traga a própria ou peça para limpar', async () => {
  const h = await openSample()
  try {
    const { page } = h
    const { title } = await newTask(page, 'p1')
    await editClock(page)
    await lengthField(page).fill('45m')
    await lengthField(page).press('Enter')
    await expect(title).toBeFocused()
    await h.app.evaluate(({ clipboard }) => clipboard.writeText('Plantar\nRegar por 15min\nColher sem duração'))
    await title.press('Control+v')
    await button(page.getByRole('alertdialog'), 'Uma por linha').click()
    await expect.poll(async () => (await saved(page)).map(t => [t.name, t.amount])).toEqual([
      ['Plantar', 45], ['Regar', 15], ['Colher', null]
    ])
    await page.keyboard.press('Control+z')
    await expect.poll(() => saved(page)).toEqual([])
  } finally {
    await closeApp(h)
  }
})

test('E146: prazo só tem dia e a Tabela devolve o foco à próxima célula ao sair do filtro', async () => {
  const h = await openSample(sample()
    .project('p', 'Plano', { view_style: 'table' })
    .setting('viewOptions', { 'project:p': { filterBy: { due: 'none' } } })
    .task('a', 'Alfa', { project_id: 'p' })
    .task('b', 'Beta', { project_id: 'p' }))
  try {
    const { page } = h
    await page.getByRole('complementary').getByRole('button', { name: /^Plano/ }).first().click()
    const cells = (id: string) => page.locator('[data-table-task="' + id + '"]').getByRole('cell')
    await cells('a').nth(2).getByRole('button').press('Enter')
    const deadline = page.getByRole('dialog', { name: 'Escolher o prazo' })
    await expect(deadline).toBeVisible()
    await expect(button(deadline, 'Hora')).toHaveCount(0)
    await expect(button(deadline, 'Repetir')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await cells('a').nth(1).getByRole('button').press('Enter')
    await editClock(page)
    await clock(page).fill('19:32')
    await lengthField(page).fill('24m')
    await lengthField(page).press('Enter')
    await expect(cells('a')).toHaveCount(0)
    await expect(cells('b').nth(1).getByRole('button')).toBeFocused()
    await expect.poll(async () => (await saved(page)).find(item => item.name === 'Alfa')).toMatchObject({
      local: '19:32:00.000', amount: 24
    })
  } finally {
    await closeApp(h)
  }
})

test('E146: alterar a duração e o dia pela lacuna mantém a hora civil até o próximo dia', async () => {
  const h = await openSample(sample().task('x', 'Travessia', {
    due_date: '2030-03-09', due_datetime: '2030-03-09T07:30:44.123Z', due_local_time: '02:30:44.123'
  }), 'pt-BR', 'America/New_York')
  try {
    const { page } = h
    const panel = await openPanel(page, 'Travessia')
    const date = panel.getByRole('button', { name: /^Data:/ })
    await date.click()
    await editClock(page)
    await lengthField(page).fill('37m')
    await lengthField(page).press('Tab')
    await dateBox(page).locator('[data-day="2030-03-10"]').click()
    await expect.poll(() => saved(page), { timeout: 1600 }).toEqual([expect.objectContaining({
      day: '2030-03-10', time: '2030-03-10T07:30:44.123Z', local: '02:30:44.123', amount: 37
    })])
    await date.click()
    await editClock(page)
    await dateBox(page).locator('[data-day="2030-03-11"]').click()
    await expect.poll(() => saved(page)).toEqual([expect.objectContaining({
      day: '2030-03-11', time: '2030-03-11T06:30:44.123Z', local: '02:30:44.123', amount: 37
    })])
  } finally {
    await closeApp(h)
  }
})

test('E146: o prazo individual em outra janela protege a gravação e volta ao campo', async () => {
  const h = await openSample(sample().task('x', 'Conferir', { deadline: '2030-02-14' }))
  try {
    const { page } = h
    const created = h.app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await created
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    const panel = await openPanel(page, 'Conferir')
    await panel.getByRole('button', { name: /^Prazo:/ }).click()
    const picker = page.getByRole('dialog', { name: 'Escolher o prazo' })
    const input = picker.getByLabel('Digite a data')
    await input.fill('amanhã')
    const reply = await other.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.tasks.update({
      id: 'x', deadline: '2030-03-15'
    }))
    expect(reply.ok).toBe(true)
    await expect(panel.getByRole('button', { name: /^Prazo:/ })).toContainText('15')
    await input.press('Enter')
    await expect(page.getByText(/A tarefa mudou durante a edição/).first()).toBeVisible({ timeout: 1600 })
    await expect(input).toBeFocused()
    await expect(input).toHaveValue('amanhã')
    const check = await other.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.bootstrap())
    expect(check.ok && check.data.tasks[0].deadline).toBe('2030-03-15')
  } finally {
    await closeApp(h)
  }
})

test('E146: uma data legada inválida abre sem gravar e a navegação para no último ano', async () => {
  const h = await openSample(sample().task('x', 'Importada'))
  try {
    const { page } = h
    const created = h.app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await created
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    const panel = await openPanel(page, 'Importada')
    const update = async (day: string, label: string | RegExp) => {
      const result = await other.evaluate(dueDate => (window as unknown as { rea: DesktopApi }).rea.tasks.update({
        id: 'x', dueDate
      }), day)
      expect(result.ok).toBe(true)
      const date = panel.getByRole('button', { name: /^Data:/ })
      await expect(date).toHaveText(label, { timeout: 1900 })
      await date.click()
    }
    await update('2027-02-31', 'Data inválida')
    const picker = dateBox(page)
    await expect(picker.getByLabel('Digite a data')).toBeFocused({ timeout: 1700 })
    await expect(picker.locator('[data-day][tabindex="0"]')).toHaveCount(1)
    await page.keyboard.press('Escape')
    expect((await saved(page))[0].day).toBe('2027-02-31')
    await update('9999-12-31', /9999/)
    await settle(page)
    await expect(button(picker, 'Próximo mês')).toBeDisabled({ timeout: 1300 })
    const last = picker.locator('[data-day="9999-12-31"]')
    await last.focus()
    await page.keyboard.press('ArrowRight')
    await expect(last).toBeFocused()
    await page.keyboard.press('PageDown')
    await expect(last).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(picker.locator('[data-day="9999-12-30"]')).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E146: trocar o idioma em outra janela conserva a ausência de duração', async () => {
  const h = await openSample(sample().task('x', 'Roteiro', { due_date: '2030-04-12' }))
  try {
    const { page } = h
    const created = h.app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await created
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    const panel = await openPanel(page, 'Roteiro')
    await panel.getByRole('button', { name: /^Data:/ }).click()
    await editClock(page)
    await clock(page).fill('09:19')
    await clock(page).press('Tab')
    const reply = await other.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.settings.update({
      patch: { language: 'en' }
    }))
    expect(reply.ok).toBe(true)
    const english = page.getByRole('dialog', { name: 'Time and duration' })
    await expect(english).toBeVisible({ timeout: 1800 })
    await expect(english.getByRole('combobox', { name: 'Duration' })).toHaveValue('No duration', { timeout: 1200 })
    await button(english, 'Save').click()
    await expect.poll(() => saved(page)).toEqual([expect.objectContaining({ local: '09:19:00.000', amount: null })])
  } finally {
    await closeApp(h)
  }
})

test('E146: o aviso do fim da série conserva início e duração ao corrigir o dia', async () => {
  const h = await openSample(sample().task('x', 'Treinar', {
    is_recurring: 1, recurrence: 'FREQ=HOURLY;UNTIL=20300414T120000Z', due_date: '2030-04-12',
    due_datetime: '2030-04-12T12:00:00.000Z', due_local_time: '09:00:00.000'
  }))
  try {
    const { page } = h
    const panel = await openPanel(page, 'Treinar')
    await panel.getByRole('button', { name: /^Data:/ }).click()
    await editClock(page)
    await clock(page).fill('10:15')
    await lengthField(page).fill('45m')
    await lengthField(page).press('Tab')
    await dateBox(page).locator('[data-day="2030-04-15"]').click()
    await expect(dateBox(page).getByText('Essa data fica depois do fim da repetição')).toBeVisible()
    await expect(lengthField(page)).toHaveValue('45m', { timeout: 1300 })
    await dateBox(page).locator('[data-day="2030-04-13"]').click()
    await expect.poll(() => saved(page)).toEqual([expect.objectContaining({
      day: '2030-04-13', local: '10:15:00.000', amount: 45
    })])
  } finally {
    await closeApp(h)
  }
})

test('E146: um término digitado e ainda sem Tab vale para o dia clicado', async () => {
  const h = await openSample(sample().task('x', 'Recalcular', {
    due_date: '2030-03-09', due_datetime: '2030-03-09T06:30:00.000Z', due_local_time: '01:30:00.000',
    duration_unit: 'minute', duration_amount: 30
  }), 'pt-BR', 'America/New_York')
  try {
    const { page } = h
    const panel = await openPanel(page, 'Recalcular')
    await panel.getByRole('button', { name: /^Data:/ }).click()
    await editClock(page)
    await timeBox(page).getByRole('combobox', { name: 'Término' }).fill('03:30')
    await dateBox(page).locator('[data-day="2030-03-10"]').click()
    await expect.poll(() => saved(page), { timeout: 1700 }).toEqual([expect.objectContaining({
      day: '2030-03-10', local: '01:30:00.000', amount: 60
    })])
  } finally {
    await closeApp(h)
  }
})

test('E146: trocar só a hora verifica a duração que determinou o término exibido', async () => {
  const h = await openSample(sample().task('x', 'Concluir', {
    due_date: '2030-02-14', due_datetime: '2030-02-14T12:00:00.000Z',
    duration_unit: 'minute', duration_amount: 30
  }))
  try {
    const { page } = h
    const panel = await openPanel(page, 'Concluir')
    await panel.getByRole('button', { name: /^Data:/ }).click()
    await editClock(page)
    await clock(page).fill('10:00')
    await clock(page).press('Tab')
    const end = timeBox(page).getByRole('combobox', { name: 'Término' })
    await expect(end).toHaveValue('10:30')
    const gate = await hold(h, page, IPC.taskUpdate)
    await end.press('Enter')
    await gate.request()
    const input = await gate.input()
    await gate.reply()
    expect(input).toMatchObject({
      dueDatetime: '2030-02-14T13:00:00.000Z', expected: { durationUnit: 'minute', durationAmount: 30 }
    })
    expect(input).not.toHaveProperty('durationAmount')
  } finally {
    await closeApp(h)
  }
})

test('E146: rolar por mais de um ano conserva o dia focado dentro da área dos meses', async () => {
  const h = await openSample(sample().task('x', 'Ciclo', { due_date: '2029-03-12' }))
  try {
    const { page } = h
    const panel = await openPanel(page, 'Ciclo')
    await panel.getByRole('button', { name: /^Data:/ }).click()
    const picker = dateBox(page)
    const months = picker.locator('[data-picker-months]')
    const current = months.locator('[data-day][tabindex="0"]')
    await current.focus()
    for (let i = 0; i < 8; i++) {
      await months.evaluate(el => { el.scrollTop = el.scrollHeight })
      await settle(page)
    }
    await expect(current).toBeFocused({ timeout: 1500 })
    await expect(current).toBeInViewport({ ratio: 1 })
    expect((await current.getAttribute('data-day'))! > '2030-03-12').toBe(true)
    await page.keyboard.press('PageUp')
    await expect(current).toBeFocused()
    await expect(current).toBeInViewport({ ratio: 1 })
    expect((await saved(page))[0].day).toBe('2029-03-12')
  } finally {
    await closeApp(h)
  }
})

test('E146: no domingo o atalho para mais tarde respeita o começo da semana', async () => {
  for (const start of ['monday', 'sunday']) {
    const h = await openSample(sample().setting('startOfWeek', start))
    try {
      const { page } = h
      await page.clock.setFixedTime(new Date('2031-06-22T10:30:00-03:00'))
      await page.evaluate(() => window.dispatchEvent(new Event('focus')))
      const { title } = await newTask(page, 'Estudar hoje')
      const option = dateBox(page).getByRole('button', { name: /^Mais tarde na semana/ })
      if (start === 'monday') {
        await expect(option).toHaveCount(0, { timeout: 1300 })
        expect(await box(dateBox(page))).toEqual([252, 525])
        expect(await box(button(dateBox(page), 'Hora'))).toEqual([226, 32])
      } else {
        await option.click()
        await expect(title).toBeFocused()
        await title.press('Enter')
        await expect.poll(() => saved(page)).toEqual([expect.objectContaining({ day: '2031-06-24' })])
      }
    } finally {
      await closeApp(h)
    }
  }
})
