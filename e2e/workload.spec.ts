import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { IPC } from '../src/shared/ipc'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import {
  closeApp, createProfile, dayInAppZone, hold, launchApp, runBackupImport, setLayout, todayInAppZone
} from './helpers'

function block(time: string, duration: number | null, date = todayInAppZone()) {
  return {
    due_date: date, due_datetime: date + 'T' + time + ':00-03:00', due_local_time: time + ':00.000',
    duration_amount: duration, duration_unit: duration === null ? null : 'minute'
  }
}

async function start(data: BackupBuilder, language: 'pt-BR' | 'en' = 'pt-BR') {
  const profile = createProfile()
  const file = join(profile, 'carga.json')
  writeFileSync(file, data.setting('language', language).setting('timeFormat', '24').toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile, { language })
  await h.page.getByRole('complementary').getByRole('button', { name: language === 'en' ? /^Today/ : /^Hoje/ }).click()
  return h
}

const summary = (page: Page) => page.getByRole('button', { name: /^(Carga do dia|Day workload)/ })
const dialog = (page: Page) => page.getByRole('dialog', { name: /^(Carga do dia|Day workload)/ })
const conflicts = (page: Page) => dialog(page).getByRole('list', { name: /^(Conflitos|Conflicts)/ })
const snapshot = (page: Page) => page.evaluate(async () => {
  const api = (window as unknown as { rea: DesktopApi }).rea
  const response = await api.bootstrap()
  const history = await api.history.status()
  if (!response.ok || !history.ok) throw new Error('Falha ao conferir a base')
  return { tasks: response.data.tasks, history: history.data }
})

test('E161: a tarefa 201 muda a carga antes de mostrar mais', async () => {
  const data = new BackupBuilder()
  for (let i = 1; i <= 201; i++) {
    data.task('c' + i, 'Planejar ' + i, {
      ...block(i === 201 ? '09:05' : '09:00', i === 201 ? 10 : null),
      day_order: i, child_order: i, priority: i === 1 ? 1 : 2
    })
  }
  const h = await start(data)
  try {
    const { app, page } = h
    const hidden = page.locator('[data-task-id="c201"]')
    await expect(page.locator('[data-group="today"] [data-task-id]')).toHaveCount(200)
    await expect(hidden).toHaveCount(0)
    await expect(summary(page)).toHaveAccessibleName(/· 10m .*· 0m .*· 10m /)

    const created = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await created
    await expect(other.getByRole('main')).toBeVisible()
    const change = await other.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.tasks.update({
      id: 'c1', durationAmount: 10, durationUnit: 'minute'
    }))
    expect(change.ok).toBe(true)
    await page.bringToFront()
    await expect(summary(page)).toHaveAccessibleName(/· 20m .*· 5m .*· 15m /)
    await expect(hidden).toHaveCount(0)
    const before = await snapshot(page)
    await summary(page).press('Enter')
    await expect(dialog(page)).toBeVisible()
    const list = conflicts(page)
    await expect(list.getByRole('button')).toHaveCount(2)
    await expect(list.getByText('Planejar 1', { exact: true })).toBeVisible()
    await expect(list.getByText('Planejar 201', { exact: true })).toBeVisible()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await expect(list.getByRole('button').first()).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(list.getByRole('button').last()).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(summary(page)).toBeFocused()
    expect(await snapshot(page)).toEqual(before)
    await expect(hidden).toHaveCount(0)

    const display = page.getByRole('button', { name: /^Mostrar(: \d+)?$/ })
    await display.click()
    const options = page.getByRole('dialog', { name: 'Opções de visão' })
    await options.getByRole('combobox', { name: 'Prioridade', exact: true }).click()
    await options.getByRole('option', { name: 'Prioridade 1' }).click()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(summary(page)).toHaveAccessibleName(/· 10m .*· 0m .*· 10m /)
    await expect(page.locator('[data-group="today"] [data-task-id]')).toHaveCount(1)
    await display.click()
    await options.getByRole('button', { name: 'Redefinir tudo' }).click()
    await page.keyboard.press('Escape')
    await expect(summary(page)).toHaveAccessibleName(/· 20m .*· 5m .*· 15m /)

    const moved = await other.evaluate(dueDate => (window as unknown as { rea: DesktopApi }).rea.tasks.update({
      id: 'c201', dueDate
    }), dayInAppZone(1))
    expect(moved.ok).toBe(true)
    await expect(summary(page)).toHaveAccessibleName(/· 10m .*· 0m .*· 10m /)
    await page.keyboard.press('Control+z')
    await expect(summary(page)).toHaveAccessibleName(/· 20m .*· 5m .*· 15m /)
    // The list expands the page when rows return after a filter or undo.
    await expect(hidden).toBeVisible()
    expect((await snapshot(page)).tasks.map(t => [t.id, t.dueDate, t.dueDatetime, t.dayOrder]))
      .toEqual(before.tasks.map(t => [t.id, t.dueDate, t.dueDatetime, t.dayOrder]))
  } finally {
    await closeApp(h)
  }
})

