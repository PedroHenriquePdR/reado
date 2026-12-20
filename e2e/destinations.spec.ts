import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { IPC } from '../src/shared/ipc'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { closeApp, createProfile, hold, launchApp, openPanel, runBackupImport } from './helpers'

const button = (scope: Locator | Page, name: string) => scope.getByRole('button', { name, exact: true })
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true })
const option = (scope: Locator | Page, name: string) => scope.getByRole('option', { name, exact: true })
const details = (page: Page) => dialog(page, 'Detalhes da tarefa')
const labels = (page: Page) => dialog(page, 'Etiquetas')
const priority = (page: Page) => dialog(page, 'Prioridade')
const move = (page: Page) => dialog(page, 'Mover tarefa')
const row = (page: Page, id = 'a') => page.locator('[data-task-id="' + id + '"] [data-row-focus]')
const dimensions = (l: Locator) => l.evaluate(node => {
  const { width, height } = node.getBoundingClientRect()
  return [width, height].map(Math.round)
})
const base = (theme: 'light' | 'dark' = 'light') => new BackupBuilder()
  .setting('language', 'pt-BR').setting('theme', theme)
  .project('n', 'Norte').project('s', 'Sul')
  .project('one', 'Equipe', { parent_id: 'n' }).project('two', 'Equipe', { parent_id: 's' })
  .section('c', 'one', 'Revisão').section('d', 'two', 'Revisão').section('e', 'two', 'Aprovação')
  .label('x', 'Saúde').label('y', 'Casa')
  .task('a', 'Primeira tarefa', { priority: 2 })
  .task('b', 'Segunda tarefa')
  .task('child', 'Tarefa filha', { parent_id: 'a' })
  .task('p', 'Projeto aberto', { project_id: 'two', section_id: 'd' })

async function open(data = base()) {
  const profile = createProfile()
  const file = join(profile, 'destinos.json')
  writeFileSync(file, data.toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile, { env: { READO_LANGUAGE: '' } })
  h.page.setDefaultTimeout(2900)
  await h.page.setViewportSize({ width: 1440, height: 900 })
  return h
}

async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const result = await (window as unknown as { rea: DesktopApi }).rea.bootstrap()
    if (!result.ok) throw new Error(result.error)
    return result.data
  })
}
const saved = async (page: Page, id = 'a') => (await snapshot(page)).tasks.find(task => task.id === id)

async function quick(page: Page, content: string) {
  await page.keyboard.press('q')
  const box = dialog(page, 'Adicionar tarefa')
  const title = box.getByRole('textbox', { name: 'Adicionar tarefa', exact: true })
  if (content) await title.fill(content)
  const plus = async (name: string) => {
    await button(box, 'Ações da tarefa').click()
    await page.getByRole('menu', { name: 'Ações da tarefa' }).getByRole('menuitem', { name }).click()
  }
  return { title, box, plus }
}

async function chooseSecond(page: Page) {
  const q = await quick(page, 'Resolver #equ')
  const list = q.box.getByRole('listbox', { name: 'Sugestões' })
  const rows = list.getByRole('option').filter({ hasText: 'Equipe' })
  await expect(rows).toHaveCount(2)
  await rows.nth(1).click()
  await expect(q.title).toBeFocused()
  return q
}

test('E149: o segundo projeto homônimo conserva seu ID depois de editar o título e escolher a seção', async () => {
  const h = await open()
  try {
    const { page } = h
    const { title, box } = await chooseSecond(page)
    await page.keyboard.press('Home')
    await page.keyboard.type('Nota ')
    await page.keyboard.press('End')
    await page.keyboard.type('/Rev')
    await box.getByRole('option', { name: 'Revisão', exact: true }).click()
    await title.press('Enter')
    await expect(box).toBeHidden()
    const after = await snapshot(page)
    expect(after.tasks.find(t => t.content === 'Nota Resolver')).toMatchObject({ projectId: 'two', sectionId: 'd' })
    expect(after.projects.filter(p => p.name === 'Equipe')).toHaveLength(2)
    expect(after.sections.filter(s => s.name === 'Revisão')).toHaveLength(2)
  } finally {
    await closeApp(h)
  }
})

test('E149: busca de seção usa a identidade escolhida, inclusive ao colar outras tarefas', async () => {
  const h = await open()
  try {
    const { page } = h
    const { title, box } = await chooseSecond(page)
    await page.keyboard.type('/Apro')
    await option(box, 'Aprovação').click()
    await h.app.evaluate(({ clipboard }) => clipboard.writeText('Uma\nDuas #Norte'))
    await title.press('Control+v')
    await button(page.getByRole('alertdialog'), 'Uma por linha').click()
    await expect(box).toBeHidden()
    const after = await snapshot(page)
    expect(after.tasks.find(t => t.content === 'Uma')).toMatchObject({ projectId: 'two', sectionId: 'e' })
    expect(after.tasks.find(t => t.content === 'Duas')).toMatchObject({ projectId: 'n', sectionId: null })
    expect(after.sections).toHaveLength(3)
  } finally {
    await closeApp(h)
  }
})

