import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { IPC } from '../src/shared/ipc'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, hold, launchApp, openPanel, runBackupImport } from './helpers'

const button = (root: Page | Locator, name: string) => root.getByRole('button', { name, exact: true })
const datePicker = (page: Page) => page.getByRole('dialog', { name: 'Escolher data', exact: true })
const menu = (page: Page) => page.getByRole('menu', { name: 'Repetir', exact: true })
const custom = (page: Page) => page.getByRole('dialog', { name: 'Repetição personalizada' })
const reminders = (page: Page) => page.getByRole('dialog', { name: 'Lembretes', exact: true })
const alarm = (page: Page) => reminders(page).getByLabel('Data do lembrete', { exact: true }).and(page.locator('input'))
const before = (page: Page) => reminders(page).getByRole('tab', { name: 'Antes da tarefa' })
const add = (page: Page) => button(reminders(page), 'Adicionar lembrete')
const date = (panel: Locator) => panel.getByRole('button', { name: /^Data:/ })
const dimensions = (element: Locator) => element.evaluate((node: HTMLElement) => [node.offsetWidth, node.offsetHeight])
const base = (theme: 'light' | 'dark' = 'light') => new BackupBuilder()
  .setting('language', 'pt-BR').setting('theme', theme).setting('timeFormat', '24').setting('autoReminderMinutes', null)
const appointment = {
  due_date: '2032-02-11', due_datetime: '2032-02-11T13:00:00.000Z', due_local_time: '10:00:00.000'
}

async function open(data = base(), language: 'pt-BR' | 'en' = 'pt-BR', zone = 'America/Sao_Paulo') {
  const profile = createProfile()
  const file = join(profile, 'lembretes.json')
  writeFileSync(file, data.toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile, { language, env: { TZ: zone, READO_LANGUAGE: '' } })
  h.page.setDefaultTimeout(3300)
  return h
}

const state = (page: Page) => page.evaluate(async () => {
  const api = (window as unknown as { rea: DesktopApi }).rea
  const result = await api.bootstrap()
  if (!result.ok) throw new Error(result.error)
  return Promise.all(result.data.tasks.map(async task => {
    const alarms = await api.reminders.list(task.id)
    if (!alarms.ok) throw new Error(alarms.error)
    return {
      id: task.id, name: task.content, due: task.dueDate, at: task.dueDatetime,
      series: task.recurrence, mode: task.recurrenceMode,
      reminders: alarms.data.map(item => ({ at: item.remindAt, minutes: item.relativeMinutes }))
    }
  }))
})

async function quick(page: Page, name: string) {
  await page.keyboard.press('q')
  const dialog = page.getByRole('dialog', { name: 'Adicionar tarefa', exact: true })
  const title = dialog.getByRole('textbox', { name: 'Adicionar tarefa', exact: true })
  await title.fill(name)
  return { dialog, title }
}

async function plus(dialog: Locator, page: Page) {
  await button(dialog, 'Ações da tarefa').click()
  await page.getByRole('menuitem', { name: /^Lembretes/ }).click()
  await expect(reminders(page)).toBeVisible({ timeout: 1460 })
}

async function openList(page: Page) {
  await datePicker(page).getByRole('button').last().click()
  await expect(menu(page)).toBeVisible({ timeout: 1460 })
}

async function personalize(page: Page) {
  await openList(page)
  await menu(page).getByRole('menuitem', { name: 'Personalizar…' }).click()
  await expect(custom(page)).toBeVisible()
}