test('E161: Lista, Painel, Tabela e Calendário mostram os mesmos minutos e conservam a ordem independente de Hoje', async () => {
  const h = await start(new BackupBuilder()
    .task('a', 'Primeira da ordem', { ...block('10:00', 20), day_order: 1, child_order: 8 })
    .task('b', 'Segunda da ordem', { ...block('09:55', 10), day_order: 2, child_order: 1 })
    .task('c', 'Sem hora', { due_date: todayInAppZone(), duration_amount: 15, duration_unit: 'minute', day_order: 3 })
    .task('d', 'Atrasada', { ...block('09:55', 10, dayInAppZone(-1)) })
    .task('e', 'Concluída', { ...block('10:00', 10), is_completed: 1, completed_at: new Date().toISOString() }))
  try {
    const { page } = h
    const initial = await snapshot(page)
    const order = () => page.locator('[data-group="today"] [data-task-id]').evaluateAll(rows => rows.map(row => row.getAttribute('data-task-id')))
    await expect.poll(order).toEqual(['a', 'b', 'c'])
    for (const layout of ['Painel', 'Tabela', 'Calendário', 'Lista'] as const) {
      await setLayout(page, layout)
      const marker = {
        Painel: '[data-board]', Tabela: '[data-table-task]', Calendário: '[data-calendar-scroll] [data-day]',
        Lista: '[data-group="today"] [data-task-id]'
      }[layout]
      await expect(page.locator(marker).first()).toBeVisible()
      await expect(summary(page)).toHaveAccessibleName(/· 45m .*· 5m .*· 25m /)
      await summary(page).click()
      const details = dialog(page)
      await expect(details.getByRole('definition')).toHaveText(['45m', '25m', '5m', '3', '1', '0', '1'])
      await expect(conflicts(page).getByRole('listitem')).toHaveCount(2)
      await page.keyboard.press('Escape')
      await expect(summary(page)).toBeFocused()
    }
    await expect.poll(order).toEqual(['a', 'b', 'c'])
    expect((await snapshot(page)).tasks).toEqual(initial.tasks)
  } finally {
    await closeApp(h)
  }
})