test('E149: sugestões pelo texto flutuam sobre o rodapé e rolam sem perder o foco', async () => {
  const data = base()
  for (let i = 0; i < 24; i++) data.project('m' + i, 'Oficina ' + i)
  const h = await open(data)
  try {
    const { page } = h
    const { title, box } = await quick(page, 'Rever #')
    const list = box.getByRole('listbox', { name: 'Sugestões' })
    await expect(list).toBeVisible()
    await expect.poll(() => dimensions(box), { timeout: 1500 }).toEqual([580, 97])
    // The dialog can reach its final size before animationend repositions the picker.
    await expect.poll(() => dimensions(list), { timeout: 1500 }).toEqual([546, 160])
    const rows = list.getByRole('option')
    await expect(rows.first()).toHaveText('Entrada')
    await expect(rows.filter({ hasText: 'Equipe' })).toContainText([/Norte/, /Sul/])
    expect((await dimensions(rows.first()))[1]).toBe(33)
    await page.keyboard.press('ArrowUp')
    await expect(rows.last()).toHaveAttribute('aria-selected', 'true')
    await expect(rows.last()).toBeInViewport({ ratio: 0.98 })
    await expect(title).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(list).toBeHidden()
    await expect(box).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

for (const theme of ['light', 'dark'] as const) {
  test('E149: o seletor de prioridade no Q começa na atual e devolve o foco em ' + theme, async () => {
    const h = await open(base(theme))
    try {
      const { page } = h
      const { box, title, plus } = await quick(page, 'Intenção')
      await plus('Prioridade')
      const panel = priority(page)
      await expect(panel).toBeVisible({ timeout: 1500 })
      const list = panel.getByRole('listbox')
      await expect(list).toBeFocused()
      const options = list.getByRole('option')
      await expect(options).toHaveCount(4)
      expect((await dimensions(panel))[1]).toBe(130)
      await expect(panel).toHaveCSS('border-radius', '12px')
      const active = option(list, 'Prioridade 4')
      await expect(active).toHaveAttribute('aria-selected', 'true')
      expect((await dimensions(active))[1]).toBe(32)
      expect(await dimensions(active.locator('svg').first())).toEqual([24, 24])
      await page.keyboard.press('ArrowUp')
      await page.keyboard.press('Escape')
      await expect(title).toBeFocused()
      await expect(title).toHaveJSProperty('textContent', 'Intenção')
      await button(box, 'Prioridade').click()
      await page.keyboard.press('Home')
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('Enter')
      await expect(title).toBeFocused()
      await expect(title).toHaveJSProperty('textContent', 'Intenção')
      await title.press('Enter')
      await expect(box).toBeHidden()
      expect((await snapshot(page)).tasks.find(t => t.content === 'Intenção')?.priority).toBe(2)
    } finally {
      await closeApp(h)
    }
  })

  test('E149: seletor de projeto na Adição rápida e pesquisa por ancestral em ' + theme, async () => {
    const data = base(theme)
    for (let i = 0; i < 24; i++) data.project('m' + i, 'Oficina ' + i)
    const h = await open(data)
    try {
      const { page } = h
      const { title, box, plus } = await quick(page, 'Checar')
      await plus('Projeto')
      const panel = move(page)
      await expect(panel).toBeVisible({ timeout: 1500 })
      const input = panel.getByRole('combobox')
      await expect(input).toBeFocused()
      await expect.poll(() => dimensions(panel)).toEqual([302, 351])
      expect(await dimensions(panel.getByRole('listbox'))).toEqual([300, 300])
      await expect(input).toHaveCSS('font-size', '14px')
      await input.press('End')
      await expect(panel.getByRole('option').last()).toBeInViewport({ ratio: 0.98 })
      await input.fill('revisao')
      const options = panel.getByRole('option').filter({ hasText: 'Revisão' })
      await expect(options).toContainText([/Norte.*Equipe/, /Sul.*Equipe/])
      await options.last().click()
      await expect(panel).toBeHidden()
      await expect(title).toBeFocused()
      await expect(title).toHaveJSProperty('textContent', 'Checar')
      await expect(button(box, 'Projeto').locator('..')).toContainText('Revisão')
      await title.press('Enter')
      await expect(box).toBeHidden()
      expect((await snapshot(page)).tasks.find(t => t.content === 'Checar')).toMatchObject({ projectId: 'two', sectionId: 'd' })
    } finally {
      await closeApp(h)
    }
  })

  test('E149: etiquetas do Q aguardam a criação, inclusive uma inédita em ' + theme, async () => {
    const h = await open(base(theme))
    try {
      const { page } = h
      const { title, box, plus } = await quick(page, 'Prova')
      await plus('Etiquetas')
      const panel = labels(page)
      await expect(panel).toBeVisible({ timeout: 1500 })
      const input = panel.getByRole('combobox')
      await expect(input).toBeFocused()
      await expect.poll(() => dimensions(panel)).toEqual([302, 115])
      await input.fill('saude')
      await expect(panel.getByRole('option')).toHaveText(['Saúde'])
      await input.press('Enter')
      await expect(option(panel, 'Saúde')).toHaveAttribute('aria-selected', 'true')
      await input.fill('Nova etiqueta')
      await input.press('Enter')
      await expect(option(panel, 'Nova etiqueta')).toHaveAttribute('aria-selected', 'true')
      expect((await snapshot(page)).labels).toHaveLength(2)
      await input.press('Escape')
      await expect(box).toBeVisible()
      await title.press('Enter')
      await expect(box).toBeHidden()
      const state = await snapshot(page)
      const added = state.labels.find(label => label.name === 'Nova etiqueta')
      expect(added).toBeDefined()
      expect(state.tasks.find(t => t.content === 'Prova')?.labelIds.slice().sort()).toEqual(['x', added!.id].sort())
    } finally {
      await closeApp(h)
    }
  })
}

test('E149: l abre as etiquetas por cima do painel e cada Esc fecha somente uma camada', async () => {
  const h = await open()
  try {
    const { page } = h
    await row(page).press('l')
    await expect(labels(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(labels(page)).toBeHidden()
    await expect(details(page)).toBeVisible({ timeout: 1600 })
    await expect(button(details(page), 'Etiquetas')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(details(page)).toBeHidden()
    await expect(row(page)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E149: duas etiquetas marcadas em sequência aguardam a gravação sem apagar a primeira', async () => {
  const h = await open()
  try {
    const { page } = h
    const panel = await openPanel(page, 'Primeira tarefa')
    const gate = await hold(h, page, IPC.taskUpdate)
    await button(panel, 'Etiquetas').click()
    await option(labels(page), 'Casa').click()
    await gate.request()
    const change = await gate.input() as Parameters<DesktopApi['tasks']['update']>[0]
    expect(change).toMatchObject({ id: 'a', labelIds: ['y'] })
    await option(labels(page), 'Saúde').click()
    expect(await gate.count()).toBe(1)
    await gate.release()
    const result = await page.evaluate(patch =>
      (window as unknown as { rea: DesktopApi }).rea.tasks.update(patch), change)
    expect(result.ok).toBe(true)
    await gate.reply(result)
    await expect.poll(async () => (await saved(page))?.labelIds.slice().sort()).toEqual(['x', 'y'])
    await expect(option(labels(page), 'Saúde')).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Escape')
    await expect(button(panel, 'Remover etiqueta Casa')).toBeVisible()
    await expect(button(panel, 'Remover etiqueta Saúde')).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E149: uma alteração de etiquetas em outra janela prevalece sobre a seleção atrasada', async () => {
  const h = await open()
  try {
    const { page } = h
    const panel = await openPanel(page, 'Primeira tarefa')
    const gate = await hold(h, page, IPC.taskUpdate)
    await button(panel, 'Etiquetas').click()
    await option(labels(page), 'Casa').click()
    await gate.request()
    const change = await gate.input() as Parameters<DesktopApi['tasks']['update']>[0]
    await gate.release()
    const reply = await page.evaluate(async choice => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const remote = await api.tasks.update({ id: 'a', labelIds: ['x'] })
      if (!remote.ok) throw new Error(remote.error)
      return api.tasks.update(choice)
    }, change)
    await gate.reply(reply)
    expect(reply).toMatchObject({ ok: false, code: 'task.editConflict' })
    expect((await saved(page))?.labelIds).toEqual(['x'])
    await expect(option(labels(page), 'Saúde')).toHaveAttribute('aria-selected', 'true')
    await expect(option(labels(page), 'Casa')).toHaveAttribute('aria-selected', 'false')
  } finally {
    await closeApp(h)
  }
})

test('E149: prioridade atual nos Detalhes e no editor, Esc e confirmação em uma ação', async () => {
  const h = await open()
  try {
    const { page } = h
    const panel = await openPanel(page, 'Primeira tarefa')
    await button(panel, 'Prioridade: P2').click()
    await expect(option(priority(page), 'Prioridade 2')).toHaveAttribute('aria-selected', 'true', { timeout: 1400 })
    await page.keyboard.press('End')
    await page.keyboard.press('Escape')
    await expect(button(panel, 'Prioridade: P2')).toBeFocused()
    await page.keyboard.press('Escape')
    await row(page).press('Control+e')
    const edit = page.getByRole('form', { name: 'Editar tarefa' })
    await button(edit, 'Prioridade').click()
    await expect(option(priority(page), 'Prioridade 2')).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('3')
    await expect(priority(page)).toBeHidden()
    expect((await saved(page))?.priority).toBe(2)
    await button(edit, 'Salvar alterações').click()
    await expect.poll(async () => (await saved(page))?.priority).toBe(3)
    await page.keyboard.press('Control+z')
    await expect.poll(async () => (await saved(page))?.priority).toBe(2)
  } finally {
    await closeApp(h)
  }
})

test('E149: Mover para conserva o menu e volta ao mesmo item ao cancelar', async () => {
  const data = base()
  for (let i = 0; i < 19; i++) data.project('m' + i, 'Oficina ' + i)
  const h = await open(data)
  try {
    const { page } = h
    await row(page).click({ button: 'right' })
    const action = page.getByRole('menuitem', { name: 'Mover para…' })
    await action.click()
    const popup = move(page)
    await expect(popup).toBeVisible()
    const field = popup.getByRole('combobox')
    await expect(field).toBeFocused()
    await expect(action).toBeVisible({ timeout: 1350 })
    expect(await dimensions(popup)).toEqual([302, 351])
    await field.press('End')
    await expect(popup.getByRole('option').last()).toBeInViewport({ ratio: 0.98 })
    await field.press('Escape')
    await expect(popup).toBeHidden()
    await expect(action).toBeFocused()
    await action.press('Enter')
    await field.fill('revisao')
    const sections = popup.getByRole('option').filter({ hasText: 'Revisão' })
    await expect(sections).toContainText([/Norte.*Equipe/, /Sul.*Equipe/])
    await sections.last().click()
    await expect(popup).toBeHidden()
    await expect(action).toBeHidden()
    await expect.poll(async () => (await saved(page))?.sectionId).toBe('d')
    expect(await saved(page, 'child')).toMatchObject({ projectId: 'two', sectionId: 'd', parentId: 'a' })
    expect(await saved(page, 'b')).toMatchObject({ projectId: null, sectionId: null })
    await page.keyboard.press('Control+z')
    await expect.poll(async () => (await saved(page))?.projectId).toBeNull()
    expect((await saved(page, 'child'))?.sectionId).toBeNull()
  } finally {
    await closeApp(h)
  }
})

test('E149: busca de destino mantém a seção atual visível e alcança o fim sem mover por engano', async () => {
  const data = base()
  for (let i = 0; i < 27; i++) data.section('s' + i, 'two', 'Etapa ' + i)
  data.task('late', 'Chegada', { project_id: 'two', section_id: 's26' })
  const h = await open(data)
  try {
    const { page } = h
    await page.getByRole('complementary').getByRole('button', { name: /^Sul/ }).first().click()
    const project = page.getByRole('complementary').getByRole('button', { name: /^Equipe/ }).last()
    await project.click()
    await row(page, 'late').press('v')
    const popup = move(page)
    const field = popup.getByRole('combobox')
    await expect(field).toBeFocused()
    const active = popup.getByRole('option', { selected: true })
    await expect(active).toContainText('Etapa 26', { timeout: 1700 })
    await expect(active).toBeInViewport({ ratio: 0.98 })
    await field.fill('zzzzzz')
    await expect(field).not.toHaveAttribute('aria-activedescendant', /.+/)
    await field.press('ArrowDown')
    await field.press('Enter')
    await expect(popup).toBeVisible()
    await field.fill('')
    await field.press('Home')
    await expect(active).toContainText('Entrada')
    await field.press('End')
    await expect(active).toHaveText(/Etapa 26/)
    await field.press('Escape')
    expect((await saved(page, 'late'))?.sectionId).toBe('s26')
  } finally {
    await closeApp(h)
  }
})

test('E149: trocar de submenu para uma lista só de avisos não herda posição nem ação', async () => {
  const h = await open()
  try {
    const { page } = h
    await page.getByRole('complementary').getByRole('button', { name: /^Norte/ }).first().click()
    await page.setViewportSize({ width: 600, height: 480 })
    await button(page.getByRole('main'), 'Ações do projeto').click()
    const project = page.getByRole('menu', { name: 'Ações do projeto', exact: true })
    const templates = project.getByRole('menuitem', { name: 'Aplicar um modelo' })
    const transfer = project.getByRole('menuitem', { name: 'Importar e exportar' })
    await transfer.click()
    const sub = page.getByRole('menu', { name: 'Importar e exportar' })
    await expect(sub).toBeVisible()
    await page.keyboard.press('End')
    await expect(sub.getByRole('menuitem').last()).toBeFocused()
    await templates.hover()
    const empty = page.getByRole('menu', { name: 'Aplicar um modelo' })
    await expect(empty).toBeVisible()
    await expect(empty.getByRole('menuitem')).toHaveAttribute('aria-disabled', 'true')
    await expect(empty).toBeFocused({ timeout: 1600 })
    await expect(empty).toBeInViewport({ ratio: 0.99 })
    await page.keyboard.press('Enter')
    await expect(empty).toBeVisible()
    await page.keyboard.press('ArrowLeft')
    await expect(empty).toBeHidden()
    await expect(templates).toBeFocused()
    await templates.press('ArrowRight')
    await expect(empty).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(templates).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(project).toBeHidden()
  } finally {
    await closeApp(h)
  }
})

for (const empty of [false, true]) {
  const title = empty ? 'Aplicar um modelo' : 'Importar e exportar'
  test('E157c: clicar no item que já abriu o submenu mantém o foco em ' + title, async () => {
    const h = await open()
    try {
      const { page } = h
      await page.getByRole('complementary').getByRole('button', { name: /^Norte/ }).first().click()
      await page.setViewportSize({ width: 600, height: 480 })
      await button(page.getByRole('main'), 'Ações do projeto').click()
      const menu = page.getByRole('menu', { name: 'Ações do projeto', exact: true })
      const trigger = menu.getByRole('menuitem', { name: title })
      const sub = page.getByRole('menu', { name: title, exact: true })
      const first = sub.getByRole('menuitem').first()
      const last = sub.getByRole('menuitem').last()
      // Reproduce a real hover before the browser tries to focus the button on mousedown.
      await trigger.hover()
      await expect(empty ? sub : first).toBeFocused()
      if (!empty) {
        await page.keyboard.press('End')
        await expect(last).toBeFocused()
      }
      await trigger.click()
      await expect(empty ? sub : last).toBeFocused({ timeout: 1700 })
      await page.keyboard.press(empty ? 'Enter' : 'Home')
      await expect(empty ? sub : first).toBeFocused()
      await page.keyboard.press('ArrowLeft')
      await expect(sub).toBeHidden()
      await expect(trigger).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(menu).toBeHidden()
    } finally {
      await closeApp(h)
    }
  })
}

test('E149: escolhas em lote identificam o projeto e a seção por caminho', async () => {
  const h = await open()
  try {
    const { page } = h
    await row(page).press('x')
    await row(page, 'b').press('x')
    const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
    await button(bar, 'Mover para…').click()
    const bulk = dialog(page, 'Mover tarefas')
    await bulk.getByRole('combobox', { name: 'Projeto' }).click()
    const list = bulk.getByRole('listbox')
    await expect(list).toBeVisible({ timeout: 1450 })
    const projects = list.getByRole('option').filter({ hasText: 'Equipe' })
    await expect(projects).toContainText([/Norte/, /Sul/])
    await projects.last().click()
    await bulk.getByRole('combobox', { name: 'Seção' }).click()
    await option(bulk, 'Revisão').click()
    await button(bulk, 'Mover').click()
    await expect(bulk).toBeHidden()
    await expect.poll(async () => (await saved(page, 'b'))?.sectionId).toBe('d')
    for (const id of ['a', 'child', 'b']) expect(await saved(page, id)).toMatchObject({ projectId: 'two', sectionId: 'd' })
    await page.keyboard.press('Control+z')
    await expect.poll(async () => (await saved(page, 'b'))?.sectionId).toBeNull()
    for (const id of ['a', 'child', 'b']) expect(await saved(page, id)).toMatchObject({ projectId: null, sectionId: null })
  } finally {
    await closeApp(h)
  }
})

test('E149: ao descartar as escolhas antes de digitar, nenhuma etiqueta, projeto ou tarefa é criada', async () => {
  const h = await open()
  try {
    const { page } = h
    const { box, plus } = await quick(page, '')
    await plus('Projeto')
    const search = move(page).getByRole('combobox')
    await search.fill('Planejamento inédito')
    await search.press('Enter')
    await expect(box).toContainText('Planejamento inédito')
    await plus('Etiquetas')
    const input = labels(page).getByRole('combobox')
    await input.fill('Nova')
    await input.press('Enter')
    await input.press('Escape')
    await page.keyboard.press('Escape')
    await button(page.getByRole('alertdialog', { name: 'Descartar a tarefa?' }), 'Descartar').click()
    await expect(box).toBeHidden()
    const state = await snapshot(page)
    expect(state.projects).toHaveLength(4)
    expect(state.labels).toHaveLength(2)
    expect(state.tasks).toHaveLength(4)
    const next = await quick(page, 'Sem destino')
    await expect(next.box).toContainText('Entrada')
    await next.title.press('Enter')
    await expect(next.box).toBeHidden()
    expect((await snapshot(page)).tasks.find(t => t.content === 'Sem destino'))
      .toMatchObject({ priority: 4, projectId: null, sectionId: null, labelIds: [] })
  } finally {
    await closeApp(h)
  }
})

test('E149: escolher a Entrada a partir de outro projeto funciona pela lista de texto e pelo botão', async () => {
  const h = await open()
  try {
    const { page } = h
    await page.getByRole('complementary').getByRole('button', { name: /^Norte/ }).first().click()
    const first = await quick(page, 'Por texto #Ent')
    await option(first.box, 'Entrada').click()
    await expect(first.title).toHaveJSProperty('textContent', 'Por texto ')
    await first.title.press('Enter')
    await expect(first.box).toBeHidden()
    const second = await quick(page, 'Pela barra')
    await expect(button(second.box, 'Projeto').locator('..')).toContainText('Norte')
    await button(second.box, 'Projeto').click()
    await option(move(page), 'Entrada').click()
    await second.title.press('Enter')
    await expect(second.box).toBeHidden()
    const tasks = (await snapshot(page)).tasks
    for (const content of ['Por texto', 'Pela barra']) {
      expect(tasks.find(t => t.content === content)).toMatchObject({ projectId: null, sectionId: null })
    }
  } finally {
    await closeApp(h)
  }
})

test('E149: a seleção de uma segunda seção homônima sobrevive à edição pelo título', async () => {
  const h = await open(base().section('f', 'n', 'Conferir').section('g', 'n', 'Conferir'))
  try {
    const { page } = h
    const { title, box } = await quick(page, 'Olhar #Norte /Con')
    const list = box.getByRole('listbox', { name: 'Sugestões' })
    const matches = list.getByRole('option').filter({ hasText: 'Conferir' })
    await expect(matches).toHaveCount(2)
    await matches.last().click()
    await page.keyboard.press('Home')
    await page.keyboard.type('Nova ')
    await title.press('Enter')
    await expect(box).toBeHidden()
    expect((await snapshot(page)).tasks.find(t => t.content === 'Nova Olhar'))
      .toMatchObject({ projectId: 'n', sectionId: 'g' })
  } finally {
    await closeApp(h)
  }
})

test('E149: prioridades e etiquetas escolhidas na barra se combinam com o texto e a colagem', async () => {
  const h = await open()
  try {
    const { page } = h
    const { box, title, plus } = await quick(page, 'Base @casa')
    await plus('Prioridade')
    await priority(page).getByRole('listbox').press('2')
    await plus('Etiquetas')
    const panel = labels(page)
    await expect(option(panel, 'Casa')).toHaveAttribute('aria-selected', 'true')
    await option(panel, 'Casa').click()
    await option(panel, 'Saúde').click()
    await page.keyboard.press('Escape')
    await h.app.evaluate(({ clipboard }) => clipboard.writeText('Leitura\nCaderno p1 @casa'))
    await title.press('Control+v')
    await button(page.getByRole('alertdialog'), 'Uma por linha').click()
    await expect(box).toBeHidden()
    const { tasks } = await snapshot(page)
    expect(tasks.find(t => t.content === 'Leitura')).toMatchObject({ priority: 2, labelIds: ['x'] })
    const own = tasks.find(t => t.content === 'Caderno')
    expect(own?.labelIds.slice().sort()).toEqual(['x', 'y'])
    expect(own?.priority).toBe(1)
  } finally {
    await closeApp(h)
  }
})

async function secondWindow(h: Awaited<ReturnType<typeof open>>) {
  const pending = h.app.waitForEvent('window')
  await h.page.evaluate(async () => {
    const result = await (window as unknown as { rea: DesktopApi }).rea.desktop.openWindow('inbox')
    if (!result.ok) throw new Error(result.error)
  })
  const page = await pending
  await expect(row(page)).toBeVisible()
  return page
}

test('E149: recusar o envio não deixa projetos novos e repetir não cria homônimos', async () => {
  const h = await open()
  try {
    const { page } = h
    const { box, plus, title } = await quick(page, 'Rever @' + 'a'.repeat(201) + ' ')
    await plus('Projeto')
    const input = move(page).getByRole('combobox')
    await input.fill('Planejamento inédito')
    await input.press('Enter')
    const send = button(box, 'Adicionar tarefa')
    for (let i = 0; i < 2; i++) {
      await send.click()
      await expect(title).toBeFocused()
      await expect(send).toBeEnabled()
      expect((await snapshot(page)).projects).toHaveLength(4)
    }
    await title.fill('Rever plano')
    await send.click()
    await expect(box).toBeHidden()
    const state = await snapshot(page)
    const project = state.projects.find(item => item.name === 'Planejamento inédito')
    expect(state.projects).toHaveLength(5)
    expect(state.tasks.find(item => item.content === 'Rever plano')?.projectId).toBe(project?.id)
    await page.keyboard.press('Control+z')
    await expect.poll(async () => (await snapshot(page)).projects.length).toBe(4)
  } finally {
    await closeApp(h)
  }
})

test('E149: a barra troca o destino do texto sem perder o projeto ao digitar a seção', async () => {
  const h = await open()
  try {
    const { page } = h
    const { box, plus, title } = await quick(page, 'Rever #Equipe ')
    await plus('Projeto')
    const panel = move(page)
    await panel.getByRole('combobox').fill('Equipe')
    await panel.getByRole('option').filter({ hasText: 'Equipe' }).filter({ hasText: 'Sul' }).first().click()
    await expect(title).toBeFocused()
    await page.keyboard.press('End')
    await page.keyboard.type(' /Apro')
    await option(box, 'Aprovação').click({ timeout: 1600 })
    await title.press('Enter')
    await expect(box).toBeHidden()
    const last = await snapshot(page)
    expect(last.tasks.find(t => t.content === 'Rever')).toMatchObject({ projectId: 'two', sectionId: 'e' })
    expect(last.sections).toHaveLength(3)
  } finally {
    await closeApp(h)
  }
})

test('E149: a prévia do Q distingue equipes com o mesmo nome de seção', async () => {
  const h = await open()
  try {
    const { page } = h
    const { box, plus } = await quick(page, 'Revisar')
    await plus('Projeto')
    const panel = move(page)
    await panel.getByRole('combobox').fill('Revisão')
    await panel.getByRole('option').filter({ hasText: 'Revisão' }).last().click()
    await expect(box).toContainText(/Sul.*Equipe.*Revisão/, { timeout: 1400 })
  } finally {
    await closeApp(h)
  }
})

test('E149: uma etiqueta excluída ainda pode ser retirada do rascunho', async () => {
  const h = await open()
  try {
    const { page } = h
    const other = await secondWindow(h)
    const { box, plus, title } = await quick(page, 'Preparar texto')
    await plus('Etiquetas')
    await option(labels(page), 'Casa').click()
    await expect(option(labels(page), 'Casa')).toHaveAttribute('aria-selected', 'true')
    expect(await other.evaluate(async () => (await (window as unknown as { rea: DesktopApi }).rea.labels.delete('y')).ok)).toBe(true)
    const stale = labels(page).getByRole('option', { name: /Casa.*indisponível/i })
    await expect(stale).toBeVisible({ timeout: 2000 })
    await stale.click()
    await expect(stale).toHaveCount(0)
    await page.keyboard.press('Escape')
    await title.press('Enter')
    await expect(box).toBeHidden()
    expect((await snapshot(page)).tasks.find(t => t.content === 'Preparar texto')?.labelIds).toEqual([])
  } finally {
    await closeApp(h)
  }
})

for (const bulk of [false, true]) {
  test('E149: se o projeto destacado desaparecer, Enter não aceita o vizinho ' + (bulk ? 'no lote' : 'no Q'), async () => {
    const h = await open()
    try {
      const { page } = h
      const other = await secondWindow(h)
      if (bulk) {
        await row(page).press('x')
        await row(page, 'b').press('x')
        await button(page.getByRole('toolbar', { name: 'Ações em lote' }), 'Mover para…').click()
      }
      const prompt = bulk ? dialog(page, 'Mover tarefas').getByRole('combobox', { name: 'Projeto' })
        : (await quick(page, 'Rever #Equipe')).title
      if (bulk) {
        await prompt.click()
        await prompt.press('End')
      } else await prompt.press('ArrowDown')
      const hits = page.getByRole('option').filter({ hasText: 'Equipe' })
      await expect(hits).toHaveCount(2)
      await expect(prompt).toHaveAttribute('aria-activedescendant', (await hits.last().getAttribute('id'))!)
      expect(await other.evaluate(async () =>
        (await (window as unknown as { rea: DesktopApi }).rea.archive.archiveProject('two')).ok)).toBe(true)
      await expect(hits).toHaveCount(1)
      await prompt.press('Enter')
      await expect(prompt).not.toHaveAttribute('aria-activedescendant', /.+/, { timeout: 1250 })
      if (bulk) await expect(prompt).toHaveText('Entrada')
      else await expect(prompt).toHaveJSProperty('textContent', 'Rever #Equipe')
      await prompt.press('ArrowDown')
      await expect(prompt).toHaveAttribute('aria-activedescendant', /.+/)
      expect((await snapshot(page)).tasks.some(item => item.content === 'Rever')).toBe(false)
    } finally {
      await closeApp(h)
    }
  })
}

test('E149: um destino escolhido nos detalhes não sobrescreve a mudança mais recente da família', async () => {
  const h = await open()
  try {
    const { page } = h
    const panel = await openPanel(page, 'Primeira tarefa')
    const trigger = panel.getByRole('button', { name: /^Projeto: / })
    await trigger.click()
    const gate = await hold(h, page, IPC.taskUpdate)
    const field = move(page).getByRole('combobox')
    await field.fill('Norte')
    await field.press('Enter')
    await gate.request()
    const input = await gate.input() as Parameters<DesktopApi['tasks']['update']>[0]
    await gate.release()
    const result = await page.evaluate(async change => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const remote = await api.tasks.update({ id: 'a', projectId: 's' })
      if (!remote.ok) throw new Error(remote.error)
      return api.tasks.update(change)
    }, input)
    await gate.reply(result)
    expect(result).toMatchObject({ ok: false, code: 'task.editConflict' })
    await expect(trigger).toBeFocused()
    await expect(trigger).toContainText('Sul')
    for (const id of ['a', 'child']) expect((await saved(page, id))?.projectId).toBe('s')
  } finally {
    await closeApp(h)
  }
})

test('E149: o aviso da colagem não desfaz uma edição posterior', async () => {
  const h = await open()
  try {
    const { page } = h
    const { title } = await quick(page, '')
    const gate = await hold(h, page, IPC.taskCreateMany)
    await h.app.evaluate(({ clipboard }) => clipboard.writeText('Tinta\nPapel'))
    await title.press('Control+v')
    await button(page.getByRole('alertdialog'), 'Uma por linha').click()
    await gate.request()
    const { inputs } = await gate.input() as { inputs: Parameters<DesktopApi['tasks']['createMany']>[0] }
    await gate.release()
    const result = await page.evaluate(async inputs => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const response = await api.tasks.createMany(inputs)
      if (!response.ok) throw new Error(response.error)
      const later = await api.tasks.update({ id: 'b', priority: 1 })
      if (!later.ok) throw new Error(later.error)
      return response
    }, inputs)
    await gate.reply(result)
    await button(page, 'Desfazer: 2 tarefas criadas').click()
    await expect(page.getByText(/^Outra alteração veio depois/)).toBeVisible({ timeout: 1800 })
    expect((await saved(page, 'b'))?.priority).toBe(1)
    expect((await snapshot(page)).tasks).toHaveLength(6)
  } finally {
    await closeApp(h)
  }
})

test('E149: Esc no seletor de projeto aberto pelo sinal de mais volta à origem certa', async () => {
  const h = await open()
  try {
    const { page } = h
    const { plus, box } = await quick(page, 'Texto')
    await plus('Projeto')
    const field = move(page).getByRole('combobox')
    await expect(field).toBeFocused()
    await field.press('Escape')
    await expect(button(box, 'Ações da tarefa')).toBeFocused()
    await button(box, 'Projeto').click()
    await field.press('Escape')
    await expect(button(box, 'Projeto')).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E149: Mover para conserva a origem quando o ponteiro passa por uma bandeira', async () => {
  const h = await open()
  try {
    const { page } = h
    await row(page).click({ button: 'right' })
    const action = page.getByRole('menuitem', { name: 'Mover para…' })
    await action.click()
    const field = move(page).getByRole('combobox')
    await field.fill('Inexistente')
    await expect(move(page).getByRole('option')).toHaveCount(0)
    await page.getByRole('menuitem', { name: 'Prioridade 1', exact: true }).hover()
    await field.press('Escape')
    await expect(action).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(field).toBeFocused()
    expect((await saved(page))?.priority).toBe(2)
  } finally {
    await closeApp(h)
  }
})

test('E149: o editor mostra o destino alterado mesmo com Projeto fora da barra', async () => {
  const h = await open(base().setting('quickAddBar', ['priority']))
  try {
    const { page } = h
    await row(page).press('Control+e')
    const editor = page.getByRole('form', { name: 'Editar tarefa' })
    const plus = button(editor, 'Mais ações')
    await plus.click()
    await page.getByRole('menuitem', { name: 'Projeto' }).click()
    const field = move(page).getByRole('combobox')
    await field.fill('Revisão')
    await field.press('End')
    await move(page).getByRole('option').filter({ hasText: 'Revisão' }).last().click()
    await expect(editor).toContainText(/Sul.*Equipe.*Revisão/)
    await expect(plus).toBeFocused()
    await expect(button(editor, 'Projeto')).toBeVisible()
    expect((await saved(page))?.projectId).toBeNull()
  } finally {
    await closeApp(h)
  }
})

test('E149: as sugestões da janela global deixam o título visível até a última opção', async () => {
  const data = base()
  for (let i = 0; i < 20; i++) data.project('m' + i, 'Oficina ' + i)
  const h = await open(data)
  try {
    const pending = h.app.waitForEvent('window')
    await h.app.evaluate(({ app }) => {
      app.emit('second-instance', {} as never, ['reado', 'reado://quick-add'], process.cwd(), {})
    })
    const page = await pending
    const field = page.getByRole('textbox', { name: 'Adicionar tarefa' })
    await field.fill('Roteiro #')
    const list = page.getByRole('listbox')
    await expect(list).toBeVisible()
    const start = await field.boundingBox()
    const rect = await list.boundingBox()
    expect(rect!.y).toBeGreaterThanOrEqual(start!.y + start!.height)
    await field.press('ArrowUp')
    const last = list.getByRole('option').last()
    await expect(last).toBeInViewport({ ratio: 0.98 })
    await expect(last).toHaveAttribute('aria-selected', 'true')
    await expect(field).toBeFocused()
    await field.press('Enter')
    await field.press('Enter')
    await expect.poll(async () => (await snapshot(h.page)).tasks.find(t => t.content === 'Roteiro')?.projectId).toBe('m19')
  } finally {
    await closeApp(h)
  }
})

test('E149: Enter não troca o destaque inicial por um homônimo após atualizar a lista', async () => {
  const h = await open()
  try {
    const { page } = h
    const other = await secondWindow(h)
    const { title, box } = await quick(page, 'Rever #Equipe')
    const hits = box.getByRole('option').filter({ hasText: 'Equipe' })
    await expect(hits).toHaveCount(2)
    await expect(hits.first()).toHaveAttribute('aria-selected', 'true')
    expect(await other.evaluate(async () =>
      (await (window as unknown as { rea: DesktopApi }).rea.archive.archiveProject('one')).ok)).toBe(true)
    await expect(hits).toHaveCount(1)
    await title.press('Enter')
    await expect(title).toHaveJSProperty('textContent', 'Rever #Equipe')
    await expect(hits.first()).toHaveAttribute('aria-selected', 'false')
    await title.press('ArrowDown')
    await title.press('Enter')
    await title.press('Enter')
    await expect(box).toBeHidden()
    expect((await snapshot(page)).tasks.find(task => task.content === 'Rever')?.projectId).toBe('two')
  } finally {
    await closeApp(h)
  }
})

test('E149: arquivar o resultado da busca não faz o Enter criar outro projeto', async () => {
  const h = await open(base().project('unique', 'Pesquisa'))
  try {
    const { page } = h
    const other = await secondWindow(h)
    const { plus } = await quick(page, 'Rever')
    await plus('Projeto')
    const input = move(page).getByRole('combobox')
    await input.fill('Pesquisa')
    const results = move(page).getByRole('option')
    await expect(results).toHaveCount(1)
    expect(await other.evaluate(async () =>
      (await (window as unknown as { rea: DesktopApi }).rea.archive.archiveProject('unique')).ok)).toBe(true)
    await expect(results).toHaveCount(0)
    await input.press('Enter')
    await expect(input).toBeFocused()
    await expect(move(page).getByRole('button', { name: /Criar/ })).toHaveCount(0)
    await input.fill('Outra pesquisa')
    await expect(move(page).getByRole('button', { name: /Criar/ })).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E149: o editor permite retirar uma etiqueta excluída durante a edição', async () => {
  const h = await open()
  try {
    const { page } = h
    const other = await secondWindow(h)
    await row(page).press('Control+e')
    const editor = page.getByRole('form', { name: 'Editar tarefa' })
    await editor.getByRole('textbox').first().fill('Editar sem perder o título')
    await button(editor, 'Mais ações').click()
    await page.getByRole('menuitem', { name: 'Etiquetas' }).click()
    await option(labels(page), 'Casa').click()
    await expect(option(labels(page), 'Casa')).toHaveAttribute('aria-selected', 'true')
    expect(await other.evaluate(async () =>
      (await (window as unknown as { rea: DesktopApi }).rea.labels.delete('y')).ok)).toBe(true)
    const stale = labels(page).getByRole('option', { name: /Casa.*indisponível/i })
    await expect(stale).toBeVisible()
    await stale.click()
    await page.keyboard.press('Escape')
    await button(editor, 'Salvar alterações').click()
    await expect(editor).toBeHidden()
    expect(await saved(page)).toMatchObject({ content: 'Editar sem perder o título', labelIds: [] })
  } finally {
    await closeApp(h)
  }
})

test('E149: manter Enter ao aceitar uma sugestão não envia a tarefa', async () => {
  const h = await open()
  try {
    const { page } = h
    const { box, title } = await quick(page, 'Preparar #Nor')
    await expect(box.getByRole('listbox')).toBeVisible()
    await page.keyboard.down('Enter')
    await expect(box.getByRole('listbox')).toBeHidden()
    await page.keyboard.down('Enter')
    await page.keyboard.up('Enter')
    await expect(title).toBeFocused()
    expect((await snapshot(page)).tasks).toHaveLength(4)
    await title.press('Enter')
    await expect(box).toBeHidden()
    expect((await snapshot(page)).tasks.find(task => task.content === 'Preparar')?.projectId).toBe('n')
  } finally {
    await closeApp(h)
  }
})

test('E149: Shift+Tab na busca não ativa os comandos do menu de trás', async () => {
  const h = await open()
  try {
    const { page } = h
    await row(page).click({ button: 'right' })
    const action = page.getByRole('menuitem', { name: 'Mover para…' })
    await action.click()
    const field = move(page).getByRole('combobox')
    await expect(field).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(field).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(move(page)).toBeHidden()
    await expect(action).toBeHidden()
    await expect.poll(async () => (await saved(page))?.projectId).toBe('n')
    expect((await snapshot(page)).tasks).toHaveLength(4)
  } finally {
    await closeApp(h)
  }
})

test('E149: escolher outra sugestão de projeto altera o destino já indicado no texto', async () => {
  const h = await open()
  try {
    const { page } = h
    const { title, box } = await quick(page, 'Ler #Nor')
    await title.press('Enter')
    await page.keyboard.type('#Su')
    await box.getByRole('option').filter({ hasText: 'Sul' }).first().click()
    await expect(title).toBeFocused()
    await expect(button(box, 'Projeto')).toHaveAccessibleDescription('Sul')
    await title.press('Enter')
    await expect(box).toBeHidden()
    expect((await snapshot(page)).tasks.find(task => task.content === 'Ler')?.projectId).toBe('s')
  } finally {
    await closeApp(h)
  }
})

test('E149: um nome composto novo não absorve o título após escolher um projeto simples', async () => {
  const h = await open(base().project('home', 'Casa'))
  try {
    const { page } = h
    const other = await secondWindow(h)
    const { title, box } = await quick(page, '#Ca')
    await title.press('Enter')
    await page.keyboard.type('Nova tarefa')
    expect(await other.evaluate(async () =>
      (await (window as unknown as { rea: DesktopApi }).rea.projects.create({ name: 'Casa Nova' })).ok)).toBe(true)
    await expect(page.getByRole('complementary').getByText('Casa Nova', { exact: true })).toBeVisible()
    await title.press('Enter')
    await expect(box).toBeHidden()
    expect((await snapshot(page)).tasks.find(task => task.content === 'Nova tarefa')?.projectId).toBe('home')
  } finally {
    await closeApp(h)
  }
})

test('E149: voltar a escolher a etiqueta pelo texto substitui a desmarcação pela barra', async () => {
  const h = await open()
  try {
    const { page } = h
    const { title, plus, box } = await quick(page, 'Rever @Casa ')
    await plus('Etiquetas')
    await option(labels(page), 'Casa').click()
    await expect(option(labels(page), 'Casa')).toHaveAttribute('aria-selected', 'false')
    await page.keyboard.press('Escape')
    await title.fill('Rever ')
    await page.keyboard.type('@Ca')
    await option(box, 'Casa').click()
    await title.press('Enter')
    await expect(box).toBeHidden()
    expect((await snapshot(page)).tasks.find(task => task.content === 'Rever')?.labelIds).toEqual(['y'])
  } finally {
    await closeApp(h)
  }
})

test('E149: renomear uma etiqueta escolhida por @ preserva o vínculo sem recriar a antiga', async () => {
  const h = await open()
  try {
    const { page } = h
    const other = await secondWindow(h)
    const { title, plus, box } = await quick(page, 'Rever @Ca')
    await option(box, 'Casa').click()
    expect(await other.evaluate(async () =>
      (await (window as unknown as { rea: DesktopApi }).rea.labels.update({ id: 'y', name: 'Moradia' })).ok)).toBe(true)
    await plus('Etiquetas')
    await expect(option(labels(page), 'Moradia')).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Escape')
    await title.press('Enter')
    await expect(box).toBeHidden()
    const after = await snapshot(page)
    expect(after.labels).toHaveLength(2)
    expect(after.tasks.find(task => task.content === 'Rever')?.labelIds).toEqual(['y'])
  } finally {
    await closeApp(h)
  }
})

test('E149: apagar o token remove a etiqueta escolhida pela sugestão', async () => {
  const h = await open()
  try {
    const { page } = h
    const { title, box } = await quick(page, 'Rever @Ca')
    await option(box, 'Casa').click()
    await title.fill('Rever')
    await title.press('Enter')
    await expect(box).toBeHidden()
    expect((await snapshot(page)).tasks.find(task => task.content === 'Rever')?.labelIds).toEqual([])
  } finally {
    await closeApp(h)
  }
})

test('E149: Desfazer ao criar também o projeto descreve uma só tarefa', async () => {
  const h = await open()
  try {
    const { page } = h
    const { title, box } = await quick(page, 'Pauta #Reforma ')
    await title.press('Enter')
    await expect(box).toBeHidden()
    expect((await snapshot(page)).projects).toHaveLength(5)
    await page.keyboard.press('Control+z')
    await expect.poll(async () => (await snapshot(page)).projects.length).toBe(4)
    await expect(page.getByText('Desfeito: Criar tarefa', { exact: true })).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

for (const later of ['transferência', 'prioridade'] as const) {
  test('E149: a movimentação de seção respeita a outra ' + later, async () => {
    const data = base().project('third', 'Reserva').section('g', 's', 'Plano')
      .task('extra', 'Preparação', { project_id: 's', section_id: 'g' })
    const h = await open(data)
    try {
      const { page } = h
      await page.getByRole('complementary').getByRole('button', { name: /^Sul/ }).first().click()
      const group = page.locator('[data-group]').filter({ hasText: 'Plano' })
      await button(group, 'Ações da seção').click()
      await page.getByRole('menuitem', { name: 'Mover para…' }).click()
      const field = dialog(page, 'Mover seção').getByRole('combobox')
      await field.fill('Norte')
      await field.press('Enter')
      const gate = await hold(h, page, IPC.sectionMove)
      await button(page.getByRole('alertdialog', { name: 'Mover seção?' }), 'Mover').click()
      await gate.request()
      const input = await gate.input() as { id: string; projectId: string; expectedProjectId: string }
      await gate.release()
      const reply = await page.evaluate(async ({ input, later }) => {
        const api = (window as unknown as { rea: DesktopApi }).rea
        if (later === 'transferência') {
          const moved = await api.sections.move('g', 'third', 's')
          if (!moved.ok) throw new Error(moved.error)
        }
        const result = await api.sections.move(input.id, input.projectId, input.expectedProjectId)
        if (later === 'prioridade') {
          const edit = await api.tasks.update({ id: 'b', priority: 1 })
          if (!edit.ok) throw new Error(edit.error)
        }
        return result
      }, { input, later })
      await gate.reply(reply)
      if (later === 'transferência') {
        expect(reply).toMatchObject({ ok: false, code: 'section.editConflict' })
        expect((await saved(page, 'extra'))?.projectId).toBe('third')
      } else {
        expect(reply.ok).toBe(true)
        await button(page, 'Desfazer: Seção movida').click()
        await expect(page.getByText(/^Outra alteração veio depois/)).toBeVisible()
        expect((await saved(page, 'b'))?.priority).toBe(1)
        expect((await saved(page, 'extra'))?.projectId).toBe('n')
      }
    } finally {
      await closeApp(h)
    }
  })
}

test('E149: a janela global oculta recebe os projetos da principal sem perder o rascunho', async () => {
  const h = await open()
  try {
    const show = () => h.app.evaluate(({ app }) => {
      app.emit('second-instance', {} as never, ['reado', 'reado://quick-add'], process.cwd(), {})
    })
    const pending = h.app.waitForEvent('window')
    await show()
    const page = await pending
    const field = page.getByRole('textbox', { name: 'Adicionar tarefa' })
    await field.fill('Pauta #Semin')
    const win = await h.app.browserWindow(page)
    await win.evaluate(w => w.hide())
    const destination = await h.page.evaluate(async () => {
      const api = (window as unknown as { rea: DesktopApi }).rea
      const r = await api.projects.create({ name: 'Seminário' })
      if (!r.ok) throw new Error(r.error)
      return r.data.id
    })
    await show()
    await expect(field).toHaveText('Pauta #Semin')
    await expect(field).toBeFocused()
    const hit = page.getByRole('option', { name: /Seminário/ })
    await expect(hit).toBeVisible({ timeout: 2200 })
    await hit.click()
    await field.press('Enter')
    await expect.poll(async () => (await snapshot(h.page)).tasks.find(item => item.content === 'Pauta')?.projectId)
      .toBe(destination)
    expect((await snapshot(h.page)).projects).toHaveLength(5)
  } finally {
    await closeApp(h)
  }
})

test('E149: o editor conserva o título ao retirar uma etiqueta original já excluída', async () => {
  const h = await open(base().taskLabel('a', 'y'))
  try {
    const { page } = h
    const other = await secondWindow(h)
    await row(page).press('Control+e')
    const editor = page.getByRole('form', { name: 'Editar tarefa' })
    await editor.getByRole('textbox').first().fill('Editar com vínculo antigo')
    await button(editor, 'Etiquetas').click()
    await expect(option(labels(page), 'Casa')).toHaveAttribute('aria-selected', 'true')
    expect(await other.evaluate(async () =>
      (await (window as unknown as { rea: DesktopApi }).rea.labels.delete('y')).ok)).toBe(true)
    const stale = labels(page).getByRole('option', { name: /Casa.*indisponível/i })
    await expect(stale).toBeVisible()
    await stale.click()
    await page.keyboard.press('Escape')
    await button(editor, 'Salvar alterações').click()
    await expect(editor).toBeHidden()
    expect(await saved(page)).toMatchObject({ content: 'Editar com vínculo antigo', labelIds: [] })
  } finally {
    await closeApp(h)
  }
})

test('E149: Enter não recria a etiqueta retirada de outra janela nos detalhes', async () => {
  const h = await open()
  try {
    const { page } = h
    const other = await secondWindow(h)
    const main = await openPanel(page, 'Primeira tarefa')
    await button(main, 'Etiquetas').click()
    const search = labels(page).getByRole('combobox')
    await search.fill('Casa')
    await expect(option(labels(page), 'Casa')).toBeVisible()
    expect(await other.evaluate(async () =>
      (await (window as unknown as { rea: DesktopApi }).rea.labels.delete('y')).ok)).toBe(true)
    await expect(option(labels(page), 'Casa')).toHaveCount(0)
    await search.press('Enter')
    await expect(search).toHaveValue('Casa')
    await expect(search).not.toHaveAttribute('aria-activedescendant', /.+/)
    expect((await snapshot(page)).labels).toHaveLength(1)
    expect((await saved(page))?.labelIds).toEqual([])
    await search.press('ArrowDown')
    await expect(search).toHaveAttribute('aria-activedescendant', /.+/)
  } finally {
    await closeApp(h)
  }
})

test('E149: Criar na sugestão protege o nome antes de um novo projeto composto', async () => {
  const h = await open()
  try {
    const { page } = h
    const other = await secondWindow(h)
    const { title, box } = await quick(page, '#Casa')
    await box.getByRole('option', { name: /Criar/ }).click()
    await page.keyboard.type('Nova tarefa')
    expect(await other.evaluate(async () =>
      (await (window as unknown as { rea: DesktopApi }).rea.projects.create({ name: 'Casa Nova' })).ok)).toBe(true)
    await expect(page.getByRole('complementary').getByText('Casa Nova', { exact: true })).toBeVisible()
    await title.press('Enter')
    await expect(box).toBeHidden()
    const after = await snapshot(page)
    const project = after.projects.find(item => item.name === 'Casa')
    expect(project).toBeDefined()
    expect(after.tasks.find(task => task.content === 'Nova tarefa')?.projectId).toBe(project?.id)
  } finally {
    await closeApp(h)
  }
})

for (const width of [1440, 600]) {
  test('E149: a lista de projetos deixa o botão de envio acessível com a barra em várias linhas, largura ' + width, async () => {
    const h = await open(base().project('z', 'Quadro'))
    try {
      const { page } = h
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 480 })
      const { box } = await quick(page, 'Material p1 @casa @saúde @comunicação @revisar amanhã #Quadro')
      const suggestions = box.getByRole('listbox', { name: 'Sugestões' })
      await expect(suggestions).toBeVisible()
      const submit = button(box, 'Adicionar tarefa')
      await expect.poll(() => submit.evaluate(node => {
        const rect = node.getBoundingClientRect()
        return [3, rect.height / 2, rect.height - 3].every(y =>
          node.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + y)))
      }), { timeout: 1400 }).toBe(true)
      await submit.click()
      await expect(box).toBeHidden()
      expect((await snapshot(page)).tasks.find(task => task.content === 'Material'))
        .toMatchObject({ projectId: 'z', priority: 1 })
    } finally {
      await closeApp(h)
    }
  })
}

test('E149: na janela global as sugestões não bloqueiam o envio depois de abrir a descrição', async () => {
  const data = base()
  for (let i = 0; i < 20; i++) data.project('m' + i, 'Oficina ' + i)
  const h = await open(data)
  try {
    const pending = h.app.waitForEvent('window')
    await h.app.evaluate(({ app }) => {
      app.emit('second-instance', {} as never, ['reado', 'reado://quick-add'], process.cwd(), {})
    })
    const page = await pending
    const field = page.getByRole('textbox', { name: 'Adicionar tarefa' })
    await field.fill('Roteiro')
    await field.press('End')
    await field.press('ArrowDown')
    const description = page.getByRole('textbox', { name: 'Descrição' })
    await expect(description).toBeFocused()
    for (const part of ['Uma', 'Duas', 'Três']) {
      if (part !== 'Uma') await description.press('Shift+Enter')
      await page.keyboard.type(part)
    }
    await field.press('End')
    await page.keyboard.type(' #')
    const list = page.getByRole('listbox')
    await expect(list).toBeVisible()
    const submit = button(page, 'Adicionar tarefa')
    await field.press('ArrowUp')
    await expect(list.getByRole('option').last()).toBeInViewport({ ratio: 0.98 })
    await expect.poll(() => submit.evaluate(node => {
      const rect = node.getBoundingClientRect()
      return node.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2))
    }), { timeout: 1400 }).toBe(true)
    await field.press('Enter')
    await submit.click()
    await expect.poll(async () =>
      (await snapshot(h.page)).tasks.find(t => t.content === 'Roteiro')?.projectId).toBe('m19')
  } finally {
    await closeApp(h)
  }
})

test('E149: diminuir o Q com rolagem preserva a opção ativa no fim da lista', async () => {
  const data = base()
  for (let i = 0; i < 20; i++) data.project('m' + i, 'Oficina ' + i)
  const h = await open(data)
  try {
    const { page } = h
    const { title, box } = await quick(page, 'Assunto '.repeat(85) + 'p1 @casa @saúde @teste @equipe amanhã #')
    const list = box.getByRole('listbox')
    const last = list.getByRole('option').last()
    await expect(list).toBeVisible()
    await title.press('ArrowUp')
    await expect(last).toBeInViewport({ ratio: 0.98 })
    await page.setViewportSize({ width: 600, height: 480 })
    await expect.poll(async () => (await dimensions(list))[1]).toBeLessThan(160)
    await expect(last).toHaveAttribute('aria-selected', 'true')
    await expect(last).toBeInViewport({ ratio: 0.98, timeout: 1500 })
    await expect(title).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E149: definir só a prioridade mantém o foco no envio indisponível até informar o título', async () => {
  const h = await open()
  try {
    const { page } = h
    const { box, title, plus } = await quick(page, '')
    await plus('Prioridade')
    await option(priority(page), 'Prioridade 2').click()
    await expect(title).toBeFocused()
    const send = button(box, 'Adicionar tarefa')
    await expect(send).toBeDisabled()
    await send.focus()
    await expect(send).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(send).toBeFocused()
    await page.keyboard.press('Space')
    await expect(send).toBeFocused()
    expect((await snapshot(page)).tasks).toHaveLength(4)
    await title.fill('Com prioridade')
    await expect(send).toBeEnabled()
    await send.click()
    await expect(box).toBeHidden()
    const after = await snapshot(page)
    expect(after.tasks).toHaveLength(5)
    expect(after.tasks.find(t => t.content === 'Com prioridade')?.priority).toBe(2)
  } finally {
    await closeApp(h)
  }
})