for (const theme of ['light', 'dark'] as const) {
  test('E147: menu de repetição, medidas e teclado em ' + theme, async () => {
    const h = await open(base(theme))
    try {
      const { page } = h
      await page.setViewportSize({ width: 1440, height: 900 })
      const { dialog, title } = await quick(page, 'Revisar amanhã')
      const action = button(dialog, 'Data')
      await action.click()
      await openList(page)
      const list = menu(page)
      await expect(list).toBeFocused()
      const items = list.getByRole('menuitem')
      await expect(items).toHaveCount(6)
      expect(await dimensions(list)).toEqual([282, 206])
      expect(await dimensions(items.first())).toEqual([268, 32])
      await expect(items.first()).toHaveCSS('font-size', '14px')
      await page.keyboard.press('ArrowDown')
      await expect(items.first()).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(list).toBeHidden()
      await expect(datePicker(page)).toBeHidden()
      await expect(action).toBeFocused()
      await action.click()
      await openList(page)
      await page.keyboard.press('End')
      await expect(items.last()).toBeFocused()
      await page.keyboard.press('Enter')
      const editor = custom(page)
      const first = editor.getByRole('radio').first()
      await expect(first).toBeFocused()
      expect(await dimensions(editor)).toEqual([480, 403])
      expect(Math.round((await editor.boundingBox())!.y)).toBe(117)
      await expect(editor.getByRole('heading')).toHaveCSS('font-size', '16px')
      await expect(editor.getByRole('heading')).toHaveCSS('font-weight', '600')
      await page.setViewportSize({ width: 600, height: 480 })
      await expect.poll(() => dimensions(editor)).toEqual([480, 355])
      await expect(button(editor, 'Salvar')).toBeInViewport({ ratio: 1 })
      const frequency = editor.getByRole('combobox', { name: 'Frequência' })
      await expect(frequency).toHaveText('Dia')
      await frequency.press('Enter')
      const options = editor.getByRole('listbox')
      await expect(options.getByRole('option')).toHaveCount(6)
      await expect(options).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('Escape')
      await expect(frequency).toBeFocused()
      await expect(editor).toBeVisible()
      await button(editor, 'Cancelar').click()
      await expect(action).toBeFocused()
      await action.click()
      await openList(page)
      await list.getByRole('menuitem', { name: /^Todo dia útil/ }).click()
      await expect(title).toBeFocused()
      expect(await state(page)).toEqual([])
      await title.press('Enter')
      await expect.poll(() => state(page)).toEqual([expect.objectContaining({
        name: 'Revisar', series: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', mode: 'due'
      })])
    } finally {
      await closeApp(h)
    }
  })

  test('E147: lembretes no Q sem horário e abas nas duas larguras em ' + theme, async () => {
    const h = await open(base(theme))
    try {
      const { page } = h
      await page.setViewportSize({ width: 1440, height: 900 })
      const { dialog, title } = await quick(page, 'Separar')
      await plus(dialog, page)
      const picker = reminders(page)
      const tabs = picker.getByRole('tablist')
      const at = picker.getByRole('tab', { name: 'Data e hora' })
      await expect(at).toBeFocused()
      await expect(at).toHaveAttribute('aria-selected', 'true')
      expect(await dimensions(picker)).toEqual([284, 292])
      expect(await dimensions(tabs)).toEqual([258, 58])
      await expect(at).toHaveCSS('font-weight', '600')
      await expect(at).toHaveCSS('line-height', '22px')
      await expect(at).toHaveCSS('background-color', theme === 'dark' ? 'rgb(32, 32, 32)' : 'rgb(255, 255, 255)')
      await at.press('ArrowRight')
      await expect(before(page)).toBeFocused()
      await expect(before(page)).toHaveAttribute('aria-selected', 'true')
      await expect(add(page)).toBeDisabled()
      expect(await dimensions(picker)).toEqual([284, 215])
      await page.setViewportSize({ width: 600, height: 480 })
      await before(page).press('ArrowRight')
      await expect(at).toBeFocused()
      await expect(add(page)).toBeInViewport({ ratio: 1 })
      await alarm(page).fill('amanhã 25:83')
      await expect(add(page)).toBeDisabled()
      await expect(alarm(page)).toHaveAttribute('aria-invalid', 'true')
      await alarm(page).fill('2032-02-31T09:07')
      await expect(add(page)).toBeDisabled()
      await alarm(page).fill('2032-02-11T09:07')
      await alarm(page).press('Enter')
      await expect(picker.getByRole('button', { name: 'Remover lembrete' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(button(dialog, 'Ações da tarefa')).toBeFocused()
      expect(await state(page)).toEqual([])
      await title.press('Enter')
      await expect.poll(() => state(page)).toEqual([expect.objectContaining({
        name: 'Separar', due: null, reminders: [{ at: '2032-02-11T12:07:00.000Z', minutes: null }]
      })])
      await page.keyboard.press('Control+z')
      await expect.poll(() => state(page)).toEqual([])
      await page.keyboard.press('Control+Shift+z')
      await expect.poll(async () => (await state(page))[0]?.reminders).toEqual([
        { at: '2032-02-11T12:07:00.000Z', minutes: null }
      ])
    } finally {
      await closeApp(h)
    }
  })
}

test('E147: horário digitado com exclamação pertence à mesma criação e ao mesmo Desfazer', async () => {
  const h = await open()
  try {
    const { page } = h
    const { title, dialog } = await quick(page, 'Entregar amanhã 15h !30ma !12:05')
    await title.press('Enter')
    await expect(dialog).toBeHidden()
    const snapshot = await state(page)
    expect(snapshot).toEqual([expect.objectContaining({
      name: 'Entregar', reminders: [expect.objectContaining({ minutes: null }), expect.objectContaining({ minutes: 30 })]
    })])
    await page.keyboard.press('Control+z')
    await expect.poll(() => state(page), { timeout: 1900 }).toEqual([])
    await page.keyboard.press('Control+Shift+z')
    await expect.poll(() => state(page)).toEqual(snapshot)
  } finally {
    await closeApp(h)
  }
})

test('E147: uma linha colada herda hora e lembrete ou usa sua própria antecedência', async () => {
  const h = await open()
  try {
    const { page } = h
    const { title, dialog } = await quick(page, 'amanhã 10h !30ma')
    await h.app.evaluate(({ clipboard }) => clipboard.writeText('Ler\nRevisar !10ma\nConferir 14h !1ha'))
    await title.press('Control+v')
    await button(page.getByRole('alertdialog'), 'Uma por linha').click()
    await expect(dialog).toBeHidden()
    const snapshot = await state(page)
    expect(snapshot.map(task => [task.name, task.reminders.map(item => item.minutes)])).toEqual([
      ['Ler', [30]], ['Revisar', [10]], ['Conferir', [60]]
    ])
    expect(snapshot[0].at).toEqual(snapshot[1].at)
    expect(snapshot[2].at).not.toEqual(snapshot[1].at)
    await page.keyboard.press('Control+z')
    await expect.poll(() => state(page)).toEqual([])
    await page.keyboard.press('Control+Shift+z')
    await expect.poll(() => state(page)).toEqual(snapshot)
  } finally {
    await closeApp(h)
  }
})

test('E147: o lembrete da barra espera pela tarefa e uma hora removida não perde a antecedência', async () => {
  const h = await open(base().setting('quickAddBar', ['date', 'reminders']))
  try {
    const { page } = h
    const { dialog, title } = await quick(page, 'Aula')
    const dateAction = button(dialog, 'Data')
    const alarmAction = button(dialog, 'Lembretes')
    await dateAction.click()
    const field = datePicker(page).getByLabel('Digite a data')
    await field.fill('amanhã 12h')
    await field.press('Enter')
    await alarmAction.click()
    await expect(before(page)).toBeVisible({ timeout: 1300 })
    await before(page).click()
    const control = reminders(page).getByRole('combobox', { name: 'Antecedência' })
    await expect(control).toHaveText('30 min antes')
    await control.click()
    await reminders(page).getByRole('option', { name: '1 hora antes', exact: true }).click()
    await add(page).click()
    await page.keyboard.press('Escape')
    await expect(alarmAction).toBeFocused()
    await expect(title).toHaveJSProperty('textContent', 'Aula')
    await button(dialog, 'Remover data').click()
    await title.press('Enter')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText(/Dê uma hora/)).toBeVisible()
    expect(await state(page)).toEqual([])
    await dateAction.click()
    await field.fill('amanhã 13h')
    await field.press('Enter')
    await title.press('Enter')
    await expect.poll(async () => (await state(page))[0]?.reminders).toEqual([
      { at: expect.stringContaining('T15:00:00.000Z'), minutes: 60 }
    ])
  } finally {
    await closeApp(h)
  }
})

test('E147: lembrete escolhido antes de escrever, descarte, limpeza e mudança do dia', async () => {
  const h = await open()
  try {
    const { page } = h
    await page.clock.setFixedTime(new Date('2031-06-18T22:51:00-03:00'))
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    const { title, dialog } = await quick(page, '')
    await plus(dialog, page)
    await alarm(page).click()
    const options = reminders(page).getByRole('listbox')
    expect(await dimensions(options)).toEqual([270, 250])
    await expect(options.getByRole('option')).toHaveCount(50)
    await expect(options.getByRole('option').first()).toHaveText('23:00')
    await expect(options.getByRole('option').last()).toHaveText('22:30')
    await options.getByRole('option', { name: '00:30', exact: true }).click()
    await add(page).click()
    await expect(button(reminders(page), 'Remover lembrete')).toBeVisible()
    await page.keyboard.press('Escape')
    await title.press('Escape')
    await button(page.getByRole('alertdialog'), 'Cancelar').click()
    await title.fill('Plantão')
    await title.press('Enter')
    await expect.poll(() => state(page)).toEqual([expect.objectContaining({
      name: 'Plantão', reminders: [{ at: '2031-06-19T03:30:00.000Z', minutes: null }]
    })])
    await page.keyboard.press('q')
    await title.fill('Outro')
    await expect(dialog.getByText(/00:30/)).toHaveCount(0)
    await plus(dialog, page)
    await expect(button(reminders(page), 'Remover lembrete')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E147: alternar entre tarefa e conclusão mantém a série até a confirmação', async () => {
  const h = await open(base().task('x', 'Equipe', appointment))
  try {
    const { page } = h
    const panel = await openPanel(page, 'Equipe')
    const initial = await state(page)
    await date(panel).click()
    await personalize(page)
    const editor = custom(page)
    await editor.getByRole('radio', { name: 'Data de conclusão' }).check()
    const interval = editor.getByRole('spinbutton', { name: 'A cada' })
    await interval.fill('0')
    await expect(button(editor, 'Salvar')).toBeDisabled()
    await interval.fill('2')
    const unit = editor.getByRole('combobox', { name: 'Frequência' })
    await unit.click()
    await editor.getByRole('option', { name: 'Semana', exact: true }).click()
    const days = editor.getByRole('group', { name: 'Dias da semana' })
    await expect(button(days, 'quarta-feira')).toHaveAttribute('aria-pressed', 'true')
    await button(days, 'segunda-feira').click()
    const count = editor.locator('input[type=number]').last()
    await count.fill('1000')
    await expect(button(editor, 'Salvar')).toBeDisabled()
    await count.fill('3')
    await expect(editor.getByText(/Próximas/)).toBeVisible()
    expect(await state(page)).toEqual(initial)
    await button(editor, 'Salvar').click()
    await expect(editor).toBeHidden()
    await expect.poll(() => state(page)).toEqual([{ ...initial[0],
      series: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=3', mode: 'completion'
    }])
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+z')
    await expect.poll(() => state(page)).toEqual(initial)
  } finally {
    await closeApp(h)
  }
})

test('E147: o editor avisa sobre um limite exato, preserva a regra e permite remover', async () => {
  const h = await open(base().task('x', 'Frequência', {
    ...appointment, recurrence: 'FREQ=HOURLY;UNTIL=20320212T120000Z', is_recurring: 1
  }))
  try {
    const { page } = h
    const panel = await openPanel(page, 'Frequência')
    const original = await state(page)
    await date(panel).click()
    await personalize(page)
    await expect(custom(page)).toContainText('UNTIL=20320212T120000Z')
    await expect(button(custom(page), 'Salvar')).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(date(panel)).toBeFocused()
    expect(await state(page)).toEqual(original)
    await date(panel).click()
    await openList(page)
    await menu(page).getByRole('menuitem', { name: 'Não repetir' }).click()
    await expect.poll(() => state(page)).toEqual([{ ...original[0], series: null }])
  } finally {
    await closeApp(h)
  }
})


test('E147: atalho na linha, Esc em duas camadas e atualização da hora ao reabrir', async () => {
  const h = await open(base().task('x', 'Foco', appointment))
  try {
    const { page } = h
    const row = page.locator('[data-task-id="x"] [data-row-focus]').first()
    await row.press('!')
    const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
    const action = button(panel, 'Lembretes')
    await expect(reminders(page).getByRole('tab').first()).toBeFocused({ timeout: 1550 })
    await page.keyboard.press('Tab')
    await expect(alarm(page)).toBeFocused()
    await expect(alarm(page)).toHaveValue('2032-02-11T10:00')
    await alarm(page).fill('2034-01-01T21:16')
    await page.keyboard.press('Escape')
    await expect(action).toBeFocused()
    await action.click()
    await expect(alarm(page)).toHaveValue('2032-02-11T10:00')
    await before(page).click()
    await page.keyboard.press('Tab')
    const field = reminders(page).getByRole('combobox', { name: 'Antecedência' })
    await expect(field).toBeFocused()
    await field.press('ArrowDown')
    await page.keyboard.press('Escape')
    await expect(field).toBeFocused()
    await expect(reminders(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(action).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await expect(row).toBeFocused()
    expect((await state(page))[0]?.reminders).toEqual([])
  } finally {
    await closeApp(h)
  }
})

test('E147: conflito ao editar a série mantém a escolha e bloqueia o segundo envio', async () => {
  const h = await open(base().task('x', 'Conflito', appointment))
  try {
    const { page } = h
    const panel = await openPanel(page, 'Conflito')
    await date(panel).click()
    await personalize(page)
    const gate = await hold(h, page, IPC.taskUpdate)
    const editor = custom(page)
    const field = editor.getByRole('spinbutton', { name: 'A cada' })
    await field.fill('3')
    await button(editor, 'Salvar').click()
    await gate.request()
    await expect(button(editor, 'Salvar')).toBeDisabled()
    await page.keyboard.press('Enter')
    expect(await gate.count()).toBe(1)
    const input = await gate.input() as Parameters<DesktopApi['tasks']['update']>[0]
    expect(input).toMatchObject({
      id: 'x', recurrence: 'FREQ=DAILY;INTERVAL=3',
      expected: { dueDate: appointment.due_date, dueDatetime: appointment.due_datetime, recurrence: null }
    })
    await gate.release()
    const reply = await page.evaluate(async change => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const other = await api.tasks.update({ id: 'x', recurrence: 'FREQ=MONTHLY' })
      if (!other.ok) throw new Error(other.error)
      return api.tasks.update(change)
    }, input)
    expect(reply).toMatchObject({ ok: false, code: 'task.editConflict' })
    await gate.reply(reply)
    await expect(button(editor, 'Salvar')).toBeEnabled()
    await expect(field).toHaveValue('3')
    await expect(button(editor, 'Salvar')).toBeFocused({ timeout: 1300 })
    await page.keyboard.press('Escape')
    await expect(date(panel)).toBeFocused()
    expect((await state(page))[0]?.series).toBe('FREQ=MONTHLY')
  } finally {
    await closeApp(h)
  }
})

test('E147: resposta atrasada do lembrete não se mistura com outra tarefa', async () => {
  const h = await open(base().task('x', 'Primeira', appointment).task('y', 'Segunda'))
  try {
    const { page } = h
    const panel = await openPanel(page, 'Primeira')
    await button(panel, 'Lembretes').click()
    const gate = await hold(h, page, IPC.remindersCreate)
    await alarm(page).fill('2032-02-11T09:07')
    await add(page).click()
    await gate.request()
    await page.keyboard.press('Enter')
    expect(await gate.count()).toBe(1)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    const other = await openPanel(page, 'Segunda')
    await gate.release()
    const reply = await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.reminders.create({
      taskId: 'x', remindAt: '2032-02-11T12:07:00.000Z'
    }))
    expect(reply.ok).toBe(true)
    await gate.reply(reply)
    await button(other, 'Lembretes').click()
    await expect(button(other, 'Remover lembrete')).toHaveCount(0)
    await before(page).click()
    await expect(add(page)).toBeDisabled()
    const saved = await state(page)
    expect(saved.find(task => task.id === 'x')?.reminders).toHaveLength(1)
    expect(saved.find(task => task.id === 'y')?.reminders).toEqual([])
  } finally {
    await closeApp(h)
  }
})

test('E147: inglês, relógio de 12 horas e série por hora no Q', async () => {
  const h = await open(new BackupBuilder().setting('language', 'en').setting('timeFormat', '12')
    .setting('quickAddBar', ['date', 'reminders']), 'en')
  try {
    const { page } = h
    await page.keyboard.press('q')
    const title = page.getByRole('textbox', { name: 'Add task', exact: true })
    await title.fill('Study')
    await button(page, 'Date').click()
    await button(page, 'Repeat').click()
    await page.getByRole('menuitem', { name: 'Customize…' }).click({ timeout: 1300 })
    const editor = page.getByRole('dialog', { name: 'Custom recurrence' })
    const unit = editor.getByRole('combobox', { name: 'Frequency' })
    await unit.press('Enter')
    await page.keyboard.press('End')
    await page.keyboard.press('Enter')
    await expect(unit).toHaveText('Hour')
    await editor.getByRole('spinbutton').first().fill('3')
    await button(editor, 'Save').click()
    await button(page, 'Reminders').click()
    const date = page.getByRole('combobox', { name: 'Reminder date' })
    await date.fill('tomorrow 2:15 pm')
    await date.press('Enter')
    await expect(button(page, 'Remove reminder')).toBeVisible()
    await page.keyboard.press('Escape')
    await title.press('Enter')
    await expect.poll(() => state(page)).toEqual([expect.objectContaining({
      series: 'FREQ=HOURLY;INTERVAL=3',
      reminders: [{ minutes: null, at: expect.stringContaining('T17:15:00.000Z') }]
    })])
  } finally {
    await closeApp(h)
  }
})

test('E147: alterar a hora em outra janela protege o lembrete relativo e mantém a aba', async () => {
  const h = await open(base().task('x', 'Agenda', appointment))
  try {
    const { page } = h
    const panel = await openPanel(page, 'Agenda')
    await button(panel, 'Lembretes').click()
    await before(page).click()
    await page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const saved = await api.tasks.update({ id: 'x', dueDatetime: '2032-02-11T14:00:00.000Z' })
      if (!saved.ok) throw new Error(saved.error)
    })
    await add(page).click()
    await expect(page.getByText(/mudou durante a edição/).first()).toBeVisible({ timeout: 1550 })
    await expect(before(page)).toHaveAttribute('aria-selected', 'true')
    const saved = (await state(page))[0]
    expect(saved.at).toBe('2032-02-11T14:00:00.000Z')
    expect(saved.reminders).toEqual([])
  } finally {
    await closeApp(h)
  }
})

test('E147: colagem com uma linha incompatível mantém o rascunho inteiro', async () => {
  const h = await open()
  try {
    const { page } = h
    const { title, dialog } = await quick(page, 'Rever amanhã 10h !30ma')
    await h.app.evaluate(({ clipboard }) => clipboard.writeText('Fatura\nContrato hoje'))
    await title.press('Control+v')
    const confirm = page.getByRole('alertdialog')
    await button(confirm, 'Uma por linha').click()
    await expect(confirm).toBeHidden()
    await expect(page.getByText(/Dê uma hora/).first()).toBeVisible({ timeout: 1550 })
    await expect(dialog).toBeVisible()
    await expect(title).toHaveJSProperty('textContent', 'Rever amanhã 10h !30ma')
    expect(await state(page)).toEqual([])
  } finally {
    await closeApp(h)
  }
})

test('E147: dois dias úteis seguem a mesma série no formulário e no texto', async () => {
  const h = await open(base().task('x', 'Conferência', { due_date: '2032-02-09' }))
  try {
    const { page } = h
    const panel = await openPanel(page, 'Conferência')
    await date(panel).click()
    await personalize(page)
    const editor = custom(page)
    const unit = editor.getByRole('combobox', { name: 'Frequência' })
    await unit.click()
    await editor.getByRole('option', { name: 'Dia de semana' }).click()
    await editor.getByRole('spinbutton', { name: 'A cada' }).fill('2')
    await expect(editor).toContainText('09/02 · 11/02 · 13/02', { timeout: 1300 })
    await button(editor, 'Salvar').click()
    await expect.poll(async () => (await state(page))[0].series).toBe('FREQ=DAILY;INTERVAL=2;BYDAY=MO,TU,WE,TH,FR')
    await date(panel).click()
    await personalize(page)
    await expect(unit).toHaveText('Dia de semana')
    await expect(editor.getByRole('spinbutton', { name: 'A cada' })).toHaveValue('2')
  } finally {
    await closeApp(h)
  }
})

test('E147: o dia 31 é mantido ao personalizar e salvar a mesma série não grava nada', async () => {
  const h = await open(base().task('x', 'Balanço', {
    due_date: '2032-03-31', due_string: 'todo mês', recurrence: 'FREQ=MONTHLY', is_recurring: 1
  }))
  try {
    const { page } = h
    const panel = await openPanel(page, 'Balanço')
    await date(panel).click()
    await personalize(page)
    const editor = custom(page)
    const gate = await hold(h, page, IPC.taskUpdate)
    await expect(editor.getByRole('radio', { name: /mesmo dia/ })).toHaveAccessibleName(/dia 31/, { timeout: 1400 })
    await button(editor, 'Salvar').click()
    await expect(editor).toBeHidden({ timeout: 1500 })
    expect(await gate.count()).toBe(0)
    await expect(date(panel)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E147: a hora de um lembrete no título segue o dia de cada linha', async () => {
  const h = await open()
  try {
    const { page } = h
    const { title, dialog } = await quick(page, '!30ma !09:15')
    await h.app.evaluate(({ clipboard }) => clipboard.writeText('Ler hoje 10h\nEscrever amanhã 14h'))
    await title.press('Control+v')
    await button(page.getByRole('alertdialog'), 'Uma por linha').click()
    await expect(dialog).toBeHidden()
    const tasks = await state(page)
    expect(tasks).toHaveLength(2)
    expect(tasks[0].due).not.toBe(tasks[1].due)
    for (const task of tasks) {
      expect(task.reminders).toEqual([
        { at: task.due + 'T12:15:00.000Z', minutes: null }, expect.objectContaining({ minutes: 30 })
      ])
    }
  } finally {
    await closeApp(h)
  }
})

test('E147: a mesma antecedência no título e no painel resulta em um só lembrete', async () => {
  const h = await open()
  try {
    const { page } = h
    const { dialog, title } = await quick(page, 'Aula amanhã 10h !30ma')
    await plus(dialog, page)
    await before(page).click()
    await expect(add(page)).toBeDisabled({ timeout: 1400 })
    await page.keyboard.press('Escape')
    await title.press('Enter')
    await expect(dialog).toBeHidden()
    expect((await state(page))[0].reminders).toEqual([expect.objectContaining({ minutes: 30 })])
  } finally {
    await closeApp(h)
  }
})

test('E147: o envio lento mantém o campo bloqueado e devolve o foco ao terminar', async () => {
  const h = await open(base().task('x', 'Viagem', appointment))
  try {
    const { page } = h
    const panel = await openPanel(page, 'Viagem')
    await button(panel, 'Lembretes').click()
    const gate = await hold(h, page, IPC.remindersCreate)
    const input = alarm(page)
    await input.fill('2032-02-11T09:07')
    await input.press('Enter')
    await gate.request()
    await expect(input).toBeDisabled({ timeout: 1300 })
    await gate.reply()
    await expect(input).toBeFocused()
    await expect(input).toHaveValue('2032-02-11T09:07')
    expect((await state(page))[0].reminders).toEqual([])
  } finally {
    await closeApp(h)
  }
})

test('E147: ao trocar a base de uma série longa importada, os limites permanecem', async () => {
  const h = await open(base().task('x', 'Revisão', {
    due_date: '2032-03-31', recurrence: 'FREQ=DAILY;INTERVAL=100;COUNT=1000', is_recurring: 1
  }))
  try {
    const { page } = h
    const panel = await openPanel(page, 'Revisão')
    await date(panel).click()
    await personalize(page)
    const editor = custom(page)
    await editor.getByRole('radio', { name: 'Data de conclusão' }).check()
    await expect(button(editor, 'Salvar')).toBeEnabled({ timeout: 1400 })
    await button(editor, 'Salvar').click()
    await expect.poll(async () => (await state(page))[0]).toMatchObject({
      series: 'FREQ=DAILY;INTERVAL=100;COUNT=1000', mode: 'completion'
    })
  } finally {
    await closeApp(h)
  }
})

test('E147: a segunda hora repetida do relógio é mantida no lembrete padrão', async () => {
  const instant = '2030-11-03T06:30:00.000Z'
  const h = await open(base().task('x', 'Inverno', {
    due_date: instant.slice(0, 10), due_datetime: instant, due_local_time: '01:30:00.000'
  }), 'pt-BR', 'America/New_York')
  try {
    const { page } = h
    const panel = await openPanel(page, 'Inverno')
    await button(panel, 'Lembretes').click()
    await expect(alarm(page)).toHaveValue('2030-11-03T01:30')
    await add(page).click()
    await expect.poll(async () => (await state(page))[0]?.reminders, { timeout: 1450 }).toEqual([
      { at: instant, minutes: null }
    ])
  } finally {
    await closeApp(h)
  }
})

test('E147: a lista de horários omite os minutos inexistentes na virada do relógio', async () => {
  const h = await open(base().task('x', 'Verão', { due_date: '2030-03-10' }), 'pt-BR', 'America/New_York')
  try {
    const { page } = h
    const panel = await openPanel(page, 'Verão')
    await button(panel, 'Lembretes').click()
    await alarm(page).click()
    const times = await reminders(page).getByRole('option').allTextContents()
    // The two half-hour slots inside the gap cannot be chosen on this day.
    expect(times).toHaveLength(48)
    expect(times.filter(value => value.startsWith('02:'))).toEqual([])
    expect(new Set(times).size).toBe(times.length)
  } finally {
    await closeApp(h)
  }
})

test('E147: o ordinal mensal concorda com sábado e segunda-feira', async () => {
  const h = await open(base().task('x', 'Rodízio', { due_date: '2032-03-31' }))
  try {
    const { page } = h
    const panel = await openPanel(page, 'Rodízio')
    await date(panel).click()
    await personalize(page)
    const editor = custom(page)
    await editor.getByRole('combobox', { name: 'Frequência' }).click()
    await editor.getByRole('option', { name: 'Mês', exact: true }).click()
    await editor.getByRole('radio', { name: 'Na ocorrência do mês' }).check()
    const day = editor.getByLabel('Dia da semana', { exact: true })
    const selected = editor.getByLabel('Qual', { exact: true }).locator('option:checked')
    await day.selectOption('SA')
    await expect(selected).toHaveText('primeiro', { timeout: 1100 })
    await expect(editor).toContainText('no primeiro sábado')
    await day.selectOption('MO')
    await expect(selected).toHaveText('primeira')
    await expect(editor).toContainText('na primeira segunda-feira')
  } finally {
    await closeApp(h)
  }
})

test('E147: a inclusão confirmada permanece protegida enquanto a lista de lembretes recarrega', async () => {
  const h = await open(base().task('x', 'Aula', appointment))
  try {
    const { page } = h
    const panel = await openPanel(page, 'Aula')
    await button(panel, 'Lembretes').click()
    await before(page).click()
    const gate = await hold(h, page, IPC.remindersList)
    await add(page).click()
    await expect.poll(() => gate.count()).toBeGreaterThan(0)
    await expect(before(page)).toBeEnabled()
    await expect(add(page)).toBeDisabled({ timeout: 1400 })
    await gate.release()
    const reply = await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.reminders.list('x'))
    await gate.reply(reply)
    await expect(button(panel, 'Remover lembrete')).toHaveCount(1)
    await expect(add(page)).toBeDisabled()
    expect((await state(page))[0]?.reminders).toEqual([expect.objectContaining({ minutes: 30 })])
    await page.keyboard.press('Escape')
    await button(panel, 'Remover lembrete').click()
    await expect(button(panel, 'Remover lembrete')).toHaveCount(0)
    await button(panel, 'Lembretes').click()
    await before(page).click()
    await expect(add(page)).toBeEnabled()
  } finally {
    await closeApp(h)
  }
})

test('E147: colar com outras datas não reinicia o tempo de um lembrete em 15 minutos', async () => {
  const h = await open()
  try {
    const { page } = h
    const initial = new Date('2031-06-18T13:20:00-03:00')
    await page.clock.setFixedTime(initial)
    const { title, dialog } = await quick(page, 'Rever !15m')
    await h.app.evaluate(({ clipboard }) => clipboard.writeText('Ler\nEscrever amanhã 10h'))
    await title.press('Control+v')
    const confirm = page.getByRole('alertdialog')
    await expect(confirm).toBeVisible()
    await page.clock.setFixedTime(new Date(initial.getTime() + 120_000))
    await button(confirm, 'Uma por linha').click()
    await expect(dialog).toBeHidden()
    expect((await state(page)).map(task => task.reminders[0]?.at)).toEqual([
      '2031-06-18T16:35:00.000Z', '2031-06-18T16:35:00.000Z'
    ])
  } finally {
    await closeApp(h)
  }
})

test('E147: o relógio dos novos lembretes é o da colagem, mesmo no Q aberto há meia hora', async () => {
  const h = await open()
  try {
    const { page } = h
    const initial = new Date('2031-06-18T13:20:00-03:00')
    await page.clock.setFixedTime(initial)
    const { title, dialog } = await quick(page, '')
    await page.clock.setFixedTime(new Date(initial.getTime() + 30 * 60_000))
    await h.app.evaluate(({ clipboard }) => clipboard.writeText('Ler !15m\nEscrever !15m'))
    await title.press('Control+v')
    const confirm = page.getByRole('alertdialog')
    await expect(confirm).toBeVisible()
    await page.clock.setFixedTime(new Date(initial.getTime() + 35 * 60_000))
    await button(confirm, 'Uma por linha').click()
    await expect(dialog).toBeHidden()
    expect((await state(page)).map(task => task.reminders[0]?.at)).toEqual([
      '2031-06-18T17:05:00.000Z', '2031-06-18T17:05:00.000Z'
    ])
  } finally {
    await closeApp(h)
  }
})