test('E161: Em breve acompanha o dia escolhido, inclusive com continuação e uma projeção passiva', async () => {
  const today = todayInAppZone()
  const next = dayInAppZone(1)
  const h = await start(new BackupBuilder()
    .task('antes', 'Começou ontem', block('23:50', 20, dayInAppZone(-1)))
    .task('hoje', 'Receber a equipe', block('00:05', 10))
    .task('amanhã', 'Conferir o roteiro', block('00:02', 25, next))
    .task('diária', 'Plantão diário', { ...block('00:00', 5, dayInAppZone(-1)), is_recurring: 1, recurrence: 'FREQ=DAILY;COUNT=2' }))
  try {
    const { page } = h
    await page.getByRole('complementary').getByRole('button', { name: /^Em breve/ }).click()
    await expect(summary(page)).toHaveAccessibleName(/· 20m .*· 5m .*· 15m /)
    const week = page.locator('[data-upcoming-bar]')
    await page.getByRole('button', { name: 'Próxima semana', exact: true }).click()
    await expect(week.locator('[data-week-day="' + dayInAppZone(7) + '"]')).toBeVisible()
    await expect(summary(page)).toHaveAttribute('data-workload', today)
    await page.getByRole('button', { name: 'Semana anterior', exact: true }).click()
    const target = week.locator('[data-week-day="' + next + '"]')
    if (!await target.count()) await page.getByRole('button', { name: 'Próxima semana', exact: true }).click()
    await target.press('Enter')
    await expect(summary(page)).toHaveAttribute('data-workload', next)
    await expect(summary(page)).toHaveAccessibleName(/· 25m .*· 0m .*· 25m /)
    await setLayout(page, 'Calendário')
    await page.getByRole('button', { name: /^Mostrar(: \d+)?$/ }).click()
    await page.getByRole('dialog', { name: 'Opções de visão' }).getByRole('radio', { name: '3 dias' }).click()
    await page.keyboard.press('Escape')
    const cells = page.getByRole('grid').locator('[data-day]')
    await expect(cells).toHaveCount(3)
    await cells.first().focus()
    await expect(summary(page)).toHaveAttribute('data-workload', today)
    await expect(summary(page)).toHaveAccessibleName(/· 20m .*· 5m .*· 15m /)
    await page.getByRole('checkbox', { name: 'Ocorrências futuras' }).check()
    await expect(summary(page)).toHaveAccessibleName(/· 25m .*· 10m .*· 15m /)
    const before = await snapshot(page)
    await summary(page).press('Space')
    const list = conflicts(page)
    await expect(list.getByRole('listitem')).toHaveCount(3)
    const passive = list.getByRole('listitem').filter({ hasText: 'Plantão diário' })
    await expect(passive).toContainText('somente leitura')
    await expect(passive.getByRole('button')).toHaveCount(0)
    await expect(list.getByRole('button', { name: /Começou ontem/ })).toContainText('Início em')
    await list.getByRole('button', { name: /Receber a equipe/ }).press('Enter')
    const detail = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
    await expect(detail).toBeVisible()
    await expect(dialog(page)).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(detail).toBeHidden()
    await expect(summary(page)).toBeFocused({ timeout: 1800 })
    expect(await snapshot(page)).toEqual(before)
    await cells.first().press('ArrowRight')
    await expect(summary(page)).toHaveAttribute('data-workload', next)
    await expect(summary(page)).toHaveAccessibleName(/· 25m .*· 0m .*· 25m /)
  } finally {
    await closeApp(h)
  }
})

for (const language of ['pt-BR', 'en'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test('E161: carga por teclado, título e conflitos em 600 × 480, ' + language + ' ' + theme, async () => {
      const en = language === 'en'
      const h = await start(new BackupBuilder().setting('theme', theme).setting('extraControls', true)
        .task('a', 'A'.repeat(150), block('09:00', 40))
        .task('b', 'B'.repeat(150), block('09:20', 30))
        .task('c', 'C', { due_date: todayInAppZone(), duration_amount: 2, duration_unit: 'day' })
        .task('d', 'D', { due_date: todayInAppZone() }), language)
      try {
        const { page } = h
        await page.setViewportSize({ width: 600, height: 480 })
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
        const title = page.getByRole('main').getByRole('heading', { name: en ? 'Today' : 'Hoje', exact: true })
        await expect(title).toBeInViewport({ ratio: 1 })
        expect(await title.evaluate(el => el.clientWidth >= el.scrollWidth)).toBe(true)
        const trigger = summary(page)
        await expect(trigger).toHaveCount(1)
        await expect(trigger).toHaveAccessibleName(en ? /1h10m estimated · 20m overlapping · 50m scheduled/ : /1h10m de previsão · 20m em conflito · 50m de tempo ocupado/)
        await expect(trigger).toBeInViewport({ ratio: 1 })
        await trigger.press('Enter')
        const details = dialog(page)
        await expect(details.getByRole('button', { name: en ? 'Close' : 'Fechar', exact: true })).toBeFocused()
        await expect(details.getByRole('definition')).toHaveText(['1h10m', '50m', '20m', '4', '2', '1', en ? '1 task · 2d' : '1 tarefa · 2d'])
        await expect(details).toBeInViewport({ ratio: 1 })
        const area = details.getByRole('region')
        expect(await area.evaluate(el => el.clientWidth >= el.scrollWidth)).toBe(true)
        await page.mouse.move(0, 0)
        const { violations } = await new AxeBuilder({ page }).setLegacyMode(true)
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
        expect(violations.filter(v => v.impact === 'critical' || v.impact === 'serious')
          .map(v => [v.id, v.nodes.map(node => node.target)])).toEqual([])
        await page.keyboard.press('Shift+Tab')
        const last = conflicts(page).getByRole('button').last()
        await expect(last).toBeFocused()
        await expect(last).toBeInViewport({ ratio: 1 })
        await page.keyboard.press('Escape')
        await expect(trigger).toBeFocused()
      } finally {
        await closeApp(h)
      }
    })
  }
}

