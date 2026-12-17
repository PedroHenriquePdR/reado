import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { IPC } from '../src/shared/ipc'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, hold, launchApp, runBackupImport, todayInAppZone } from './helpers'

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Opções de visão' })
const display = (page: Page) => page.getByRole('button', { name: /^Mostrar(: \d+)?$/ })
const button = (box: Locator, name: string) => box.getByRole('button', { name, exact: true })
const radio = (box: Locator, name: string) => box.getByRole('radio', { name, exact: true })
const combo = (box: Locator, name: string) => box.getByRole('combobox', { name, exact: true })
const option = (box: Locator, name: string) => box.getByRole('option', { name, exact: true })
const base = (theme: 'light' | 'dark' = 'light', language: 'pt-BR' | 'en' = 'pt-BR') => new BackupBuilder()
  .setting('language', language).setting('theme', theme)
  .label('l', 'Saúde').label('m', 'Viagem')
  .task('a', 'Zebra', { priority: 2 }).taskLabel('a', 'l')
  .task('b', 'Arara', { priority: 1 }).taskLabel('b', 'm')
  .task('c', 'Onça', { priority: 4 })

async function open(data = base(), language: 'pt-BR' | 'en' = 'pt-BR') {
  const profile = createProfile()
  const file = join(profile, 'mostrar.json')
  writeFileSync(file, data.toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile, { language, env: { READO_LANGUAGE: '' } })
  h.page.setDefaultTimeout(2800)
  await h.page.setViewportSize({ width: 1440, height: 900 })
  await h.page.keyboard.press('Shift+v')
  const box = dialog(h.page)
  await expect(language === 'en' ? h.page.getByRole('dialog', { name: 'View options' }) : box).toBeVisible()
  return { ...h, box }
}

async function state(page: Page) {
  return page.evaluate(async () => {
    const api = (window as unknown as { rea: DesktopApi }).rea
    const result = await api.bootstrap()
    if (!result.ok) throw new Error(result.error)
    return result.data.settings.viewOptions
  })
}

const rect = (item: Locator) => item.evaluate(node => {
  const { x, y, width, height } = node.getBoundingClientRect()
  return [x, y, width, height].map(Math.round)
})

async function inside(page: Page, layer: Locator, field: Locator) {
  const viewport = page.viewportSize()!
  await expect.poll(async () => {
    const [x, y, w, h] = await rect(layer)
    const [, fy, , fh] = await rect(field)
    return x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= viewport.width && y + h <= viewport.height &&
      (y + h <= fy || y >= fy + fh)
  }).toBe(true)
}

for (const theme of ['light', 'dark'] as const) {
  test('E148: quatro modos em uma linha e oito campos alinhados em ' + theme, async () => {
    const h = await open(base(theme).setting('viewOptions', { inbox: { sortBy: 'name' } }))
    try {
      const { page, box } = h
      await expect.poll(() => rect(box)).toEqual([1130, 44, 302, 504])
      await expect(box).toHaveCSS('background-color', theme === 'dark' ? 'rgb(31, 31, 31)' : 'rgb(255, 255, 255)')
      await expect(box).toHaveCSS('border-radius', '12px')
      const layout = box.getByRole('radiogroup')
      expect(await rect(layout)).toEqual([1141, 79, 280, 58])
      const modes = layout.getByRole('radio')
      await expect(modes).toHaveText(['Lista', 'Painel', 'Calendário', 'Tabela'])
      for (const item of await modes.all()) {
        const [, y, width, height] = await rect(item)
        expect([y, height]).toEqual([81, 54])
        expect(width).toBeGreaterThanOrEqual(60)
        expect((await rect(item.locator('svg'))).slice(2)).toEqual([24, 24])
        await expect(item).toHaveCSS('line-height', '12px')
      }
      expect(await rect(box.getByRole('switch'))).toEqual([1389, 148, 32, 18])
      for (const [index, name] of ['Agrupar', 'Classificar', 'Direção', 'Data', 'Prazo', 'Adição', 'Prioridade', 'Etiqueta'].entries()) {
        const y = index < 3 ? 212 + index * 32 : 338 + (index - 3) * 32
        expect(await rect(combo(box, name))).toEqual([1261, y, 160, 28])
      }
      expect(await rect(button(box, 'Redefinir tudo'))).toEqual([1137, 509, 288, 32])
      await page.setViewportSize({ width: 600, height: 480 })
      await expect.poll(() => rect(box)).toEqual([290, 44, 302, 430])
      expect(await box.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0)
      expect(await rect(combo(box, 'Agrupar'))).toEqual([406, 212, 160, 28])
      await combo(box, 'Agrupar').click()
      await inside(page, box.getByRole('listbox'), combo(box, 'Agrupar'))
      await page.keyboard.press('End')
      const last = box.getByRole('option').last()
      await expect(last).toBeInViewport({ ratio: 0.95 })
    } finally {
      await closeApp(h)
    }
  })
}

