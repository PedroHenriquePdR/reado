import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { IPC } from '../src/shared/ipc'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, hold, dayInAppZone, launchApp, pickUpOnBoard, releaseWithoutPaint, renderedFonts, runBackupImport, setLayout, todayInAppZone } from './helpers'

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

function boardFixture() {
  const projectId = { project_id: 'p' }
  const builder = new BackupBuilder().project('p', 'Projeto de teste', { view_style: 'board' })
    .task('a', 'Ler texto', { ...projectId, child_order: 1, due_date: todayInAppZone() })
    .task('b', 'Escrever resumo', { ...projectId, child_order: 2, priority: 1, description: 'Pontos da conversa' })
    .task('parte', 'Terminar leitura', { ...projectId, parent_id: 'b' })
  for (let i = 1; i <= 7; i++) {
    const id = 's' + i
    builder.section(id, 'p', 'Etapa ' + i)
      .task('etapa' + i, 'Registro ' + i, { ...projectId, section_id: id })
  }
  return project(builder)
}

const board = (page: Page) => page.locator('[data-board]')
const card = (page: Page, id = 'a') => board(page).locator('[data-board-card][data-task-focus="' + id + '"]')
const column = (page: Page, index: number) => board(page).locator('[data-board-column]').nth(index)
const more = (card: Locator) => button(card, 'Mais ações da tarefa')
const corner = (card: Locator) => card.evaluate(el => ({ x: el.clientWidth - 4, y: el.clientHeight - 5 }))

for (const scheme of ['light', 'dark'] as const) {
  test('E141: posição, ações, tipografia e realce do cartão em ' + scheme, async () => {
    const h = await boardFixture()
    try {
      const { page } = h
      const dark = scheme === 'dark'
      const first = card(page)
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'no-preference' })
      await page.mouse.move(3, 3)
      await expect.poll(async () => (await box(first)).slice(0, 3)).toEqual([321, 190, 260])
      await expect(first).toHaveCSS('border-radius', '12px')
      await expect(first).toHaveCSS('background-color', dark ? 'rgb(38, 38, 38)' : 'rgb(255, 255, 255)')
      await expect(first).toHaveCSS('border-top-color', dark ? 'rgb(61, 61, 61)' : 'rgba(0, 0, 0, 0.12)')
      await expect(more(first)).toHaveCSS('opacity', '0', { timeout: 1500 })
      const transitions = await first.evaluate(el => {
        const s = getComputedStyle(el)
        const times = s.transitionDuration.split(', ')
        return Object.fromEntries(s.transitionProperty.split(', ').map((property, i) => [property, times[i % times.length]]))
      })
      expect(transitions).toMatchObject({ 'border-color': '0.3s', 'box-shadow': '0.3s', 'background-color': '0.3s' })
      await first.hover()
      await expect(first).toHaveCSS('border-top-color', dark ? 'rgb(102, 102, 102)' : 'rgba(0, 0, 0, 0.2)')
      await expect(more(first)).toHaveCSS('opacity', '1')
      expect(await box(button(first, 'Concluir tarefa'))).toEqual([332, 201, 24, 24])
      expect(await box(more(first))).toEqual([546, 201, 24, 24])
      await more(first).hover()
      await expect(more(first)).toHaveCSS('background-color', dark ? 'rgb(77, 77, 77)' : 'rgb(238, 238, 238)')
      const due = button(first, 'Data: Hoje')
      const [x, , , height] = await box(due)
      expect([x, height]).toEqual([356, 20])
      await due.hover()
      await expect(due).toHaveCSS('background-color', dark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.04)')
      await expect(due).toHaveCSS('font-size', '12px')
      await expect(due).toHaveCSS('line-height', '18px')
      const fonts = await renderedFonts(page, button(page.getByRole('complementary'), 'Buscar').getByText('Buscar'))
      expect(fonts.length).toBeGreaterThan(0)
      expect(await renderedFonts(page, due)).toEqual(fonts)
      expect(await renderedFonts(page, button(first, 'Ler texto').locator('span').first())).toEqual(fonts)
      await page.mouse.move(8, 8)
      await expect(more(first)).toHaveCSS('opacity', '0')
      await more(first).focus()
      await expect(more(first)).toHaveCSS('opacity', '1')
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await first.hover()
      expect(await first.evaluate(el => parseFloat(getComputedStyle(el).transitionDuration))).toBeLessThan(0.001)
    } finally {
      await closeApp(h)
    }
  })
}