for (const count of [21, 22, 41]) {
  test('E161: foco passa aos novos blocos ao paginar ' + count + ' conflitos', async () => {
    const data = new BackupBuilder()
    for (let i = 0; i < (count === 22 ? 20 : count - 1); i++) {
      data.task(String(i), 'Item ' + i, { ...block('09:00', 30), child_order: i + 1, day_order: i + 1 })
    }
    if (count === 22) data.task('second', 'Segundo plantão', {
      ...block('09:10', 5, dayInAppZone(-1)), is_recurring: 1, recurrence: 'FREQ=DAILY'
    })
    data.task('repeat', 'Plantão do dia', {
      ...block('09:05', 5, dayInAppZone(-1)), is_recurring: 1, recurrence: 'FREQ=DAILY'
    })
    const h = await start(data)
    try {
      const { page } = h
      await setLayout(page, 'Calendário')
      await page.getByRole('checkbox', { name: 'Ocorrências futuras' }).check()
      await summary(page).press('Enter')
      const list = conflicts(page)
      await expect(list.getByRole('listitem')).toHaveCount(20)
      const more = dialog(page).getByRole('button', { name: /^Mostrar mais/ })
      await page.keyboard.press('Shift+Tab')
      await expect(more).toBeFocused()
      await page.keyboard.press('Enter')
      if (count === 41) {
        await expect(list.getByRole('button').nth(20)).toBeFocused({ timeout: 1700 })
        await more.press('Enter')
      }
      await expect(list.getByRole('listitem')).toHaveCount(count)
      const item = list.getByRole('listitem').filter({ hasText: 'Plantão do dia' })
      await expect(item).toBeFocused({ timeout: 1700 })
      await expect(more).toHaveCount(0)
      await page.keyboard.press('Tab')
      await expect(dialog(page).getByRole('button', { name: 'Fechar' })).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(summary(page)).toBeFocused()
    } finally {
      await closeApp(h)
    }
  })
}

