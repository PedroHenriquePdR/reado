import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { IPC } from '../src/shared/ipc'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, hold, dayInAppZone, launchApp, renderedFonts, runBackupImport, setLayout, todayInAppZone } from './helpers'

const button = (root: Page | Locator, name: string) => root.getByRole('button', { name, exact: true })
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true })
const input = (picker: Locator) => picker.getByRole('textbox', { name: 'Digite a data' })
const row = (page: Page, id: string) => page.locator('[data-table-task="' + id + '"]')
const title = (page: Page, id: string) => page.locator('[data-task-focus="' + id + '"]')
const cells = (page: Page, id: string) => row(page, id).getByRole('cell')
const date = (page: Page, id: string) => cells(page, id).nth(1).getByRole('button')
const deadline = (page: Page, id: string) => cells(page, id).nth(2).getByRole('button')

const box = (locator: Locator) => locator.evaluate(el => {
  const { x, y, width, height } = el.getBoundingClientRect()
  return [x, y, width, height].map(Math.round)
})

async function project(builder: BackupBuilder) {
  const profile = createProfile()
  const file = join(profile, 'projeto.json')
  writeFileSync(file, builder.setting('language', 'pt-BR').toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  await h.page.getByRole('complementary').getByRole('button', { name: /^Projeto de teste/ }).first().click()
  return h
}

function tableFixture() {
  const a = { project_id: 'p', section_id: 'preparo' }
  return project(new BackupBuilder()
    .project('p', 'Projeto de teste', { view_style: 'table' })
    .section('preparo', 'p', 'Preparo')
    .section('conferencia', 'p', 'Conferência')
    .task('a', 'Redigir texto', { ...a, child_order: 1, priority: 1, due_date: '2040-04-14', deadline: '2040-04-16' })
    .task('parte', 'Ler o capítulo', { ...a, parent_id: 'a' })
    .task('b', 'Abrir caderno', { ...a, child_order: 2 })
    .task('c', 'Consultar fontes', { ...a, child_order: 3, due_date: '2040-04-12', deadline: '2040-04-20' })
    .task('fim', 'Rever a edição', { project_id: 'p', section_id: 'conferencia' }))
}

const snapshot = (page: Page) => page.evaluate(async () => {
  const api = (window as unknown as { rea: DesktopApi }).rea
  const [all, history] = await Promise.all([api.bootstrap(), api.history.status()])
  if (!all.ok || !history.ok) throw new Error('Leitura incompleta do perfil de teste')
  return { tasks: all.data.tasks, history: history.data, options: all.data.settings.viewOptions['project:p'] }
})
async function saved(page: Page, id: string) {
  const task = (await snapshot(page)).tasks.find(item => item.id === id)
  if (!task) throw new Error('A tarefa deveria continuar no projeto')
  return task
}

const sizes = [
  [600, 480, 40, 640], [680, 480, 40, 640], [751, 550, 320, 640],
  [1024, 768, 320, 664], [1440, 900, 320, 1080], [1920, 1080, 320, 1560]
] as const

for (const scheme of ['light', 'dark'] as const) {
  test('E140: dimensões, tipografia e controles da Tabela em ' + scheme, async () => {
    const h = await tableFixture()
    try {
      const { page } = h
      const table = page.getByRole('table')
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await expect(row(page, 'a')).toBeVisible()
      const headings = table.locator('thead th')
      await expect(headings).toHaveText(['Tarefa', 'Data', 'Prazo'])
      await expect(table.locator('tbody th')).toHaveText(['Preparo', 'Conferência'])
      for (const [width, height, left, total] of sizes) {
        await page.setViewportSize({ width, height })
        await expect.poll(async () => (await box(table)).slice(0, 3), { timeout: 1800 }).toEqual([left, 150, total])
        expect(await box(headings.first())).toEqual([left, 150, total - 280, 37])
        expect(await box(headings.nth(1))).toEqual([left + total - 280, 150, 140, 37])
        expect(await box(headings.last())).toEqual([left + total - 140, 150, 140, 37])
        expect((await box(row(page, 'a'))).slice(2)).toEqual([total, 44])
        expect((await box(row(page, 'parte'))).slice(2)).toEqual([total, 44])
        expect((await box(title(page, 'a')))[0]).toBe(left + 32)
        expect((await box(title(page, 'parte')))[0]).toBe(left + 56)
        const check = button(row(page, 'a'), 'Concluir “Redigir texto”')
        expect((await box(check)).slice(2)).toEqual([24, 24])
        await expect(check).toHaveAttribute('data-priority', '1')
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      }
      await page.evaluate(() => {
        for (const weight of ['400', '600']) {
          const sample = document.createElement('span')
          sample.dataset.tableFont = weight
          sample.textContent = 'Tarefa'
          Object.assign(sample.style, { position: 'fixed', top: '0', fontSize: '13px', fontWeight: weight })
          document.body.appendChild(sample)
        }
      })
      const normal = await renderedFonts(page, page.locator('[data-table-font="400"]'))
      const bold = await renderedFonts(page, page.locator('[data-table-font="600"]'))
      expect(normal.length).toBeGreaterThan(0)
      expect(bold.length).toBeGreaterThan(0)
      expect(await renderedFonts(page, title(page, 'a').locator('span').first())).toEqual(normal)
      expect(await renderedFonts(page, date(page, 'a'))).toEqual(normal)
      expect(await renderedFonts(page, headings.first().getByRole('button'))).toEqual(bold)
      await expect(headings.getByRole('button')).toHaveCount(3)
      await expect(headings.getByRole('separator')).toHaveCount(2)
      await expect(headings.first().getByRole('button')).toHaveCSS('font-weight', '600')
      for (const item of [headings.first().getByRole('button'), title(page, 'a'), date(page, 'a'), deadline(page, 'a')]) {
        await expect(item).toHaveCSS('font-size', '13px')
        await expect(item).toHaveCSS('line-height', '20px')
      }
      for (const id of ['a', 'parte', 'b', 'c', 'fim']) {
        for (const field of [date(page, id), deadline(page, id)]) {
          await expect(field).toHaveCSS('cursor', 'pointer')
          await expect(field).toHaveAttribute('aria-haspopup', 'dialog')
          await expect(field).toHaveAccessibleName(/^(Data|Prazo): .+/)
        }
      }
    } finally {
      await closeApp(h)
    }
  })
}

test('E140: prazo e hora são independentes na subtarefa e cada alteração pode ser desfeita', async () => {
  const h = await tableFixture()
  try {
    const { page } = h
    const id = 'parte'
    const parent = await saved(page, 'a')
    const before = await snapshot(page)
    const due = date(page, id)
    const limit = deadline(page, id)
    await expect(due).toHaveAccessibleName('Data: Sem data', { timeout: 1600 })
    await expect(limit).toHaveAccessibleName('Prazo: Sem prazo')
    await due.click()
    const picker = dialog(page, 'Escolher data')
    await expect(input(picker)).toBeFocused()
    await input(picker).fill('amanhã às 9h')
    await input(picker).press('Escape')
    await expect(due).toBeFocused()
    expect(await snapshot(page)).toEqual(before)
    await due.press('Space')
    await input(picker).fill('amanhã às 9h')
    await input(picker).press('Enter')
    await expect(due).toBeFocused()
    await expect.poll(() => saved(page, id)).toMatchObject({ dueDate: dayInAppZone(1), deadline: null, parentId: 'a' })
    const withTime = await saved(page, id)
    expect(withTime.dueDatetime).toBeTruthy()
    expect(await page.evaluate(value => new Date(value!).getHours(), withTime.dueDatetime)).toBe(9)
    await limit.press('Enter')
    const cutoff = dialog(page, 'Escolher o prazo')
    await expect(input(cutoff)).toBeFocused()
    await input(cutoff).fill('amanhã às 14h')
    await input(cutoff).press('Enter')
    await expect(input(cutoff)).toHaveAttribute('aria-invalid', 'true')
    await input(cutoff).fill('hoje')
    await input(cutoff).press('Enter')
    await expect(limit).toBeFocused()
    await expect.poll(() => saved(page, id)).toMatchObject({
      dueDate: withTime.dueDate, dueDatetime: withTime.dueDatetime, deadline: todayInAppZone()
    })
    await expect(limit).toContainText('Hoje')
    await limit.click()
    await input(cutoff).fill('sem prazo')
    await input(cutoff).press('Enter')
    await expect.poll(() => saved(page, id)).toMatchObject({ dueDatetime: withTime.dueDatetime, deadline: null })
    await page.keyboard.press('z')
    await expect.poll(() => saved(page, id)).toMatchObject({ deadline: todayInAppZone() })
    await page.keyboard.press('z')
    await expect.poll(() => saved(page, id)).toMatchObject({ dueDatetime: withTime.dueDatetime, deadline: null })
    await page.keyboard.press('z')
    await expect.poll(() => saved(page, id)).toMatchObject({ dueDate: null, dueDatetime: null, deadline: null, parentId: 'a' })
    expect(await saved(page, 'a')).toEqual(parent)
  } finally {
    await closeApp(h)
  }
})

for (const width of [600, 751]) {
  test('E140: Tab e menus percorrem as colunas até o prazo em ' + width, async () => {
    const h = await tableFixture()
    try {
      const { page } = h
      await page.setViewportSize({ width, height: 480 })
      const origin = title(page, 'b')
      const due = date(page, 'b')
      const limit = deadline(page, 'b')
      const before = await snapshot(page)
      await origin.press('Tab')
      await expect(due).toBeFocused({ timeout: 1600 })
      await page.keyboard.press('Tab')
      await expect(limit).toBeFocused()
      await expect(limit).toBeInViewport({ ratio: 1 })
      expect((await box(row(page, 'b')))[0]).toBeLessThan(width === 600 ? 40 : 320)
      await page.keyboard.press('Enter')
      const picker = dialog(page, 'Escolher o prazo')
      await expect(picker).toBeInViewport({ ratio: 1 })
      await expect(input(picker)).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(limit).toBeFocused()
      await page.keyboard.press('Shift+F10')
      const menu = page.getByRole('menu', { name: 'Ações da tarefa' })
      await expect(menu).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('Escape')
      await expect(limit).toBeFocused()
      await page.keyboard.press('Shift+Tab')
      await expect(due).toBeFocused()
      await page.keyboard.press('Shift+Tab')
      await expect(origin).toBeFocused()
      await expect(origin).toBeInViewport({ ratio: 1 })
      await limit.click({ button: 'right' })
      await expect(menu).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(origin).toBeFocused()
      expect(await snapshot(page)).toEqual(before)
    } finally {
      await closeApp(h)
    }
  })
}

for (const [column, field, asc, desc] of [
  ['Tarefa', 'name', ['b', 'c', 'a', 'parte'], ['a', 'parte', 'c', 'b']],
  ['Data', 'dueDate', ['c', 'a', 'parte', 'b'], ['a', 'parte', 'c', 'b']],
  ['Prazo', 'deadline', ['a', 'parte', 'c', 'b'], ['c', 'a', 'parte', 'b']]
] as const) {
  test('E140: ordenar por ' + column + ' mantém grupos e permite recuperar a ordem manual', async () => {
    const h = await tableFixture()
    try {
      const { page } = h
      const before = await snapshot(page)
      const table = page.getByRole('table')
      const heading = table.locator('thead th').filter({ hasText: column })
      const sort = heading.getByRole('button')
      const order = () => table.locator('[data-table-task]').evaluateAll(rows => rows.map(row => row.getAttribute('data-table-task')))
      const initial = ['a', 'parte', 'b', 'c', 'fim']
      await expect.poll(order).toEqual(initial)
      await expect(sort).toBeVisible({ timeout: 1600 })
      await sort.click()
      await expect(heading).toHaveAttribute('aria-sort', 'ascending')
      await expect.poll(order).toEqual([...asc, 'fim'])
      await expect.poll(async () => (await snapshot(page)).options).toMatchObject({ sortBy: field, sortDirection: 'asc' })
      await expect(sort).toBeFocused()
      await sort.press('Enter')
      await expect(heading).toHaveAttribute('aria-sort', 'descending')
      await expect.poll(order).toEqual([...desc, 'fim'])
      await setLayout(page, 'Lista')
      await setLayout(page, 'Tabela')
      await expect(heading).toHaveAttribute('aria-sort', 'descending')
      await expect.poll(order).toEqual([...desc, 'fim'])
      await sort.press('Space')
      await expect.poll(order).toEqual(initial)
      await expect(table.locator('thead [aria-sort="descending"], thead [aria-sort="ascending"]')).toHaveCount(0)
      await expect(table.locator('tbody th')).toHaveText(['Preparo', 'Conferência'])
      expect((await snapshot(page)).tasks).toEqual(before.tasks)
    } finally {
      await closeApp(h)
    }
  })
}

test('E140: os dois separadores ajustam a largura por ponteiro e teclado, Esc cancela', async () => {
  const h = await tableFixture()
  try {
    const { page } = h
    await page.setViewportSize({ width: 1440, height: 900 })
    const table = page.getByRole('table')
    const separators = table.getByRole('separator')
    const headers = table.locator('thead th')
    const widths = () => headers.evaluateAll(nodes => nodes.map(node => Math.round(node.getBoundingClientRect().width)))
    const before = await snapshot(page)
    await expect(separators).toHaveCount(2, { timeout: 1550 })
    for (const index of [0, 1]) {
      const separator = separators.nth(index)
      const start = [800, 140, 140]
      await expect(separator).toHaveAttribute('aria-orientation', 'vertical')
      await expect(separator).toHaveAccessibleName(index === 0 ? /Tarefa/ : /Data/)
      await expect(separator).toHaveAttribute('aria-valuenow', String(start[index]))
      await separator.press('ArrowRight')
      await expect.poll(async () => (await widths())[index]).toBeGreaterThan(start[index])
      await separator.press('ArrowLeft')
      await expect.poll(widths).toEqual(start)
      const [x, y, w, height] = await box(separator)
      const px = x + w / 2
      const py = y + height / 2
      await page.mouse.move(px, py)
      await page.mouse.down()
      await page.mouse.move(px + 50, py + 12, { steps: 6 })
      const expected = [...start]
      expected[index] += 50
      await expect.poll(widths).toEqual(expected)
      await page.keyboard.press('Escape')
      await page.mouse.up()
      await expect.poll(widths).toEqual(start)
      await expect(separator).toBeFocused()
      await page.mouse.move(px, py)
      await page.mouse.down()
      await page.mouse.move(px + 50, py - 5, { steps: 5 })
      await page.mouse.up()
      await expect.poll(widths).toEqual(expected)
      await expect(separator).toHaveAttribute('aria-valuenow', String(expected[index]))
      await separator.dblclick()
      await expect.poll(widths).toEqual(start)
      await separator.press('Home')
      await expect(separator).toHaveAttribute('aria-valuenow', (await separator.getAttribute('aria-valuemin'))!)
      await separator.press('Enter')
      await expect.poll(widths).toEqual(start)
    }
    await page.setViewportSize({ width: 751, height: 480 })
    await expect.poll(widths).toEqual([360, 140, 140])
    await separators.first().press('ArrowLeft')
    await expect.poll(widths).toEqual([360, 140, 140])
    expect(await snapshot(page)).toEqual(before)
  } finally {
    await closeApp(h)
  }
})

test('E140: navegar nos detalhes da Tabela segue a ordem visível e pula o grupo recolhido', async () => {
  const h = await tableFixture()
  try {
    const { page } = h
    const details = dialog(page, 'Detalhes da tarefa')
    const name = details.getByRole('textbox', { name: 'Conteúdo da tarefa' })
    const next = button(details, 'Próxima tarefa')
    const prev = button(details, 'Tarefa anterior')
    await title(page, 'a').press('Enter')
    await expect(prev).toBeDisabled()
    await expect(next).toBeEnabled({ timeout: 1600 })
    await next.click()
    await expect(name).toHaveText('Ler o capítulo')
    await page.keyboard.press('Escape')
    await expect(title(page, 'a')).toBeFocused()
    await title(page, 'a').press('Shift+e')
    await expect(title(page, 'parte')).toHaveCount(0)
    await title(page, 'a').click()
    await next.click()
    await expect(name).toHaveText('Abrir caderno')
    await next.click()
    await expect(name).toHaveText('Consultar fontes')
    await next.click()
    await expect(name).toHaveText('Rever a edição')
    await expect(next).toBeDisabled()
    await prev.click()
    await expect(name).toHaveText('Consultar fontes')
    await page.keyboard.press('Escape')
    await expect(title(page, 'a')).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

for (const field of ['dueDate', 'deadline'] as const) {
  test('E140: o foco acompanha a tarefa para o novo grupo de ' + field, async () => {
    const h = await project(new BackupBuilder()
      .project('p', 'Projeto de teste', { view_style: 'table' })
      .setting('viewOptions', { 'project:p': { groupBy: field } })
      .task('a', 'Escrever', { project_id: 'p' })
      .task('b', 'Coletar exemplos', { project_id: 'p', due_date: dayInAppZone(1), deadline: dayInAppZone(1) }))
    try {
      const { page } = h
      const due = field === 'dueDate'
      const origin = due ? date(page, 'a') : deadline(page, 'a')
      await expect(page.locator('tbody th')).toHaveCount(2)
      await expect(page.locator('[data-table-task]').first()).toHaveAttribute('data-table-task', 'b')
      await origin.click()
      const picker = dialog(page, due ? 'Escolher data' : 'Escolher o prazo')
      await input(picker).fill('hoje')
      await input(picker).press('Enter')
      await expect.poll(() => saved(page, 'a')).toMatchObject({ [field]: todayInAppZone() })
      await expect(page.locator('[data-table-task]').first()).toHaveAttribute('data-table-task', 'a')
      await expect(origin).toContainText('Hoje')
      await expect(origin).toBeFocused({ timeout: 1450 })
      await page.keyboard.press('Enter')
      await expect(input(picker)).toBeFocused()
      await page.keyboard.press('Escape')
      await page.keyboard.press('z')
      await expect.poll(() => saved(page, 'a')).toMatchObject({ [field]: null })
      await expect(page.locator('[data-table-task]').first()).toHaveAttribute('data-table-task', 'b')
      await expect(origin).toBeFocused()
    } finally {
      await closeApp(h)
    }
  })
}

test('E140: ao sair do filtro pela data, o teclado continua na próxima linha e depois em Adicionar', async () => {
  const h = await project(new BackupBuilder()
    .project('p', 'Projeto de teste', { view_style: 'table' })
    .setting('viewOptions', { 'project:p': { filterBy: { due: 'none' } } })
    .task('a', 'Primeiro texto', { project_id: 'p' })
    .task('b', 'Segundo texto', { project_id: 'p' }))
  try {
    const { page } = h
    const picker = dialog(page, 'Escolher data')
    await expect(page.locator('[data-table-task]')).toHaveCount(2)
    for (const id of ['a', 'b']) {
      await date(page, id).press('Enter')
      await input(picker).fill('hoje')
      await input(picker).press('Enter')
      await expect(row(page, id)).toHaveCount(0)
      await expect.poll(() => saved(page, id)).toMatchObject({ dueDate: todayInAppZone() })
      const next = id === 'a' ? date(page, 'b') : button(page.getByRole('table'), 'Adicionar tarefa')
      await expect(next).toBeFocused({ timeout: 1450 })
    }
    await page.keyboard.press('Enter')
    await expect(dialog(page, 'Adicionar tarefa')).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E140: os detalhes seguem o recolhimento alterado em outra janela', async () => {
  const h = await tableFixture()
  try {
    const { page } = h
    const opened = h.app.waitForEvent('window')
    await page.keyboard.press('Control+Shift+N')
    const other = await opened
    await other.getByRole('complementary').getByRole('button', { name: /^Projeto de teste/ }).first().click()
    await expect(title(other, 'parte')).toBeVisible()
    await page.bringToFront()
    await title(page, 'a').click()
    const details = dialog(page, 'Detalhes da tarefa')
    const name = details.getByRole('textbox', { name: 'Conteúdo da tarefa' })
    const next = button(details, 'Próxima tarefa')
    const prev = button(details, 'Tarefa anterior')
    await expect(next).toBeEnabled()
    await other.bringToFront()
    await title(other, 'a').press('Shift+e')
    await expect(title(other, 'parte')).toHaveCount(0)
    await expect(title(page, 'parte')).toHaveCount(0)
    await page.bringToFront()
    await next.click()
    await expect(name).toHaveText('Abrir caderno', { timeout: 1550 })
    await other.bringToFront()
    await title(other, 'a').press('Shift+e')
    await expect(title(page, 'parte')).toHaveCount(1)
    await page.bringToFront()
    await prev.click()
    await expect(name).toHaveText('Ler o capítulo')
  } finally {
    await closeApp(h)
  }
})

test('E140: a tarefa concluída é identificada ao reabrir pela Tabela', async () => {
  const h = await project(new BackupBuilder()
    .project('p', 'Projeto de teste', { view_style: 'table' })
    .setting('viewOptions', { 'project:p': { showCompleted: true } })
    .task('a', 'Revisar o texto', { project_id: 'p', is_completed: 1, completed_at: '2026-01-01T10:00:00.000Z' })
    .task('b', 'Escolher o título', { project_id: 'p', is_completed: 1, completed_at: '2026-01-01T11:00:00.000Z' }))
  try {
    const { page } = h
    await expect(page.locator('[data-table-task]')).toHaveCount(2)
    const reopen = button(row(page, 'a'), 'Reabrir “Revisar o texto”')
    await expect(reopen).toBeVisible({ timeout: 1450 })
    await reopen.press('Space')
    await expect(button(row(page, 'a'), 'Concluir “Revisar o texto”')).toBeFocused()
    await expect.poll(() => saved(page, 'a')).toMatchObject({ isCompleted: false })
    expect((await saved(page, 'b')).isCompleted).toBe(true)
    await page.keyboard.press('z')
    await expect(reopen).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E140: ao ordenar pela data o foco chega à linha transferida para a página seguinte', async () => {
  const data = new BackupBuilder()
    .project('p', 'Projeto de teste', { view_style: 'table' })
    .setting('viewOptions', { 'project:p': { sortBy: 'dueDate' } })
    .task('a', 'Antes de amanhã', { project_id: 'p', due_date: todayInAppZone() })
  for (let i = 0; i < 201; i++) {
    data.task('b' + i, 'Referência ' + i, { project_id: 'p', due_date: dayInAppZone(1) })
  }
  const h = await project(data)
  try {
    const { page } = h
    await page.setViewportSize({ width: 600, height: 480 })
    const rows = page.locator('[data-table-task]')
    const origin = date(page, 'a')
    await expect(rows).toHaveCount(200)
    await expect(rows.first()).toHaveAttribute('data-table-task', 'a')
    await origin.press('Enter')
    const picker = dialog(page, 'Escolher data')
    await input(picker).fill('sem data')
    await input(picker).press('Enter')
    await expect.poll(() => saved(page, 'a')).toMatchObject({ dueDate: null })
    await expect(rows).toHaveCount(202)
    await expect(rows.last()).toHaveAttribute('data-table-task', 'a')
    await expect(origin).toBeFocused()
    await expect(origin).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('z')
    await expect(rows.first()).toHaveAttribute('data-table-task', 'a')
    await expect(origin).toBeFocused()
    await expect(origin).toBeInViewport({ ratio: 1 })
    await expect.poll(() => saved(page, 'a')).toMatchObject({ dueDate: todayInAppZone() })
  } finally {
    await closeApp(h)
  }
})

test('E140: uma resposta atrasada preserva o novo foco escolhido pelo usuário', async () => {
  const h = await project(new BackupBuilder()
    .project('p', 'Projeto de teste', { view_style: 'table' })
    .setting('viewOptions', { 'project:p': { groupBy: 'dueDate' } })
    .task('a', 'Primeiro texto', { project_id: 'p' })
    .task('b', 'Segundo texto', { project_id: 'p', due_date: dayInAppZone(1) }))
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.taskUpdate)
    await date(page, 'a').press('Enter')
    const picker = dialog(page, 'Escolher data')
    await input(picker).fill('hoje')
    await input(picker).press('Enter')
    await gate.request()
    await expect(date(page, 'a')).toBeFocused()
    const target = deadline(page, 'b')
    await target.focus()
    await expect(target).toBeFocused()
    expect((await saved(page, 'a')).dueDate).toBeNull()
    const args = await gate.input()
    await gate.release()
    const reply = await page.evaluate(data => (window as unknown as { rea: DesktopApi }).rea.tasks.update(
      data as Parameters<DesktopApi['tasks']['update']>[0]
    ), args)
    expect(reply.ok).toBe(true)
    await gate.reply(reply)
    await expect(page.locator('[data-table-task]').first()).toHaveAttribute('data-table-task', 'a')
    await expect(date(page, 'a')).toContainText('Hoje')
    await expect(target).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(input(dialog(page, 'Escolher o prazo'))).toBeFocused()
  } finally {
    await closeApp(h)
  }
})