test('E141: data e menu do cartão abrem no controle e mantêm a origem ao fechar', async () => {
  const h = await boardFixture()
  try {
    const { page } = h
    await page.setViewportSize({ width: 1440, height: 900 })
    const first = card(page)
    const due = first.getByRole('button', { name: /^Data:/ })
    const picker = dialog(page, 'Escolher data')
    const details = dialog(page, 'Detalhes da tarefa')
    const menu = page.getByRole('menu', { name: 'Ações da tarefa' })
    const before = await snapshot(page)
    await expect(due).toBeVisible({ timeout: 1650 })
    await due.click()
    await expect(input(picker)).toBeFocused()
    const [, y, , height] = await box(due)
    expect((await box(picker)).slice(1, 3)).toEqual([y + height + 4, 252])
    await expect(details).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(due).toBeFocused()
    await more(first).click()
    await expect(menu).toBeInViewport({ ratio: 1 })
    expect((await box(menu))[2]).toBe(286)
    await expect(menu.getByRole('menuitem', { name: /Adicionar tarefa abaixo/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(more(first)).toBeFocused()
    await expect(details).toHaveCount(0)
    expect(await snapshot(page)).toEqual(before)
    await due.press('Enter')
    await input(picker).fill('amanhã')
    await input(picker).press('Enter')
    await expect(due).toBeFocused()
    await expect.poll(() => saved(page, 'a')).toMatchObject({ dueDate: dayInAppZone(1), sectionId: null })
    await page.keyboard.press('z')
    await expect.poll(() => saved(page, 'a')).toMatchObject({ dueDate: todayInAppZone() })
    await page.setViewportSize({ width: 751, height: 480 })
    // Resizing closes any open menu. Open this one in the new viewport.
    await paint(page)
    await more(first).press('Space')
    await expect(menu).toBeInViewport({ ratio: 1 })
    await menu.getByRole('menuitem', { name: /Adicionar tarefa abaixo/ }).click()
    await expect(dialog(page, 'Adicionar tarefa')).toBeVisible()
    await expect(details).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E141: a área livre e a descrição abrem a tarefa e respeitam seleção e subtarefas', async () => {
  const h = await boardFixture()
  try {
    const { page } = h
    const first = card(page)
    const second = card(page, 'b')
    const details = dialog(page, 'Detalhes da tarefa')
    const name = details.getByRole('textbox', { name: 'Conteúdo da tarefa' })
    const before = await snapshot(page)
    const position = await corner(first)
    await first.click({ position })
    await expect(name).toHaveText('Ler texto', { timeout: 1700 })
    await page.keyboard.press('Escape')
    await expect(first).toBeFocused()
    await second.getByText('Pontos da conversa', { exact: true }).click()
    await expect(name).toHaveText('Escrever resumo')
    await page.keyboard.press('Escape')
    await expect(second).toBeFocused()
    const child = title(page, 'parte')
    await child.click()
    await expect(name).toHaveText('Terminar leitura')
    await page.keyboard.press('Escape')
    await expect(child).toBeFocused()
    await button(second, '0 de 1 subtarefas concluídas').click()
    await expect(child).toHaveCount(0)
    await first.click({ position, modifiers: ['Control'] })
    const bulk = page.getByRole('toolbar', { name: 'Ações em lote' })
    await expect(bulk).toContainText('1 selecionada')
    await second.click({ position: await corner(second) })
    await expect(bulk).toContainText('2 selecionadas')
    await expect(details).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(bulk).toHaveCount(0)
    expect(await snapshot(page)).toEqual(before)
  } finally {
    await closeApp(h)
  }
})

const paint = (page: Page) => page.evaluate(() => new Promise<void>(resolve => {
  requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
}))

for (const width of [600, 751, 1440]) {
  test('E141: a indicação acompanha sete colunas e Esc traz o cartão de volta em ' + width, async () => {
    const h = await boardFixture()
    try {
      const { page } = h
      await page.setViewportSize({ width, height: 550 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const origin = card(page)
      const source = column(page, 0)
      const overlay = page.locator('[data-board-overlay]')
      const before = await snapshot(page)
      await expect(origin).toBeInViewport({ ratio: 1 })
      await pickUpOnBoard(page, origin)
      await expect(overlay).toBeVisible()
      for (let i = 1; i <= 7; i++) {
        await page.keyboard.press('ArrowRight')
        const dest = column(page, i)
        await expect(dest).toHaveClass(/columnDragOver/)
        await expect(card(page, 'etapa' + i)).toBeInViewport({ ratio: 1 })
        await expect.poll(async () => {
          const [x] = await box(overlay)
          const [targetX] = await box(card(page, 'etapa' + i))
          return Math.abs(x - targetX)
        }).toBeLessThanOrEqual(1)
        await expect(overlay).toBeInViewport({ ratio: 1 })
        await expect(overlay).toHaveAttribute('aria-hidden', 'true')
        await expect(overlay.locator('[data-task-focus]')).toHaveCount(0)
      }
      expect(await board(page).evaluate(el => el.scrollLeft)).toBeGreaterThan(900)
      await expect(origin).not.toBeInViewport()
      await page.keyboard.press('Escape')
      await expect(overlay).toHaveCount(0)
      await expect(origin).toBeFocused()
      await expect(origin).toBeInViewport({ ratio: 1, timeout: 1750 })
      await expect(source).not.toHaveClass(/columnDragOver/)
      await expect(page.locator('[data-board-column][class*="columnDragOver"]')).toHaveCount(0)
      expect(await snapshot(page)).toEqual(before)
      await expect(dialog(page, 'Detalhes da tarefa')).toHaveCount(0)
      await origin.press('Enter')
      await expect(dialog(page, 'Detalhes da tarefa').getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveText('Ler texto')
    } finally {
      await closeApp(h)
    }
  })
}

test('E141: soltar na sétima seção mantém o foco na nova coluna e Desfazer recupera a origem', async () => {
  const h = await boardFixture()
  try {
    const { page } = h
    await page.setViewportSize({ width: 751, height: 550 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const origin = card(page)
    const initial = await saved(page, 'a')
    await pickUpOnBoard(page, origin)
    for (let i = 1; i <= 7; i++) {
      await page.keyboard.press('ArrowRight')
      await expect(column(page, i)).toHaveClass(/columnDragOver/)
      await paint(page)
    }
    await page.keyboard.press('Space')
    await expect(column(page, 7).locator('[data-task-focus="a"]')).toBeFocused()
    await expect(origin).toBeInViewport({ ratio: 1 })
    await expect(dialog(page, 'Detalhes da tarefa')).toHaveCount(0)
    await expect.poll(() => saved(page, 'a')).toMatchObject({
      projectId: initial.projectId, dueDate: initial.dueDate, sectionId: 's7'
    })
    await page.keyboard.press('z')
    await expect.poll(() => saved(page, 'a')).toMatchObject({ sectionId: null, childOrder: initial.childOrder })
    await expect(column(page, 0).locator('[data-task-focus="a"]')).toHaveCount(1)
    await expect(page.locator('[data-board-card]')).toHaveCount(9)
  } finally {
    await closeApp(h)
  }
})

for (const control of ['Data', 'Mais ações', 'Concluir'] as const) {
  test('E141: o controle ' + control + ' não inicia arraste ao mover o ponteiro', async () => {
    const h = await boardFixture()
    try {
      const { page } = h
      const first = card(page)
      await first.hover()
      const action = control === 'Data' ? button(first, 'Data: Hoje')
        : control === 'Mais ações' ? more(first) : button(first, 'Concluir tarefa')
      await expect(action).toBeVisible({ timeout: 1750 })
      const [x, y, w, height] = await box(action)
      const before = await snapshot(page)
      await page.mouse.move(x + w / 2, y + height / 2)
      await page.mouse.down()
      await page.mouse.move(x + w / 2 + 13, y + height / 2, { steps: 3 })
      await page.mouse.move(x + 268, y + 28, { steps: 3 })
      await paint(page)
      await expect(page.locator('[data-board-overlay]')).toHaveCount(0, { timeout: 1300 })
      await page.mouse.up()
      await paint(page)
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.getByRole('menu')).toHaveCount(0)
      expect(await snapshot(page)).toEqual(before)
    } finally {
      await closeApp(h)
    }
  })
}

test('E141: arrastar pela área livre da tarefa e soltar em outra coluna não abre os detalhes', async () => {
  const h = await boardFixture()
  try {
    const { page } = h
    await page.setViewportSize({ width: 1440, height: 900 })
    const first = card(page)
    const [x, y, w, height] = await box(first)
    const [tx, ty] = await box(card(page, 'etapa2'))
    await page.mouse.move(x + w - 5, y + height - 5)
    await page.mouse.down()
    await page.mouse.move(x + w + 9, y + height - 5)
    const overlay = page.locator('[data-board-overlay]')
    await expect(overlay).toBeVisible()
    await page.mouse.move(tx + 65, ty + 15, { steps: 6 })
    await expect(column(page, 2)).toHaveClass(/columnDragOver/)
    await page.mouse.up()
    await expect(overlay).toHaveCount(0)
    await expect.poll(() => saved(page, 'a')).toMatchObject({ sectionId: 's2' })
    await expect(dialog(page, 'Detalhes da tarefa')).toHaveCount(0)
    await page.keyboard.press('z')
    await expect.poll(() => saved(page, 'a')).toMatchObject({ sectionId: null })
  } finally {
    await closeApp(h)
  }
})

async function upcomingBoard(added = 0) {
  const profile = createProfile()
  const file = join(profile, 'dias.json')
  const builder = new BackupBuilder().setting('language', 'pt-BR').project('p', 'Projeto de teste')
  for (let i = 0; i < 9; i++) {
    builder.task('dia' + i, 'Página ' + i, {
      project_id: 'p', due_date: dayInAppZone(i), day_order: i + 2, child_order: i + 1
    })
  }
  for (let i = 0; i < added; i++) {
    builder.task('extra' + i, 'Complemento ' + i, {
      project_id: 'p', due_date: dayInAppZone(1), day_order: i + 4, child_order: i + 10
    })
  }
  writeFileSync(file, builder.toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  await h.page.getByRole('complementary').getByRole('button', { name: /^Em breve/ }).click()
  await setLayout(h.page, 'Painel')
  await h.page.setViewportSize({ width: 751, height: 550 })
  return h
}

test('E141: a indicação acompanha o destino em Em breve e Esc cancela a rolagem', async () => {
  const h = await upcomingBoard()
  try {
    const { page } = h
    const first = card(page, 'dia0')
    const before = await snapshot(page)
    await pickUpOnBoard(page, first)
    const overlay = page.locator('[data-board-overlay]')
    for (let i = 1; i <= 7; i++) {
      await page.keyboard.press('ArrowRight')
      await expect(column(page, i)).toHaveClass(/columnDragOver/)
      await paint(page)
      const dest = card(page, 'dia' + i)
      const [x] = await box(dest)
      const [marker] = await box(overlay)
      expect.soft(Math.abs(x - marker), 'coluna ' + i).toBeLessThanOrEqual(1)
    }
    await page.keyboard.press('Escape')
    await expect(overlay).toHaveCount(0)
    await expect(first).toBeFocused()
    await expect(first).toBeInViewport({ ratio: 1, timeout: 1800 })
    await paint(page)
    expect((await box(first))[0]).toBe(321)
    expect(await snapshot(page)).toEqual(before)
  } finally {
    await closeApp(h)
  }
})

test('E141: ao mudar o dia em Em breve o foco acompanha o cartão, sem reordenar o projeto', async () => {
  const h = await upcomingBoard()
  try {
    const { page } = h
    const first = card(page, 'dia0')
    const initial = await saved(page, 'dia0')
    expect(initial).toMatchObject({ childOrder: 1, dayOrder: 2, dueDate: todayInAppZone() })
    await pickUpOnBoard(page, first)
    for (let i = 1; i <= 7; i++) {
      await page.keyboard.press('ArrowRight')
      await expect(column(page, i)).toHaveClass(/columnDragOver/)
      await paint(page)
    }
    await page.keyboard.press('Space')
    await expect.poll(() => saved(page, 'dia0')).toMatchObject({
      dueDate: dayInAppZone(7), childOrder: 1, dayOrder: null, projectId: 'p'
    })
    await expect(column(page, 7).locator('[data-task-focus="dia0"]')).toBeFocused({ timeout: 1800 })
    await expect(first).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('z')
    await expect.poll(() => saved(page, 'dia0')).toMatchObject({
      childOrder: 1, dayOrder: 2, dueDate: initial.dueDate, projectId: 'p'
    })
    await expect(column(page, 0).locator('[data-task-focus="dia0"]')).toHaveCount(1)
    await expect(board(page).getByRole('article')).toHaveCount(9)
  } finally {
    await closeApp(h)
  }
})

test('E141: retirar a data pelo cartão devolve o teclado à tarefa e permite desfazer', async () => {
  const h = await boardFixture()
  try {
    const { page } = h
    const first = card(page)
    const due = first.getByRole('button', { name: /^Data:/ })
    const picker = dialog(page, 'Escolher data')
    await expect(due).toBeVisible({ timeout: 1700 })
    await due.press('Space')
    await input(picker).fill('sem data')
    await input(picker).press('Enter')
    await expect.poll(() => saved(page, 'a')).toMatchObject({ dueDate: null })
    await expect(due).toHaveCount(0)
    await expect(first).toBeFocused({ timeout: 1700 })
    await page.keyboard.press('z')
    await expect(due).toHaveAccessibleName('Data: Hoje')
    await expect(first).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(dialog(page, 'Detalhes da tarefa')).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E141: a data editada segue o dia no Painel e a saída da visão conserva o teclado', async () => {
  const h = await upcomingBoard()
  try {
    const { page } = h
    const first = card(page, 'dia0')
    const due = first.getByRole('button', { name: /^Data:/ })
    const picker = dialog(page, 'Escolher data')
    await expect(due).toBeVisible({ timeout: 1700 })
    await due.press('Enter')
    await input(picker).fill('amanhã')
    await input(picker).press('Enter')
    await expect(column(page, 1).locator('[data-task-focus="dia0"]')).toHaveCount(1)
    await expect(due).toBeFocused({ timeout: 1700 })
    await expect(due).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('Enter')
    await input(picker).fill('sem data')
    await input(picker).press('Enter')
    await expect(first).toHaveCount(0)
    await expect.poll(() => saved(page, 'dia0')).toMatchObject({ dueDate: null, childOrder: 1 })
    await expect.poll(() => page.evaluate(() =>
      document.activeElement?.getAttribute('data-task-focus')), { timeout: 1800 }).toBe('dia1')
    await expect(card(page, 'dia1')).toBeFocused()
    await page.keyboard.press('z')
    await expect.poll(() => saved(page, 'dia0')).toMatchObject({ dueDate: dayInAppZone(1) })
  } finally {
    await closeApp(h)
  }
})

test('E141: o foco de uma resposta tardia no Painel respeita um menu aberto em outro dia', async () => {
  const h = await upcomingBoard()
  try {
    const { page } = h
    const gate = await hold(h, page, IPC.taskUpdate)
    const first = card(page, 'dia0')
    const next = card(page, 'dia1')
    await pickUpOnBoard(page, first)
    await page.keyboard.press('ArrowRight')
    await expect(column(page, 1)).toHaveClass(/columnDragOver/)
    await page.keyboard.press('Space')
    await gate.request()
    expect((await saved(page, 'dia0')).dueDate).toBe(todayInAppZone())
    await next.press('Shift+F10')
    const menu = page.getByRole('menu', { name: 'Ações da tarefa' })
    await expect(menu).toBeVisible()
    const args = await gate.input()
    await gate.release()
    const result = await page.evaluate(value => (window as unknown as { rea: DesktopApi }).rea.tasks.update(
      value as Parameters<DesktopApi['tasks']['update']>[0]
    ), args)
    expect(result.ok).toBe(true)
    await gate.reply(result)
    await expect(column(page, 1).locator('[data-task-focus="dia0"]')).toHaveCount(1)
    await expect(menu).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(next).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

for (const outside of [true, false]) {
  test('E141: soltura rápida em Em breve ' + (outside ? 'fora da grade cancela' : 'usa o último dia e o anuncia'), async () => {
    const h = await upcomingBoard()
    try {
      const { page } = h
      await page.setViewportSize({ width: 1440, height: 900 })
      const before = await snapshot(page)
      const [x, y, w, height] = await box(card(page, 'dia0'))
      const [tx, ty] = await box(card(page, 'dia1'))
      await page.mouse.move(x + w - 6, y + height - 6)
      await page.mouse.down()
      await page.mouse.move(x + w + 8, y + height - 6)
      await expect(page.locator('[data-board-overlay]')).toBeVisible()
      await page.mouse.move(tx + 30, ty + 25, { steps: 5 })
      await expect(column(page, 1)).toHaveClass(/columnDragOver/)
      const destination = outside ? page.locator('main h1').first() : card(page, 'dia2')
      const label = await column(page, 2).getAttribute('aria-label')
      expect(label).toBeTruthy()
      await releaseWithoutPaint(destination)
      await expect(page.locator('[data-board-overlay]')).toHaveCount(0)
      await page.mouse.up()
      const announcement = page.locator('[aria-live]').filter({ hasText: 'Página 0 solto' })
      await expect.soft(announcement).toHaveText(outside ? 'Página 0 solto.' : 'Página 0 solto sobre ' + label + '.', { timeout: 1800 })
      if (outside) {
        expect(await snapshot(page)).toEqual(before)
      } else {
        await expect.poll(() => saved(page, 'dia0'), { timeout: 2050 }).toMatchObject({
          dueDate: dayInAppZone(2), dayOrder: null, childOrder: 1, projectId: 'p'
        })
        await page.keyboard.press('z')
        await expect.poll(() => saved(page, 'dia0')).toMatchObject({ dueDate: todayInAppZone(), dayOrder: 2 })
      }
    } finally {
      await closeApp(h)
    }
  })
}

test('E141: voltar de uma coluna menor no Painel de dias preserva a segunda posição', async () => {
  const h = await project(new BackupBuilder()
    .project('p', 'Projeto de teste')
    .task('a', 'Primeira', { project_id: 'p', due_date: todayInAppZone(), day_order: 1 })
    .task('b', 'Segunda', { project_id: 'p', due_date: todayInAppZone(), day_order: 2 })
    .task('c', 'Outra data', { project_id: 'p', due_date: dayInAppZone(1), day_order: 3 }))
  try {
    const { page } = h
    await page.getByRole('complementary').getByRole('button', { name: /^Em breve/ }).click()
    await setLayout(page, 'Painel')
    const origin = card(page, 'b')
    const initial = await snapshot(page)
    const rows = column(page, 0).getByRole('article')
    await expect(rows).toContainText(['Primeira', 'Segunda'])
    await pickUpOnBoard(page, origin)
    await page.keyboard.press('ArrowRight')
    await expect(column(page, 1)).toHaveClass(/columnDragOver/)
    await page.keyboard.press('ArrowLeft')
    await expect(column(page, 0)).toHaveClass(/columnDragOver/)
    await page.keyboard.press('Space')
    await expect(page.locator('[data-board-overlay]')).toHaveCount(0)
    await expect(origin).toBeFocused()
    await paint(page)
    expect(await snapshot(page)).toEqual(initial)
    await expect(rows).toContainText(['Primeira', 'Segunda'])
  } finally {
    await closeApp(h)
  }
})

test('E141: a data editada revela o cartão 51 no novo dia', async () => {
  const h = await upcomingBoard(49)
  try {
    const { page } = h
    const first = card(page, 'dia0')
    const due = first.getByRole('button', { name: /^Data:/ })
    const picker = dialog(page, 'Escolher data')
    const tomorrow = column(page, 1)
    await expect(tomorrow.getByRole('article')).toHaveCount(50)
    await due.press('Enter')
    await input(picker).fill('amanhã')
    await input(picker).press('Enter')
    await expect.poll(() => saved(page, 'dia0')).toMatchObject({ dueDate: dayInAppZone(1), dayOrder: null })
    await expect(tomorrow.getByRole('article')).toHaveCount(51, { timeout: 1600 })
    await expect(tomorrow.getByRole('article').last()).toHaveAttribute('data-task-focus', 'dia0')
    await expect(due).toBeFocused()
    await expect(due).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('Enter')
    await expect(input(picker)).toBeFocused()
    await page.keyboard.press('Escape')
    await page.keyboard.press('z')
    await expect(column(page, 0).locator('[data-task-focus="dia0"]')).toHaveCount(1)
    await expect(due).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E141: soltar sobre a barra vertical de outro dia não reagenda o cartão', async () => {
  const h = await upcomingBoard(25)
  try {
    const { page } = h
    await page.setViewportSize({ width: 1440, height: 650 })
    const tomorrow = column(page, 1)
    const scrollbar = () => card(page, 'dia1').evaluate(el => {
      const list = el.closest<HTMLElement>('[data-board-cards]')!
      const rect = list.getBoundingClientRect()
      const x = rect.left + list.clientLeft + list.clientWidth + 2
      const y = rect.top + rect.height / 2
      return { x, y, scrolls: list.scrollHeight > list.clientHeight, hit: document.elementFromPoint(x, y) === list }
    })
    const thumb = await scrollbar()
    expect(thumb).toMatchObject({ scrolls: true, hit: true })
    const initial = await snapshot(page)
    const [x, y, w] = await box(card(page, 'dia0'))
    await page.mouse.move(x + w / 2, y + 15)
    await page.mouse.down()
    await page.mouse.move(thumb.x, thumb.y, { steps: 14 })
    const drag = page.locator('[data-board-overlay]')
    await expect(drag).toHaveCount(1)
    await paint(page)
    expect(await scrollbar()).toEqual(thumb)
    await expect.soft(tomorrow).not.toHaveClass(/columnDragOver/, { timeout: 1250 })
    await page.mouse.up()
    await expect(drag).toHaveCount(0)
    expect(await snapshot(page)).toEqual(initial)
  } finally {
    await closeApp(h)
  }
})

for (const grouped of [true, false]) {
  test('E141: seta e confirmação no mesmo quadro anunciam o destino certo em ' + (grouped ? 'Em breve' : 'projeto'), async () => {
    const h = grouped ? await upcomingBoard() : await boardFixture()
    try {
      const { page } = h
      await page.setViewportSize({ width: 1440, height: 800 })
      const id = grouped ? 'dia0' : 'a'
      const first = card(page, id)
      const name = grouped ? 'Página 0' : 'Ler texto'
      const target = grouped ? 'Página 1' : 'Registro 1'
      await pickUpOnBoard(page, first)
      await expect(page.locator('[data-board-overlay]')).toHaveCount(1)
      await first.evaluate(el => {
        for (const key of ['ArrowRight', 'Enter']) {
          el.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }))
        }
      })
      await expect(column(page, 1).locator('[data-task-focus="' + id + '"]')).toHaveCount(1)
      await expect.poll(() => saved(page, id)).toMatchObject(grouped ? { dueDate: dayInAppZone(1) } : { sectionId: 's1' })
      await expect(page.locator('[aria-live]').filter({ hasText: name + ' solto' }))
        .toHaveText(name + ' solto sobre ' + target + '.', { timeout: 1800 })
      await expect(first).toBeFocused()
    } finally {
      await closeApp(h)
    }
  })
}

for (const shortcut of [true, false]) {
  test('E141: a mudança de dia preserva a origem de ' + (shortcut ? 'T' : 'Mais ações'), async () => {
    const h = await upcomingBoard()
    try {
      const { page } = h
      const first = card(page, 'dia0')
      const control = shortcut ? first : more(first)
      if (shortcut) {
        await first.press('t')
        const picker = dialog(page, 'Escolher data')
        await input(picker).fill('amanhã')
        await input(picker).press('Enter')
      } else {
        await first.hover()
        await control.click()
        await page.getByRole('menuitem', { name: /^Amanhã/ }).click()
      }
      await expect.poll(() => saved(page, 'dia0')).toMatchObject({ dueDate: dayInAppZone(1) })
      await expect(column(page, 1).locator('[data-task-focus="dia0"]')).toHaveCount(1)
      await expect(control).toBeFocused({ timeout: 1600 })
      await expect(control).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('Enter')
      if (shortcut) await expect(dialog(page, 'Detalhes da tarefa')).toBeVisible()
      else await expect(page.getByRole('menu', { name: 'Ações da tarefa' })).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })
}

for (const grouped of [true, false]) {
  test('E141: a seta lateral revela a 12ª linha em ' + (grouped ? 'Em breve' : 'projeto'), async () => {
    const data = new BackupBuilder()
      .project('p', 'Projeto de teste', { view_style: 'board' })
      .section('s', 'p', 'Revisão')
    for (let i = 1; i <= 15; i++) {
      for (const offset of [0, 1]) {
        data.task(offset + '-' + i, 'Leitura ' + offset + '-' + i, {
          project_id: 'p', section_id: offset ? 's' : null, child_order: i,
          due_date: dayInAppZone(offset), day_order: i
        })
      }
    }
    const h = await project(data)
    try {
      const { page } = h
      if (grouped) {
        await page.getByRole('complementary').getByRole('button', { name: /^Em breve/ }).click()
        await setLayout(page, 'Painel')
      }
      await page.setViewportSize({ width: 751, height: 550 })
      const first = card(page, '0-12')
      const dest = card(page, '1-12')
      const marker = page.locator('[data-board-overlay]')
      const initial = await snapshot(page)
      await first.scrollIntoViewIfNeeded()
      await expect(first).toBeInViewport({ ratio: 1 })
      await expect(dest).not.toBeInViewport()
      const origin = column(page, 0).locator('[data-board-cards]')
      const scrollTop = await origin.evaluate(el => el.scrollTop)
      await pickUpOnBoard(page, first)
      await page.keyboard.press('ArrowRight')
      await expect(column(page, 1)).toHaveClass(/columnDragOver/)
      await expect.soft(dest).toBeInViewport({ ratio: 1, timeout: 1500 })
      await expect.soft(marker).toBeInViewport({ ratio: 1, timeout: 1500 })
      const aligned = async (id: string) => {
        const target = card(page, id)
        await expect(target).toBeInViewport({ ratio: 1 })
        // The card moves to fill the gap when returning to the original
        // column. Compare the overlay with its untransformed slot.
        await expect.poll(() => target.evaluate(el => {
          const { x, y } = el.getBoundingClientRect()
          const transform = getComputedStyle(el).transform
          const matrix = new DOMMatrixReadOnly(transform === 'none' ? undefined : transform)
          const overlay = document.querySelector('[data-board-overlay]')!.getBoundingClientRect()
          return Math.abs(overlay.x - x + matrix.m41) + Math.abs(overlay.y - y + matrix.m42)
        })).toBeLessThanOrEqual(2)
      }
      await aligned('1-12')
      await page.keyboard.press('ArrowDown')
      await aligned('1-13')
      expect(await origin.evaluate(el => el.scrollTop)).toBe(scrollTop)
      await page.keyboard.press('ArrowLeft')
      await aligned('0-13')
      await page.keyboard.press('Escape')
      await expect(first).toBeFocused()
      await expect(first).toBeInViewport({ ratio: 1 })
      expect(await snapshot(page)).toEqual(initial)
    } finally {
      await closeApp(h)
    }
  })
}

test('E141: o cabeçalho do dia não insere a tarefa antes de outra encoberta', async () => {
  const h = await upcomingBoard(25)
  try {
    const { page } = h
    await page.setViewportSize({ width: 1440, height: 650 })
    const first = card(page, 'dia1')
    const header = column(page, 1).locator(':scope > div').first()
    await first.evaluate(el => {
      const area = [...el.closest('section')!.querySelectorAll('div')]
        .find(n => n.contains(el) && getComputedStyle(n).overflowY === 'auto')!
      area.scrollTop = 44
    })
    await paint(page)
    const [x, y, w] = await box(card(page, 'extra1'))
    await page.mouse.move(x + w / 2, y + 12)
    await page.mouse.down()
    await page.mouse.move(x + w / 2, y + 28, { steps: 5 })
    await expect(page.locator('[data-board-overlay]')).toBeVisible()
    const rect = await header.evaluate(el => {
      const r = el.getBoundingClientRect()
      const x = r.x + r.width / 2
      const y = r.y + r.height / 2
      return { x, y, hit: el.contains(document.elementFromPoint(x, y)) }
    })
    expect(rect.hit).toBe(true)
    const [, firstY] = await box(first)
    expect(firstY).toBeLessThan(rect.y)
    expect(firstY + (await box(first))[3]).toBeGreaterThan(rect.y)
    await releaseWithoutPaint(header)
    await page.mouse.up()
    await expect(page.locator('[data-board-overlay]')).toHaveCount(0)
    const rows = column(page, 1).getByRole('article')
    await expect(rows.last()).toHaveAttribute('data-task-focus', 'extra1', { timeout: 1700 })
    await expect(rows.first()).toHaveAttribute('data-task-focus', 'dia1')
    await page.keyboard.press('z')
    await expect(rows.nth(2)).toHaveAttribute('data-task-focus', 'extra1')
  } finally {
    await closeApp(h)
  }
})

test('E141: pressionar Data e soltar no fundo do mesmo cartão não abre a tarefa', async () => {
  const h = await boardFixture()
  try {
    const { page } = h
    const first = card(page)
    await first.hover()
    const [x, y, w, height] = await box(button(first, 'Data: Hoje'))
    const [left, top, width, cardHeight] = await box(first)
    const dest = { x: left + width - 7, y: top + cardHeight - 7 }
    expect(await first.evaluate((el, point) => {
      const node = document.elementFromPoint(point.x, point.y)
      return el.contains(node) && !node?.closest('button')
    }, dest)).toBe(true)
    const before = await snapshot(page)
    await page.mouse.move(x + w / 2, y + height / 2)
    await page.mouse.down()
    await page.mouse.move(dest.x, dest.y, { steps: 5 })
    await expect(page.locator('[data-board-overlay]')).toHaveCount(0)
    await page.mouse.up()
    await paint(page)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(await snapshot(page)).toEqual(before)
    await page.mouse.click(dest.x, dest.y)
    await expect(dialog(page, 'Detalhes da tarefa')).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

for (const together of [false, true]) {
  test('E141: o foco acompanha a subtarefa ao ' + (together ? 'sair do cartão da tarefa principal' : 'voltar ao cartão da tarefa principal'), async () => {
    const h = await project(new BackupBuilder().project('p', 'Projeto de teste')
      .task('pai', 'Preparar relatório', { project_id: 'p', due_date: dayInAppZone(1) })
      .task('filha', 'Anotar resultados', {
        project_id: 'p', due_date: dayInAppZone(together ? 1 : 0), parent_id: 'pai', day_order: 1
      })
      .task('outra', 'Revisar notas', { project_id: 'p', due_date: todayInAppZone(), day_order: 2 }))
    try {
      const { page } = h
      await page.getByRole('complementary').getByRole('button', { name: /^Em breve/ }).click()
      await setLayout(page, 'Painel')
      const child = card(page, 'filha')
      const nested = card(page, 'pai').locator('button[data-task-focus="filha"]')
      const picker = dialog(page, 'Escolher data')
      if (together) await nested.press('t')
      else await child.getByRole('button', { name: /^Data:/ }).press('Enter')
      await input(picker).fill(together ? 'hoje' : 'amanhã')
      await input(picker).press('Enter')
      const next = together ? child : nested
      await expect.poll(() => saved(page, 'filha')).toMatchObject({ dueDate: dayInAppZone(together ? 0 : 1), parentId: 'pai' })
      await expect(next).toBeVisible()
      await expect(next).toBeFocused({ timeout: 1600 })
      await page.keyboard.press('Enter')
      await expect(dialog(page, 'Detalhes da tarefa').getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveText('Anotar resultados')
    } finally {
      await closeApp(h)
    }
  })
}