test('E161: se outra janela desfaz o conflito, o foco continua no resumo aberto', async () => {
  const h = await start(new BackupBuilder()
    .task('a', 'Uma tarefa', block('09:00', 20))
    .task('b', 'Outra tarefa', block('09:15', 10)))
  try {
    const { page, app } = h
    const created = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await created
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    await summary(page).press('Enter')
    const first = conflicts(page).getByRole('button').first()
    await first.focus()
    await expect(first).toBeFocused()
    const result = await other.evaluate(dueDate => (window as unknown as { rea: DesktopApi }).rea.tasks.update({
      id: 'a', dueDate
    }), dayInAppZone(1))
    expect(result.ok).toBe(true)
    await expect(conflicts(page)).toHaveCount(0)
    await expect(dialog(page).getByRole('definition')).toHaveText(['10m', '10m', '0m', '1', '0', '0'])
    await expect(dialog(page).getByRole('button', { name: 'Fechar' })).toBeFocused({ timeout: 1700 })
    await page.keyboard.press('Escape')
    await expect(summary(page)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E161: trocar de modo em Em breve acompanha o dia mostrado em cada tela', async () => {
  const h = await start(new BackupBuilder()
    .task('a', 'Hoje de manhã', block('09:00', 50))
    .task('b', 'Amanhã cedo', block('09:30', 15, dayInAppZone(1)))
    .task('c', 'Depois de amanhã', block('08:30', 30, dayInAppZone(2))))
  try {
    const { page } = h
    await page.getByRole('complementary').getByRole('button', { name: /^Em breve/ }).click()
    const key = (offset: number) => page.locator('[data-week-day="' + dayInAppZone(offset) + '"]')
    await key(0).press('ArrowRight')
    await expect(summary(page)).toHaveAttribute('data-workload', dayInAppZone(1))
    await expect(summary(page)).toHaveAccessibleName(/· 15m .*· 0m .*· 15m /)
    const today = page.getByRole('gridcell').and(page.locator('[data-day="' + dayInAppZone(0) + '"]'))
    // A failed save keeps the list and the day the person was reading.
    const gate = await hold(h, page, IPC.settingsUpdate)
    await setLayout(page, 'Calendário')
    await gate.request()
    await gate.reply()
    await expect(page.getByText('Resposta de demonstração')).toBeVisible()
    await expect(key(1)).toHaveAttribute('data-selected', 'true')
    await expect(today).toHaveCount(0)
    await expect(summary(page)).toHaveAttribute('data-workload', dayInAppZone(1))

    await setLayout(page, 'Calendário')
    await expect(today).toBeVisible()
    await expect(summary(page)).toHaveAttribute('data-workload', dayInAppZone(0))
    await today.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await expect(summary(page)).toHaveAccessibleName(/· 30m .*· 0m .*· 30m /)
    for (const mode of ['Tabela', 'Painel', 'Lista'] as const) {
      await setLayout(page, mode)
      await expect(summary(page)).toHaveAttribute('data-workload', dayInAppZone(0), { timeout: 1800 })
      await expect(summary(page)).toHaveAccessibleName(/· 50m .*· 0m .*· 50m /)
    }
    await expect(key(0)).toHaveAttribute('data-selected', 'true')
    await expect(page.locator('[data-group="today"]')).toBeInViewport()
  } finally {
    await closeApp(h)
  }
})

test('E161: horários distinguem segundos e a meia-noite do dia seguinte', async () => {
  const second = (clock: string) => ({
    ...block('09:00', 10),
    due_datetime: todayInAppZone() + 'T' + clock + '-03:00', due_local_time: clock + '.000'
  })
  const h = await start(new BackupBuilder()
    .task('a', 'Antes', second('09:00:18'))
    .task('b', 'Depois', second('09:10:07'))
    .task('c', 'Noturna', block('23:45', 40))
    .task('d', 'Última', block('23:50', 5)))
  try {
    const { page } = h
    await summary(page).press('Enter')
    const list = conflicts(page)
    await expect(dialog(page).getByRole('definition').nth(2)).toHaveText('5m 11s')
    await expect(list.getByText('09:00:18–09:10:18')).toBeVisible({ timeout: 1800 })
    await expect(list.getByText('09:10:07–09:20:07')).toBeVisible()
    await expect(list.getByRole('button', { name: /Noturna/ })).toContainText('23:45–00:00 do dia seguinte')
  } finally {
    await closeApp(h)
  }
})
for (const language of ['pt-BR', 'en'] as const) {
  for (const overlap of [false, true]) {
    test('E161: o nome acessível inclui a previsão visível em tela larga, ' + language + (overlap ? ' com conflito' : ' sem conflito'), async () => {
      const h = await start(new BackupBuilder()
        .task('a', 'Planejar', block('09:00', 10))
        .task('b', 'Revisar', block(overlap ? '09:05' : '09:10', 10)), language)
      try {
        const { page } = h
        await page.setViewportSize({ width: 1440, height: 900 })
        const trigger = summary(page)
        await expect(trigger).toBeVisible()
        const visible = (await trigger.innerText()).trim().replace(/\s+/g, ' ')
        const expected = language === 'pt-BR' ? '20m de previsão' : '20m estimated'
        const alert = language === 'pt-BR' ? ' · 5m em conflito' : ' · 5m overlapping'
        expect(visible).toBe(overlap ? expected + alert : expected)
        await page.mouse.move(0, 0)
        const { violations } = await new AxeBuilder({ page }).setLegacyMode(true)
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
        expect(violations.filter(v => v.impact === 'critical' || v.impact === 'serious')
          .map(v => [v.id, v.nodes.map(node => node.target)])).toEqual([])
        expect(await trigger.getAttribute('aria-label')).toContain(visible)
      } finally {
        await closeApp(h)
      }
    })
  }
}