test('E148: foco inicial, setas no layout, Tab e retorno ao modo marcado', async () => {
  const h = await open(base().setting('viewOptions', { inbox: { layout: 'table' } }))
  try {
    const { page, box } = h
    const help = button(box, 'Atalhos de teclado')
    await expect(help).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(radio(box, 'Tabela')).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(radio(box, 'Lista')).toBeChecked()
    await expect(radio(box, 'Lista')).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(radio(box, 'Tabela')).toBeChecked()
    await expect(page.locator('[data-table-task]')).toHaveCount(3)
    await page.keyboard.press('Home')
    await expect(radio(box, 'Lista')).toBeChecked()
    await page.keyboard.press('End')
    await expect(radio(box, 'Tabela')).toBeChecked()
    await page.keyboard.press('Tab')
    await expect(box.getByRole('switch')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(display(page)).toBeFocused()
    await display(page).click()
    await help.click()
    await expect(box).toBeHidden()
    await expect(page.getByRole('dialog', { name: 'Atalhos de teclado' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(display(page)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E148: explorar sem gravar, cancelar, escolher por letra e aplicar a direção', async () => {
  const h = await open()
  try {
    const { page, box } = h
    const sort = combo(box, 'Classificar')
    const list = box.getByRole('listbox')
    await sort.press('ArrowDown')
    await expect(list).toBeVisible()
    const [x, y] = await rect(sort)
    expect(await rect(list)).toEqual([x + 1, y + 31, 158, 236])
    await page.keyboard.press('End')
    await expect(option(box, 'Manual')).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Escape')
    await expect(list).toBeHidden()
    await expect(sort).toBeFocused()
    await expect(display(page)).toHaveText('Mostrar')
    expect((await state(page)).inbox).toBeUndefined()
    await sort.press('n')
    await page.keyboard.press('Enter')
    await expect(sort).toHaveText('Nome')
    await expect(sort).toBeFocused()
    const rows = page.locator('[data-task-id] [data-row-focus]')
    await expect(rows).toContainText(['Arara', 'Onça', 'Zebra'])
    const direction = combo(box, 'Direção')
    await direction.click()
    expect((await rect(list)).slice(2)).toEqual([158, 76])
    await option(box, 'Decrescente').click()
    await expect(rows).toContainText(['Zebra', 'Onça', 'Arara'])
    await expect(display(page)).toHaveText('Mostrar: 1')
    await sort.click()
    await page.keyboard.press('Tab')
    await expect(list).toBeHidden()
    await expect(direction).toBeFocused()
    await direction.click()
    await page.mouse.click(396, 127)
    await expect(box).toBeHidden()
    await expect.poll(async () => (await state(page)).inbox).toMatchObject({ sortBy: 'name', sortDirection: 'desc' })
  } finally {
    await closeApp(h)
  }
})

test('E148: escolher várias prioridades, recolher filtros e desfazer após reabrir', async () => {
  const h = await open()
  try {
    const { page, box } = h
    const field = combo(box, 'Prioridade')
    await field.press('Enter')
    const list = box.getByRole('listbox', { name: 'Prioridade' })
    await expect(list).toHaveAttribute('aria-multiselectable', 'true')
    expect((await rect(list.locator('..'))).slice(2)).toEqual([158, 140])
    await page.keyboard.press('Space')
    await expect(option(list, 'Prioridade 1')).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(option(list, 'Prioridade 2')).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Escape')
    await expect(field).toBeFocused()
    await expect(field).toHaveText('P1, P2')
    await expect(box.getByRole('button', { name: /^Filtro/ })).toContainText('1')
    const rows = page.locator('[data-task-id] [data-row-focus]')
    await expect(rows).toContainText(['Zebra', 'Arara'])
    await box.getByRole('button', { name: /^Filtro/ }).click()
    await expect(field).toBeHidden()
    await page.keyboard.press('Escape')
    await display(page).click()
    await button(box, 'Redefinir tudo').click()
    await expect(rows).toHaveCount(3)
    await page.keyboard.press('Escape')
    await page.getByRole('status').filter({ hasText: 'Opções de visão redefinidas' })
      .getByRole('button', { name: 'Desfazer' }).click()
    await expect(rows).toContainText(['Zebra', 'Arara'])
    expect((await state(page)).inbox.filterBy.priorities).toEqual([1, 2])
  } finally {
    await closeApp(h)
  }
})

test('E148: buscar etiqueta sem acento, aplicar, limpar a pesquisa e combinar critérios', async () => {
  const h = await open()
  try {
    const { page, box } = h
    const field = combo(box, 'Etiqueta')
    const search = box.getByPlaceholder('Digite uma etiqueta')
    await field.click()
    await expect(search).toBeFocused()
    const list = box.getByRole('listbox', { name: 'Etiqueta' })
    expect((await rect(list.locator('..'))).slice(2)).toEqual([256, 127])
    await search.fill('saude')
    await expect(list.getByRole('option')).toHaveText(['Saúde'])
    await search.press('Enter')
    await expect(field).toHaveText('Saúde')
    await search.fill('inexistente')
    await expect(list.getByRole('option')).toHaveCount(0)
    await expect(box.getByRole('status')).toHaveText('Nenhuma etiqueta encontrada')
    await search.press('Enter')
    await search.press('Escape')
    await expect(field).toBeFocused()
    await field.click()
    await expect(search).toHaveValue('')
    await expect(option(list, 'Saúde')).toHaveAttribute('aria-selected', 'true')
    await option(list, 'Viagem').click()
    await expect(field).toHaveText('Saúde, Viagem')
    await page.keyboard.press('Tab')
    await expect(search).toBeHidden()
    await expect(button(box, 'Redefinir tudo')).toBeFocused()
    await combo(box, 'Prioridade').click()
    await option(box, 'Prioridade 2').click()
    await page.keyboard.press('Escape')
    await expect(display(page)).toHaveText('Mostrar: 2')
    await expect(page.locator('[data-task-id] [data-row-focus]')).toContainText(['Zebra'])
    expect((await state(page)).inbox.filterBy).toEqual({ labelIds: ['l', 'm'], priorities: [2] })
  } finally {
    await closeApp(h)
  }
})

for (const error of [false, true]) {
  test('E148: segunda seleção durante a gravação da primeira' + (error ? ' recusada' : ' aceita'), async () => {
    const h = await open()
    try {
      const { page, box } = h
      const gate = await hold(h, page, IPC.settingsUpdate)
      await combo(box, 'Prioridade').click()
      await option(box, 'Prioridade 2').click()
      await gate.request()
      const input = await gate.input() as Parameters<DesktopApi['settings']['update']>[0]
      expect(input.patch.viewOptions?.inbox.filterBy.priorities).toEqual([2])
      await option(box, 'Prioridade 1').click()
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
      await expect(box).toBeHidden()
      expect(await gate.count()).toBe(1)
      await gate.release()
      if (error) await gate.reply()
      else {
        const result = await page.evaluate(patch =>
          (window as unknown as { rea: DesktopApi }).rea.settings.update(patch), input)
        expect(result.ok).toBe(true)
        await gate.reply(result)
      }
      const expected = error ? [1] : [2, 1]
      await expect.poll(async () => (await state(page)).inbox?.filterBy.priorities).toEqual(expected)
      await display(page).click()
      await expect(combo(box, 'Prioridade')).toHaveText(error ? 'P1' : 'P2, P1')
      if (error) await expect(page.getByText('Resposta de demonstração')).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

test('E148: a última tecla no projeto prevalece mesmo com a primeira gravação pendente', async () => {
  const h = await open(base().project('p', 'Oficina').task('d', 'Revisar', { project_id: 'p' }))
  try {
    const { page, box } = h
    await page.keyboard.press('Escape')
    await page.getByRole('complementary').getByRole('button', { name: /^Oficina/ }).first().click()
    await display(page).click()
    const gate = await hold(h, page, IPC.settingsUpdate)
    await radio(box, 'Painel').click()
    await gate.request()
    const change = await gate.input() as Parameters<DesktopApi['settings']['update']>[0]
    expect(change.viewEdit).toMatchObject({ key: 'project:p', project: { from: 'list', to: 'board' } })
    await radio(box, 'Lista').click()
    await page.keyboard.press('Escape')
    await gate.release()
    const saved = await page.evaluate(item =>
      (window as unknown as { rea: DesktopApi }).rea.settings.update(item), change)
    expect(saved.ok).toBe(true)
    const layout = () => page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      if (!result.ok) throw new Error(result.error)
      return result.data.projects.find(p => p.id === 'p')?.viewStyle
    })
    expect(await layout()).toBe('board')
    await gate.reply(saved)
    await expect.poll(layout).toBe('list')
    await expect(page.locator('[data-task-id="d"]')).toBeVisible()
    await expect(display(page)).toHaveText('Mostrar')
  } finally {
    await closeApp(h)
  }
})

test('E148: calendário aplica o filtro do projeto também às tarefas sem data', async () => {
  const fields = { project_id: 'p', due_date: todayInAppZone() }
  const h = await open(base().project('p', 'Oficina', { view_style: 'calendar' })
    .setting('viewOptions', { 'project:p': { filterBy: { priorities: [2] } } })
    .task('d', 'Revisar', { ...fields, priority: 2 })
    .task('e', 'Entregar', { ...fields, priority: 1 })
    .task('f', 'Montar', { project_id: 'p', priority: 2 })
    .task('g', 'Criar', { project_id: 'p', priority: 1 }))
  try {
    const { page } = h
    await page.keyboard.press('Escape')
    await page.getByRole('complementary').getByRole('button', { name: /^Oficina/ }).first().click()
    const task = (id: string) => page.locator('[data-calendar-task="' + id + '"]')
    await expect(task('d')).toBeVisible()
    await expect(task('e')).toHaveCount(0)
    await expect(task('f')).toBeVisible()
    await expect(task('g')).toHaveCount(0)
    await display(page).click()
    await combo(h.box, 'Prioridade').click()
    await option(h.box, 'Prioridade 2').click()
    await expect(task('e')).toBeVisible()
    await expect(task('g')).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E148: o filtro não descarta uma edição local recusada', async () => {
  const h = await open()
  try {
    const { page, box } = h
    await page.keyboard.press('Escape')
    await page.locator('[data-task-id="a"] [data-row-focus]').press('Control+e')
    const title = page.getByRole('form', { name: 'Editar tarefa' }).getByRole('textbox', { name: 'Conteúdo da tarefa' })
    await title.fill('Texto intacto')
    await display(page).click()
    await radio(box, 'Lista').click()
    await expect(box).toBeVisible({ timeout: 1500 })
    await combo(box, 'Agrupar').click()
    await page.keyboard.press('Enter')
    await expect(box).toBeVisible({ timeout: 1500 })
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    await combo(box, 'Data').click()
    const days = box.getByRole('listbox', { name: 'Data' })
    await expect(days).toBeVisible()
    await option(days, 'Hoje').click()
    await button(page.getByRole('alertdialog'), 'Cancelar').click()
    await expect(box).toBeHidden()
    expect(await title.evaluate(el => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
      ? el.value : (el as HTMLElement).innerText)).toBe('Texto intacto')
    expect((await state(page)).inbox).toBeUndefined()
    await expect(display(page)).toHaveText('Mostrar')
  } finally {
    await closeApp(h)
  }
})

test('E148: desfazer o reset de uma Tabela antiga conserva a outra visão e o histórico', async () => {
  const h = await open(base().project('p', 'Oficina', { view_style: 'board' })
    .task('d', 'Cor', { project_id: 'p', priority: 2 }).taskLabel('d', 'l')
    .setting('viewOptions', {
      inbox: { sortBy: 'priority', filterBy: { labelIds: ['l'] } },
      'project:p': { layout: 'table', groupBy: 'priority', filterBy: { labelIds: ['m', 'l'] } }
    }))
  try {
    const { page, box } = h
    await page.keyboard.press('Escape')
    const history = () => page.evaluate(async () => (window as unknown as { rea: DesktopApi }).rea.history.status())
    const previous = await state(page)
    const before = await history()
    expect(before.ok).toBe(true)
    await page.getByRole('complementary').getByRole('button', { name: /^Oficina/ }).first().click()
    await expect(page.locator('[data-table-task="d"]')).toBeVisible()
    await display(page).click()
    await button(box, 'Redefinir tudo').click()
    await expect(page.locator('[data-task-id="d"]')).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByRole('status').filter({ hasText: 'Opções de visão redefinidas' })
      .getByRole('button', { name: 'Desfazer' }).click()
    await expect(page.locator('[data-table-task="d"]')).toBeVisible()
    await expect.poll(async () => (await state(page))['project:p']?.filterBy.labelIds).toEqual(['m', 'l'])
    expect((await state(page)).inbox).toEqual(previous.inbox)
    expect(await history()).toEqual(before)
    await display(page).click()
    await expect(combo(box, 'Etiqueta')).toHaveText('Viagem, Saúde')
    await expect(radio(box, 'Tabela')).toBeChecked()
  } finally {
    await closeApp(h)
  }
})

test('E148: muitas etiquetas, limite da seleção, rolagem e retorno ao campo na janela curta', async () => {
  const ids = Array.from({ length: 101 }, (_, i) => 'x' + i)
  const data = base('dark').setting('viewOptions', { inbox: { filterBy: { labelIds: ids.slice(0, 100) } } })
  ids.forEach((id, i) => data.label(id, 'Escolha ' + String(i).padStart(3, '0')))
  const h = await open(data)
  try {
    const { page, box } = h
    await page.setViewportSize({ width: 600, height: 480 })
    const field = combo(box, 'Etiqueta')
    await field.click()
    const search = box.getByPlaceholder('Digite uma etiqueta')
    const list = box.getByRole('listbox', { name: 'Etiqueta' })
    await inside(page, list.locator('..'), field)
    await search.press('End')
    const last = option(list, 'Escolha 100')
    await expect(last).toBeInViewport({ ratio: 0.95 })
    await expect(last).toHaveAttribute('aria-disabled', 'true')
    await search.press('Enter')
    expect((await state(page)).inbox.filterBy.labelIds).toEqual(ids.slice(0, 100))
    await search.press('ArrowUp')
    await search.press('Enter')
    await expect(last).not.toHaveAttribute('aria-disabled', 'true')
    await search.press('ArrowDown')
    await search.press('Enter')
    await expect.poll(async () => (await state(page)).inbox.filterBy.labelIds).toEqual([...ids.slice(0, 99), ids[100]])
    await expect(last).toHaveAttribute('aria-selected', 'true')
    await expect(last).toBeInViewport({ ratio: 0.95, timeout: 1500 })
    await page.setViewportSize({ width: 760, height: 550 })
    await inside(page, list.locator('..'), field)
    await search.press('Escape')
    await expect(field).toBeFocused()
    await expect(box).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E148: o menu traduzido preserva o agrupamento e os atalhos locais', async () => {
  const h = await open(base('light', 'en'), 'en')
  try {
    const { page } = h
    const box = page.getByRole('dialog', { name: 'View options' })
    await expect(radio(box, 'List')).toBeChecked()
    await combo(box, 'Group by').click()
    await option(box, 'Priority').click()
    await expect(combo(box, 'Group by')).toHaveText('Priority')
    await expect(page.locator('[data-group="priority:1"]')).toContainText('Arara')
    await combo(box, 'Added').click()
    await option(box, 'Last 7 days').click()
    await expect.poll(async () => (await state(page)).inbox).toMatchObject({ groupBy: 'priority', filterBy: { created: 'last7' } })
    await expect(page.locator('[data-task-id]')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E148: recusa da limpeza do filtro preserva o projeto e não oferece um falso Desfazer', async () => {
  const h = await open(base().project('p', 'Oficina', { view_style: 'board' })
    .task('d', 'Oficina aberta', { project_id: 'p', priority: 2 })
    .setting('viewOptions', { 'project:p': { filterBy: { priorities: [2] } } }))
  try {
    const { page, box } = h
    await page.keyboard.press('Escape')
    await page.getByRole('complementary').getByRole('button', { name: /^Oficina/ }).first().click()
    const layout = () => page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      if (!result.ok) throw new Error(result.error)
      return result.data.projects.find(item => item.id === 'p')?.viewStyle
    })
    const gate = await hold(h, page, IPC.settingsUpdate)
    await display(page).click()
    await button(box, 'Redefinir tudo').click()
    await gate.request()
    expect(await layout()).toBe('board')
    await gate.reply()
    await expect(page.getByText('Resposta de demonstração')).toBeVisible()
    expect(await layout()).toBe('board')
    await expect(page.getByText('Opções de visão redefinidas')).toBeHidden()
    await expect(page.locator('[data-board]')).toBeVisible()
    expect((await state(page))['project:p'].filterBy.priorities).toEqual([2])
    await expect(display(page)).toHaveText('Mostrar: 2')
  } finally {
    await closeApp(h)
  }
})

test('E148: duas visões alteradas antes da resposta conservam as duas escolhas', async () => {
  const h = await open()
  try {
    const { page, box } = h
    const gate = await hold(h, page, IPC.settingsUpdate)
    await box.getByRole('switch').click()
    await gate.request()
    const change = await gate.input() as Parameters<DesktopApi['settings']['update']>[0]
    expect(change.patch.viewOptions?.inbox.showCompleted).toBe(true)
    await page.keyboard.press('Escape')
    await page.getByRole('navigation').getByRole('button', { name: /^Hoje/ }).first().click()
    await display(page).click()
    await box.getByRole('switch').click()
    await page.keyboard.press('Escape')
    expect(await gate.count()).toBe(1)
    await gate.release()
    const response = await page.evaluate(patch =>
      (window as unknown as { rea: DesktopApi }).rea.settings.update(patch), change)
    expect(response.ok).toBe(true)
    await gate.reply(response)
    await expect.poll(() => state(page)).toMatchObject({
      inbox: { showCompleted: true }, today: { showCompleted: true }
    })
    await expect(display(page)).toHaveText('Mostrar: 1')
  } finally {
    await closeApp(h)
  }
})

test('E148: uma janela com aviso em espera preserva a outra visão e outro filtro da mesma tela', async () => {
  const h = await open()
  try {
    const { page, box, app } = h
    const pending = app.waitForEvent('window')
    await page.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.desktop.openWindow('today')
      if (!result.ok) throw new Error(result.error)
    })
    const other = await pending
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    const stale = await page.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.bootstrap())
    const gate = await hold(h, page, IPC.bootstrap)
    await other.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const fields = { groupBy: 'default', sortDirection: 'asc', sortBy: 'manual', showCompleted: false } as const
      const response = await api.settings.update({ patch: { viewOptions: {
        today: { ...fields, filterBy: {}, sortBy: 'priority' },
        inbox: { ...fields, filterBy: { priorities: [2] } }
      } } })
      if (!response.ok) throw new Error(response.error)
    })
    await gate.request()
    await gate.release()
    await box.getByRole('switch').click()
    await expect.poll(async () => (await state(other)).inbox?.showCompleted).toBe(true)
    await gate.reply(stale)
    expect(await state(other)).toMatchObject({
      today: { sortBy: 'priority' }, inbox: { showCompleted: true, filterBy: { priorities: [2] } }
    })
    await expect(display(page)).toHaveText('Mostrar: 2')
  } finally {
    await closeApp(h)
  }
})

test('E148: dois Enter na Tabela avançam duas vezes antes da resposta', async () => {
  const h = await open(base().setting('viewOptions', { inbox: { layout: 'table' } }))
  try {
    const { page } = h
    await page.keyboard.press('Escape')
    const heading = page.getByRole('columnheader').first()
    const key = heading.getByRole('button')
    const gate = await hold(h, page, IPC.settingsUpdate)
    await key.press('Enter')
    await gate.request()
    const input = await gate.input() as Parameters<DesktopApi['settings']['update']>[0]
    await key.press('Enter')
    expect(await gate.count()).toBe(1)
    await gate.release()
    const saved = await page.evaluate(patch => (window as unknown as { rea: DesktopApi }).rea.settings.update(patch), input)
    expect(saved.ok).toBe(true)
    await gate.reply(saved)
    await expect(heading).toHaveAttribute('aria-sort', 'descending')
    expect((await state(page)).inbox).toMatchObject({ sortBy: 'name', sortDirection: 'desc' })
  } finally {
    await closeApp(h)
  }
})

test('E148: o foco de Redefinir volta ao modo ativo e Tab continua no diálogo', async () => {
  const h = await open(base().setting('viewOptions', { inbox: { showCompleted: true } }))
  try {
    const { page, box } = h
    await button(box, 'Redefinir tudo').press('Enter')
    await expect(button(box, 'Redefinir tudo')).toHaveCount(0)
    await expect(radio(box, 'Lista')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(box.getByRole('switch')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(display(page)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E148: o campo Etiqueta continua visível após encolher a tela e fechar a busca', async () => {
  const h = await open(base().setting('viewOptions', { inbox: { sortBy: 'name' } }))
  try {
    const { page, box } = h
    const field = combo(box, 'Etiqueta')
    await field.click()
    await page.setViewportSize({ width: 600, height: 480 })
    await box.evaluate(el => { el.scrollTop = 0 })
    await page.keyboard.press('Escape')
    await expect(field).toBeFocused()
    await expect(field).toBeInViewport({ ratio: 0.95, timeout: 1700 })
  } finally {
    await closeApp(h)
  }
})

test('E148: retirar etiquetas indisponíveis libera o limite sem redefinir a ordenação', async () => {
  const labelIds = Array.from({ length: 100 }, (_, i) => 'antiga-' + i)
  const h = await open(base().setting('viewOptions', { inbox: { sortBy: 'name', filterBy: { labelIds } } }))
  try {
    const { page, box } = h
    await combo(box, 'Etiqueta').click()
    await option(box, 'Remover etiquetas indisponíveis').click({ timeout: 2000 })
    const current = option(box, 'Saúde')
    await expect(current).toBeEnabled()
    await current.click()
    await expect.poll(async () => (await state(page)).inbox.filterBy.labelIds).toEqual(['l'])
    expect((await state(page)).inbox.sortBy).toBe('name')
  } finally {
    await closeApp(h)
  }
})

test('E148: sair para Concluídas e voltar antes da resposta mantém a fila', async () => {
  const h = await open()
  try {
    const { page, box } = h
    const gate = await hold(h, page, IPC.settingsUpdate)
    await box.getByRole('switch').click()
    await gate.request()
    const change = await gate.input() as Parameters<DesktopApi['settings']['update']>[0]
    await page.keyboard.press('Escape')
    await page.keyboard.press('g')
    await page.keyboard.press('c')
    await expect(page.getByRole('main').getByRole('heading', { name: 'Concluídas' })).toBeVisible()
    await page.getByRole('navigation').getByRole('button', { name: /^Entrada/ }).first().click()
    await display(page).click()
    await box.getByRole('switch').click()
    await page.keyboard.press('Escape')
    expect(await gate.count()).toBe(1)
    await gate.release()
    const saved = await page.evaluate(patch => (window as unknown as { rea: DesktopApi }).rea.settings.update(patch), change)
    expect(saved.ok).toBe(true)
    expect((await state(page)).inbox?.showCompleted).toBe(true)
    await gate.reply(saved)
    await expect.poll(async () => (await state(page)).inbox).toBeUndefined()
  } finally {
    await closeApp(h)
  }
})

test('E148: o rascunho iniciado durante a gravação sobrevive à mudança de modo', async () => {
  const h = await open()
  try {
    const { page, box } = h
    const gate = await hold(h, page, IPC.settingsUpdate)
    await radio(box, 'Tabela').click()
    await gate.request()
    const input = await gate.input() as Parameters<DesktopApi['settings']['update']>[0]
    await page.keyboard.press('Escape')
    await page.keyboard.press('a')
    const title = page.getByRole('textbox', { name: 'Nova tarefa' })
    await title.fill('Preservar até enviar')
    await gate.release()
    const saved = await page.evaluate(patch => (window as unknown as { rea: DesktopApi }).rea.settings.update(patch), input)
    expect(saved.ok).toBe(true)
    await gate.reply(saved)
    await expect.poll(async () => (await state(page)).inbox?.layout).toBe('table')
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    await expect(title).toBeFocused({ timeout: 2000 })
    await expect(title).toHaveText('Preservar até enviar')
    await title.press('Enter')
    await expect(page.getByRole('main').getByText('Preservar até enviar', { exact: true })).toBeVisible()
    if (await title.isVisible()) await title.press('Escape')
    await expect(page.locator('[data-table-task="a"]')).toBeVisible()
    await expect(page.locator('[data-table-task]').filter({ hasText: 'Preservar até enviar' })).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

test('E148: a redefinição recusada não pode substituir o modo salvo por outra janela', async () => {
  const h = await open(base().project('p', 'Oficina', { view_style: 'board' })
    .setting('viewOptions', { 'project:p': { sortBy: 'name' } }))
  try {
    const { page, app, box } = h
    await page.keyboard.press('Escape')
    await page.getByRole('complementary').getByRole('button', { name: /^Oficina/ }).first().click()
    const opening = app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opening
    await expect(other.getByRole('main')).toBeVisible()
    await page.bringToFront()
    const layout = () => other.evaluate(async () => {
      const r = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
      if (!r.ok) throw new Error(r.error)
      return r.data.projects.find(project => project.id === 'p')?.viewStyle
    })
    const save = await hold(h, page, IPC.settingsUpdate)
    await display(page).click()
    await button(box, 'Redefinir tudo').click()
    await save.request()
    const gate = await hold(h, page, IPC.bootstrap)
    await other.evaluate(async () => {
      const result = await (window as unknown as { rea: DesktopApi }).rea.projects.update({ id: 'p', viewStyle: 'table' })
      if (!result.ok) throw new Error(result.error)
    })
    await gate.request()
    await gate.release()
    expect(await layout()).toBe('table')
    await save.reply()
    await expect(page.getByText('Resposta de demonstração')).toBeVisible()
    await expect(display(page)).toHaveText('Mostrar: 2')
    await gate.reply(await other.evaluate(() => (window as unknown as { rea: DesktopApi }).rea.bootstrap()))
    await expect(radio(box, 'Tabela')).toBeChecked({ timeout: 2500 })
    expect(await layout()).toBe('table')
  } finally {
    await closeApp(h)
  }
})

test('E148: o Desfazer de uma redefinição antiga não apaga o filtro escolhido depois', async () => {
  const h = await open(base().setting('viewOptions', { inbox: { sortBy: 'priority' } }))
  try {
    const { page, box } = h
    await button(box, 'Redefinir tudo').click()
    await expect(button(box, 'Redefinir tudo')).toHaveCount(0)
    await box.getByRole('switch').click()
    await expect(box.getByRole('switch')).toBeChecked()
    await page.keyboard.press('Escape')
    await page.getByRole('status').filter({ hasText: 'Opções de visão redefinidas' })
      .getByRole('button', { name: 'Desfazer' }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'A visualização mudou' })).toBeVisible({ timeout: 2000 })
    expect((await state(page)).inbox).toMatchObject({ sortBy: 'manual', showCompleted: true })
  } finally {
    await closeApp(h)
  }
})

test('E148: ao sair do rascunho a chave preserva o valor que o usuário acabou de escolher', async () => {
  const h = await open()
  try {
    const { page, box } = h
    await page.keyboard.press('Escape')
    await page.keyboard.press('a')
    const title = page.getByRole('textbox', { name: 'Nova tarefa' })
    await title.fill('Rascunho protegido')
    const changed = await page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const result = await api.settings.update({ patch: { theme: 'dark', viewOptions: { inbox: {
        sortBy: 'manual', sortDirection: 'asc', groupBy: 'default', showCompleted: true, filterBy: {}
      } } } })
      return result.ok
    })
    expect(changed).toBe(true)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await display(page).click()
    await expect(box.getByRole('switch')).not.toBeChecked()
    await box.getByRole('switch').click()
    const gate = await hold(h, page, IPC.settingsUpdate)
    await button(page.getByRole('alertdialog'), 'Descartar').click()
    await gate.request()
    const input = await gate.input() as Parameters<DesktopApi['settings']['update']>[0]
    expect(input.patch.viewOptions?.inbox.showCompleted).toBe(true)
    await gate.release()
    const saved = await page.evaluate(patch => (window as unknown as { rea: DesktopApi }).rea.settings.update(patch), input)
    expect(saved.ok).toBe(true)
    await gate.reply(saved)
    expect((await state(page)).inbox.showCompleted).toBe(true)
  } finally {
    await closeApp(h)
  }
})

test('E148: duas tentativas de redefinir durante a gravação deixam um único Desfazer útil', async () => {
  const h = await open(base().setting('viewOptions', { inbox: { sortBy: 'priority' } }))
  try {
    const { page, box } = h
    const reset = button(box, 'Redefinir tudo')
    const gate = await hold(h, page, IPC.settingsUpdate)
    await reset.press('Enter')
    await gate.request()
    const pending = await gate.input() as Parameters<DesktopApi['settings']['update']>[0]
    await reset.press('Enter')
    await gate.release()
    const result = await page.evaluate(patch => (window as unknown as { rea: DesktopApi }).rea.settings.update(patch), pending)
    expect(result.ok).toBe(true)
    await gate.reply(result)
    await expect(reset).toHaveCount(0)
    await page.keyboard.press('Escape')
    await page.getByRole('status').filter({ hasText: 'Opções de visão redefinidas' })
      .getByRole('button', { name: 'Desfazer' }).click()
    await expect.poll(async () => (await state(page)).inbox?.sortBy, { timeout: 2300 }).toBe('priority')
  } finally {
    await closeApp(h)
  }
})

test('E148: outra gravação entre dois pedidos de redefinição não é apagada pela fila', async () => {
  const h = await open(base().setting('viewOptions', { inbox: { sortBy: 'priority' } }))
  try {
    const { page, box } = h
    const reset = button(box, 'Redefinir tudo')
    const gate = await hold(h, page, IPC.settingsUpdate)
    await reset.press('Enter')
    await gate.request()
    const pending = await gate.input() as Parameters<DesktopApi['settings']['update']>[0]
    await reset.press('Enter')
    await gate.release()
    const result = await page.evaluate(async patch => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const first = await api.settings.update(patch)
      const later = await api.settings.update({ patch: { viewOptions: { inbox: {
        sortBy: 'manual', sortDirection: 'asc', groupBy: 'default', showCompleted: true, filterBy: {}
      } } } })
      if (!later.ok) throw new Error(later.error)
      return first
    }, pending)
    expect(result.ok).toBe(true)
    await expect(box.getByRole('switch')).toBeChecked()
    await gate.reply(result)
    // This gesture follows both requests, so its presence proves the queue drained.
    await combo(box, 'Prioridade').click()
    await option(box, 'Prioridade 2').click()
    await expect.poll(async () => (await state(page)).inbox?.filterBy.priorities).toEqual([2])
    expect((await state(page)).inbox.showCompleted).toBe(true)
  } finally {
    await closeApp(h)
  }
})

test('E148: redefinir uma visão já limpa conserva a base do gesto seguinte', async () => {
  const h = await open(base().project('p', 'Oficina', { view_style: 'board' }))
  try {
    const { page, box } = h
    await page.keyboard.press('Escape')
    await page.getByRole('complementary').getByRole('button', { name: /^Oficina/ }).first().click()
    await display(page).click()
    const gate = await hold(h, page, IPC.settingsUpdate)
    await radio(box, 'Lista').click()
    await gate.request()
    const change = await gate.input() as Parameters<DesktopApi['settings']['update']>[0]
    await button(box, 'Redefinir tudo').click()
    await radio(box, 'Tabela').click()
    await gate.release()
    const saved = await page.evaluate(item => (window as unknown as { rea: DesktopApi }).rea.settings.update(item), change)
    expect(saved.ok).toBe(true)
    await gate.reply(saved)
    await expect(radio(box, 'Tabela')).toBeChecked({ timeout: 2800 })
    await expect(page.getByText('Opções de visão redefinidas')).toBeHidden()
  } finally {
    await closeApp(h)
  }
})
