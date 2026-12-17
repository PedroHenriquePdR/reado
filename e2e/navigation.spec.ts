import { expect, test, type Locator, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopApi } from '../src/shared/api'
import { BackupBuilder } from '../src/shared/testing/backup-builder'
import { chooseDisplayOption, closeApp, createProfile, dayInAppZone, dragTo, launchApp, pickUpOnBoard, runBackupImport, setLayout, todayInAppZone } from './helpers'

async function setup(layout: 'Painel' | 'Tabela', today = false) {
  const profile = createProfile()
  const file = join(profile, 'teclado.json')
  const fields = { project_id: 'p', section_id: 's', due_date: todayInAppZone() }
  writeFileSync(file, new BackupBuilder()
    .project('p', 'Projeto teclas')
    .section('s', 'p', 'Seção única')
    .task('a', 'Primeiro item', { ...fields, child_order: 1 })
    .task('b', 'Segundo item', { ...fields, child_order: 2 })
    .task('c', 'Terceiro item', { ...fields, child_order: 3 })
    .task('sub', 'Subtarefa visível', { ...fields, parent_id: 'b' })
    .toJSON())
  runBackupImport(profile, file)
  const handle = await launchApp(profile)
  const { page } = handle
  await page.getByRole('complementary').getByRole('button', { name: today ? /^Hoje/ : /^Projeto teclas/ }).first().click()
  await setLayout(page, layout)
  const item = (name: string): Locator => layout === 'Painel'
    ? page.getByRole('article', { name, exact: true })
    : page.locator('[data-table-task]').getByRole('button', { name, exact: true })
  return { ...handle, item }
}

async function saved(page: Page, id: string) {
  return page.evaluate(async (taskId) => {
    const { rea } = window as unknown as { rea: DesktopApi }
    const snapshot = await rea.bootstrap()
    if (!snapshot.ok) throw new Error(snapshot.error)
    return snapshot.data.tasks.find((task) => task.id === taskId)
  }, id)
}

const first = 'Primeiro item'
const second = 'Segundo item'
const last = 'Terceiro item'

async function bulkDeadline(page: Page, bar: Locator): Promise<void> {
  await bar.getByRole('button', { name: 'Mais ações' }).click()
  await page.getByRole('menuitem', { name: 'Prazo', exact: true }).click()
}

test('E122: mais ações preserva prioridade, prazo, seleção e desfazer a 751 px', async () => {
  const h = await setup('Tabela')
  try {
    const { item, page } = h
    await page.setViewportSize({ width: 751, height: 480 })
    const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
    await item(first).press('x')
    await item(last).press('x')
    const more = bar.getByRole('button', { name: 'Mais ações' })
    await expect(more).toHaveCount(1)
    await more.press('Enter')
    const menu = page.getByRole('menu', { name: 'Ações em lote' })
    const choice = (name: string) => menu.getByRole('menuitem', { name, exact: true })
    const bounds = await menu.boundingBox()
    expect([bounds?.width, bounds?.height]).toEqual([282, 261])
    expect(bounds!.y + bounds!.height).toBe((await more.boundingBox())!.y - 4)
    for (const name of ['Prazo', 'Concluir', 'Duplicar', 'Adiar', 'Arquivar', 'Selecionar tudo']) {
      await expect(choice(name)).toBeInViewport({ ratio: 1 })
    }
    await expect(choice('Prioridade 1')).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(choice('Prioridade 1')).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(choice('Prioridade 2')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(bar).toBeHidden()
    await expect(item(last)).toBeFocused()
    for (const id of ['a', 'b', 'sub', 'c']) {
      expect((await saved(page, id))?.priority).toBe(id === 'a' || id === 'c' ? 2 : 4)
    }
    await page.keyboard.press('z')
    for (const id of ['a', 'c']) await expect.poll(async () => (await saved(page, id))?.priority).toBe(4)
    await item(second).press('x')
    await more.click()
    await choice('Selecionar tudo').click()
    await expect(bar).toContainText('4 selecionadas')
    await expect(more).toBeFocused()
    await more.click()
    await expect(menu).toBeVisible()
    await expect(choice('Selecionar tudo')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(more).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(item(second)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

for (const layout of ['Painel', 'Tabela'] as const) {
  test(`E113: datas, menus e retorno de foco em ${layout}`, async () => {
    const h = await setup(layout)
    try {
      const { page, item } = h
      const target = item(first)
      await target.focus()
      for (const [key, role, name] of [
        ['d', 'dialog', 'Escolher o prazo'], ['t', 'dialog', 'Escolher data'],
        ['.', 'menu', 'Ações da tarefa'], ['v', 'dialog', 'Mover tarefa'],
        ['Delete', 'alertdialog', 'Excluir tarefa?'], ['y', 'menu', 'Prioridade']
      ] as const) {
        await page.keyboard.press(key)
        const layer = page.getByRole(role, { name, exact: true })
        await expect(layer).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(layer).toBeHidden()
        await expect(target).toBeFocused()
      }
      await page.keyboard.press('Shift+t')
      await expect.poll(async () => (await saved(page, 'a'))?.dueDate).toBeNull()
      expect((await saved(page, 'b'))?.dueDate).toBe(todayInAppZone())
    } finally {
      await closeApp(h)
    }
  })

  test(`E113: prioridade, comentário, teclado e desfazer em ${layout}`, async () => {
    const h = await setup(layout)
    try {
      const { page, item, app } = h
      const target = item(second)
      await target.press('1')
      await expect.poll(async () => (await saved(page, 'b'))?.priority).toBe(1)
      expect((await saved(page, 'a'))?.priority).toBe(4)
      await target.press('Control+Shift+c')
      await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toBe('reado://task/b')
      await target.press('Shift+e')
      await expect(page.getByText('Subtarefa visível', { exact: true })).toBeHidden()
      await target.press('Shift+e')
      await expect(page.getByText('Subtarefa visível', { exact: true })).toBeVisible()
      await target.press('c')
      const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
      await expect(panel.getByRole('textbox', { name: 'Adicionar comentário' })).toBeFocused()
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()
      await item(last).press('Control+Enter')
      await expect(item(last)).toBeHidden()
      await expect(panel).toBeHidden()
      await page.keyboard.press('z')
      await expect(item(last)).toBeVisible()
    } finally {
      await closeApp(h)
    }
  })

  test(`E113: a paleta usa a tarefa em foco sem reabrir um diálogo antigo em ${layout}`, async () => {
    const h = await setup(layout)
    try {
      const { page, item } = h
      await item(first).press('Control+Shift+p')
      const palette = page.getByRole('dialog', { name: 'Paleta de comandos' })
      await palette.getByRole('combobox').fill('Escolher o prazo')
      await expect(palette.getByText(/Escolher o prazo/).first()).toBeVisible()
      await page.keyboard.press('Enter')
      const deadline = page.getByRole('dialog', { name: 'Escolher o prazo' })
      await expect(deadline).toBeVisible()
      await expect(deadline.getByRole('textbox').first()).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(deadline).toBeHidden()
      await setLayout(page, 'Lista')
      await expect(page.locator('[data-task-id="a"]')).toBeVisible()
      await expect(deadline).toBeHidden()
      await setLayout(page, layout)
      await expect(item(first)).toBeVisible()
      await expect(deadline).toBeHidden()
    } finally {
      await closeApp(h)
    }
  })
}

test('E113: quadro de Hoje distingue tarefa, controle, atalho de navegação e arrasto', async () => {
  const h = await setup('Painel', true)
  try {
    const { item, page } = h
    const card = item(first)
    await card.press('y')
    await page.getByRole('menuitem', { name: /Prioridade 2/ }).click()
    await expect.poll(async () => (await saved(page, 'a'))?.priority).toBe(2)
    await card.press('g')
    await page.keyboard.press('t')
    await expect(page.getByRole('heading', { level: 1, name: 'Hoje' })).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await pickUpOnBoard(page, card)
    await expect(page.locator('[data-board-overlay]')).toBeVisible()
    await page.keyboard.press('1')
    await page.keyboard.press('Escape')
    await expect(page.locator('[data-board-overlay]')).toBeHidden()
    expect((await saved(page, 'a'))?.priority).toBe(2)
    await card.getByRole('button').first().press('Enter')
    await expect(card).toBeHidden()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E113: as sequências O funcionam no cartão, na tabela e com a lateral fechada', async () => {
  const h = await setup('Painel')
  try {
    const { item, page } = h
    await item(first).press('o')
    await page.keyboard.press('t')
    const dialog = page.getByRole('dialog', { name: 'Configurações' })
    await expect(dialog.getByRole('radio', { name: 'Escuro', exact: true })).toBeVisible()
    const search = dialog.getByRole('combobox', { name: 'Buscar' })
    await expect(search).toBeFocused()
    await search.pressSequentially('oh')
    await expect(search).toHaveValue('oh')
    await expect(page.getByRole('menu')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(search).toHaveValue('')
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await setLayout(page, 'Tabela')
    const side = page.getByRole('complementary')
    for (const [key, name] of [['h', 'Ajuda e recursos'], ['u', 'ReaDo']]) {
      await page.keyboard.press('m')
      await expect(side).toBeHidden()
      await page.locator('[data-table-task="a"] [data-task-title]').press('o')
      await page.keyboard.press(key)
      const menu = page.getByRole('menu', { name, exact: true })
      await expect(menu.getByRole('menuitem').first()).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(side.getByRole('button', { name, exact: true })).toBeFocused()
    }
  } finally {
    await closeApp(h)
  }
})

test('E113: setas, J e K, início e fim percorrem as linhas visíveis da tabela', async () => {
  const h = await setup('Tabela')
  try {
    const { item, page } = h
    await item(first).press('j')
    await expect(item(second)).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(item('Subtarefa visível')).toBeFocused()
    await page.keyboard.press('k')
    await expect(item(second)).toBeFocused()
    await page.keyboard.press('End')
    await expect(item(last)).toBeFocused()
    await page.keyboard.press('Home')
    await expect(item(first)).toBeFocused()
    await page.keyboard.press('Control+ArrowDown')
    await expect(page.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveJSProperty('textContent', second)
  } finally {
    await closeApp(h)
  }
})

test('E113: subtarefas no detalhe mantêm as suas teclas e não alteram a tarefa de trás', async () => {
  const h = await setup('Tabela')
  try {
    const { item, page } = h
    await item(second).click()
    const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
    const child = panel.locator('[data-task-id="sub"] [data-row-focus]')
    await child.press('2')
    await expect.poll(async () => (await saved(page, 'sub'))?.priority).toBe(2)
    expect((await saved(page, 'b'))?.priority).toBe(4)
    await child.press('Shift+F10')
    await expect(page.getByRole('menu', { name: 'Ações da tarefa' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(panel).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E113: Shift+E recolhe as subtarefas do cartão de Hoje', async () => {
  const h = await setup('Painel', true)
  try {
    const card = h.item(second)
    const child = card.getByText('Subtarefa visível', { exact: true })
    await expect(child).toBeVisible()
    await card.press('Shift+e')
    await expect(child).toBeHidden()
    await card.press('Shift+e')
    await expect(child).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E113: salvar o prazo no cartão mantém o alvo do próximo atalho', async () => {
  const h = await setup('Painel')
  try {
    const { item, page } = h
    await item(second).press('d')
    const deadline = page.getByRole('dialog', { name: 'Escolher o prazo' })
    const field = deadline.getByRole('textbox').first()
    await field.fill('amanhã')
    await field.press('Enter')
    await expect(deadline).toBeHidden()
    await expect.poll(async () => (await saved(page, 'b'))?.deadline).toBeTruthy()
    await expect(item(second)).toBeFocused()
    await page.keyboard.press('Shift+d')
    await expect.poll(async () => (await saved(page, 'b'))?.deadline).toBeNull()
  } finally {
    await closeApp(h)
  }
})

test('E113: mudar o idioma não repete o pedido do menu', async () => {
  // Use a saved preference so the host locale can't decide the initial
  // language. The environment override would prevent the switch to English.
  const profile = createProfile()
  const file = join(profile, 'idioma.json')
  writeFileSync(file, new BackupBuilder().setting('language', 'pt-BR').toJSON(), 'utf8')
  runBackupImport(profile, file)
  const h = await launchApp(profile, { env: { READO_LANGUAGE: '' } })
  try {
    const { page } = h
    await page.keyboard.press('o')
    await page.keyboard.press('u')
    await expect(page.getByRole('menu', { name: 'ReaDo' })).toBeVisible()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+,')
    await page.getByRole('combobox', { name: 'Idioma' }).selectOption('en')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('combobox', { name: 'Language' })).toHaveValue('en')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('menu')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E113: Shift+G alcança o cartão 51 em coluna recolhida e recuar mantém a subtarefa em foco', async () => {
  const profile = createProfile()
  const file = join(profile, 'coluna.json')
  const backup = new BackupBuilder().project('p', 'Quadro longo', { view_style: 'board' }).section('s', 'p', 'Coluna longa')
  for (let i = 1; i <= 51; i++) {
    backup.task('c' + i, 'Cartão ' + i, {
      project_id: 'p', section_id: 's', child_order: i, due_date: i === 51 ? todayInAppZone() : null
    })
  }
  writeFileSync(file, backup.toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  try {
    const { page } = h
    const side = page.getByRole('complementary')
    await side.getByRole('button', { name: /^Quadro longo/ }).click()
    await expect(page.getByRole('article')).toHaveCount(50)
    await page.getByRole('button', { name: 'Recolher a coluna Coluna longa' }).click()
    await expect(page.getByRole('article')).toHaveCount(0)
    await side.getByRole('button', { name: /^Hoje/ }).click()
    await page.locator('[data-task-id="c51"] [data-row-focus]').press('Shift+g')
    const card = page.getByRole('article', { name: 'Cartão 51' })
    await expect(card).toBeFocused()
    await page.keyboard.press('Control+]')
    await expect(page.getByRole('button', { name: 'Cartão 51', exact: true })).toBeFocused()
    expect((await saved(page, 'c51'))?.parentId).toBe('c50')
    await page.keyboard.press('Control+[')
    await expect(card).toBeFocused()
    expect((await saved(page, 'c51'))?.parentId).toBeNull()
  } finally {
    await closeApp(h)
  }
})

test('E113: Ctrl+↑ e a janela de prazo respeitam a camada que está em foco', async () => {
  const h = await setup('Tabela')
  try {
    const { item, page } = h
    await item(second).click()
    const panel = page.getByRole('dialog', { name: 'Detalhes da tarefa' })
    const child = panel.locator('[data-task-id="sub"] [data-row-focus]')
    await child.press('Control+ArrowUp')
    await expect(panel.getByRole('textbox', { name: 'Conteúdo da tarefa' })).toHaveJSProperty('textContent', second)
    await child.press('d')
    const deadline = page.getByRole('dialog', { name: 'Escolher o prazo' })
    await expect(deadline).toBeVisible()
    // A non-modal popover permits focus outside. While open, it still owns shortcuts.
    await child.focus()
    await page.keyboard.press('1')
    await page.keyboard.press('Escape')
    await expect(deadline).toBeHidden()
    expect((await saved(page, 'sub'))?.priority).toBe(4)
    await expect(panel).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E113: fechar o modal de exclusão da paleta devolve o foco à tarefa', async () => {
  const h = await setup('Painel')
  try {
    const { item, page } = h
    await item(second).press('Control+Shift+p')
    const palette = page.getByRole('dialog', { name: 'Paleta de comandos' })
    await palette.getByRole('combobox').fill('Excluir a tarefa')
    await page.keyboard.press('Enter')
    const confirm = page.getByRole('alertdialog', { name: 'Excluir tarefa?' })
    await expect(confirm).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(confirm).toBeHidden()
    await expect(item(second)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

for (const layout of ['Painel', 'Tabela'] as const) {
  test(`E113: recuo em ${layout} expande o pai recolhido e mantém o foco mesmo no terceiro nível`, async () => {
    const h = await setup(layout, true)
    try {
      const { item, page } = h
      await item(second).press('Shift+e')
      await expect(page.getByText('Subtarefa visível', { exact: true })).toBeHidden()
      await item(last).press('Control+]')
      const child = page.getByRole('button', { name: last, exact: true })
      await expect(child).toBeFocused()
      expect((await saved(page, 'c'))?.parentId).toBe('b')
      await page.keyboard.press('Control+]')
      await expect.poll(async () => (await saved(page, 'c'))?.parentId).toBe('sub')
      const nested = layout === 'Painel'
        ? page.getByRole('dialog', { name: 'Detalhes da tarefa' }).locator('[data-task-id="c"] [data-row-focus]')
        : child
      await expect(nested).toBeFocused()
      await page.keyboard.press('Control+[')
      await expect.poll(async () => (await saved(page, 'c'))?.parentId).toBe('b')
    } finally {
      await closeApp(h)
    }
  })
}

test('E113: Tab alcança a subtarefa e o progresso inclui as concluídas no Painel de Hoje', async () => {
  const h = await setup('Painel', true)
  try {
    const { item, page } = h
    const card = item(second)
    const complete = card.getByRole('button', { name: /Concluir.*Subtarefa visível/ })
    await complete.focus()
    await page.keyboard.press('Tab')
    await expect(card.getByRole('button', { name: 'Subtarefa visível', exact: true })).toBeFocused()
    await page.keyboard.press('Control+Enter')
    await expect(complete).toBeHidden()
    await expect(card.getByRole('button', { name: /1 de 1 subtarefas/ })).toBeVisible()
  } finally {
    await closeApp(h)
  }
})

test('E113: Enter imediatamente após escrever na paleta executa o comando filtrado', async () => {
  const h = await setup('Tabela')
  try {
    const { page, item } = h
    await item(first).press('Control+Shift+p')
    const input = page.getByRole('dialog', { name: 'Paleta de comandos' }).getByRole('combobox')
    await expect(input).toBeFocused()
    // Deliver Enter after React's input update but before the next deferred render.
    await input.evaluate(async (field) => {
      document.execCommand('insertText', false, 'Mover para')
      await Promise.resolve()
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    })
    await expect(page.getByRole('dialog', { name: 'Mover tarefa' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(item(first)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

async function orderedProject() {
  const profile = createProfile()
  const file = join(profile, 'ordem.json')
  const backup = new BackupBuilder().project('p', 'Projeto ordem').project('q', 'Outro projeto')
    .section('f', 'q', 'Outra seção')
    .task('loose', 'Tarefa inicial', { project_id: 'p', child_order: 1 })
  for (const [index, suffix] of ['A', 'B', 'C'].entries()) {
    backup.section('s' + suffix, 'p', 'Fase ' + suffix, { section_order: index + 1 })
    backup.task('t' + suffix, 'Passo ' + suffix, { project_id: 'p', section_id: 's' + suffix, child_order: index + 1 })
  }
  writeFileSync(file, backup.toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  const { page } = h
  await page.getByRole('complementary').getByRole('button', { name: /^Projeto ordem/ }).click()
  const section = (suffix: string) => page.locator('[data-section-id="s' + suffix + '"]')
  const handle = (suffix: string) => section(suffix).getByRole('button', { name: /Reordenar seção/ })
  const order = () => page.locator('[data-section-id]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-section-id')))
  return { ...h, section, handle, order }
}

test('E114: a seção chega ao fim com o mouse e volta com uma ação de desfazer', async () => {
  const h = await orderedProject()
  try {
    const { page, section, handle, order } = h
    await expect.poll(order).toEqual(['sA', 'sB', 'sC'])
    await dragTo(page, handle('A'), handle('C'))
    await expect.poll(order).toEqual(['sB', 'sC', 'sA'])
    await expect(section('A')).toContainText('Passo A')
    await expect(page.locator('[data-group]').first()).toContainText('Tarefa inicial')
    await page.keyboard.press('z')
    await expect.poll(order).toEqual(['sA', 'sB', 'sC'])
    expect((await saved(page, 'tA'))?.sectionId).toBe('sA')
  } finally {
    await closeApp(h)
  }
})

test('E114: teclado move seção recolhida nas duas direções e permite cancelar', async () => {
  const h = await orderedProject()
  try {
    const { page, handle, section, order } = h
    await section('B').getByRole('button', { name: /^Fase B/ }).first().click()
    await expect(section('B').getByText('Passo B')).toBeHidden()
    const move = async (keys: string[], lastKey: string) => {
      await pickUpOnBoard(page, handle('B'))
      const live = page.locator('[aria-live]').filter({ hasText: 'Fase B está sobre' })
      await expect(live).toContainText('Fase B está sobre Fase B.')
      for (const key of keys) await page.keyboard.press(key)
      await expect(live).toContainText(keys.length === 2 ? 'Fase B está sobre Fase A.' : 'Fase B está sobre Fase C.')
      await page.keyboard.press(lastKey)
      await expect(handle('B')).toBeFocused()
    }
    await move(['ArrowDown'], 'Escape')
    await expect.poll(order).toEqual(['sA', 'sB', 'sC'])
    await move(['ArrowDown'], 'Enter')
    await expect.poll(order).toEqual(['sA', 'sC', 'sB'])
    await move(['ArrowUp', 'ArrowUp'], 'Space')
    await expect.poll(order).toEqual(['sB', 'sA', 'sC'])
    await expect(section('B').getByText('Passo B')).toBeHidden()
    await page.keyboard.press('z')
    await expect.poll(order).toEqual(['sA', 'sC', 'sB'])
  } finally {
    await closeApp(h)
  }
})

for (const view of ['Hoje', 'Em breve'] as const) {
  test(`E114: reordenar no Painel de ${view} preserva a ordem do projeto e desfaz de uma vez`, async () => {
    const h = await setup('Painel', true)
    try {
      const { item, page } = h
      const side = page.getByRole('complementary')
      if (view === 'Em breve') {
        await side.getByRole('button', { name: /^Em breve/ }).click()
        await setLayout(page, 'Painel')
      }
      const cards = page.getByRole('article')
      await expect(cards).toContainText([first, second, last])
      if (view === 'Hoje') await dragTo(page, item(first), item(last))
      else {
        await pickUpOnBoard(page, item(first))
        await page.keyboard.press('ArrowDown')
        await expect(page.locator('[aria-live]').filter({ hasText: first + ' está sobre' })).toContainText(second)
        await page.keyboard.press('ArrowDown')
        await expect(page.locator('[aria-live]').filter({ hasText: first + ' está sobre' })).toContainText(last)
        await page.keyboard.press('Space')
      }
      await expect(cards).toContainText([second, last, first])
      const changed = await saved(page, 'a')
      expect(changed).toMatchObject({ dayOrder: 3, childOrder: 1, sectionId: 's', dueDate: todayInAppZone() })
      expect((await saved(page, 'sub'))?.dayOrder).toBeNull()
      await side.getByRole('button', { name: /^Projeto teclas/ }).click()
      await expect(page.locator('[data-task-id] [data-row-focus]')).toContainText([first, second, 'Subtarefa visível', last])
      await side.getByRole('button', { name: new RegExp('^' + view) }).click()
      await expect(cards).toContainText([second, last, first])
      await page.keyboard.press('z')
      await expect(cards).toContainText([first, second, last])
      expect((await saved(page, 'a'))?.dayOrder).toBeNull()
    } finally {
      await closeApp(h)
    }
  })
}

test('E114: ordenar por nome no Painel não grava ordem do dia', async () => {
  const h = await setup('Painel', true)
  try {
    const { item, page } = h
    await page.getByRole('button', { name: /^Mostrar(: \d+)?$/ }).click()
    const box = page.getByRole('dialog', { name: 'Opções de visão' })
    await chooseDisplayOption(box, 'Classificar', 'Nome')
    await page.keyboard.press('Escape')
    await expect(box).toBeHidden()
    await dragTo(page, item(first), item(last))
    expect((await saved(page, 'a'))?.dayOrder).toBeNull()
    await expect(page.getByRole('article')).toContainText([first, second, last])
  } finally {
    await closeApp(h)
  }
})

test('E114: soltar em outro dia vazio continua mudando só a data', async () => {
  const h = await setup('Painel', true)
  try {
    const { page, item } = h
    await page.getByRole('complementary').getByRole('button', { name: /^Em breve/ }).click()
    await setLayout(page, 'Painel')
    const tomorrow = page.locator('[data-board-column]').nth(1)
    await expect(tomorrow.getByRole('article')).toHaveCount(0)
    await dragTo(page, item(first), tomorrow)
    await expect(tomorrow.getByRole('article')).toContainText(first)
    expect(await saved(page, 'a')).toMatchObject({ dayOrder: null, childOrder: 1, dueDate: dayInAppZone(1) })
    await page.keyboard.press('z')
    await expect(tomorrow.getByRole('article')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E114: soltar fora das colunas cancela sem criar histórico de ordem', async () => {
  const h = await setup('Painel', true)
  try {
    const { page, item } = h
    await dragTo(page, item(last), page.getByRole('heading', { name: 'Hoje', level: 1 }))
    expect((await saved(page, 'c'))?.dayOrder).toBeNull()
    await expect(page.getByRole('article')).toContainText([first, second, last])
  } finally {
    await closeApp(h)
  }
})

test('E114: soltar no espaço entre cartões insere naquela posição', async () => {
  const h = await setup('Painel', true)
  try {
    const { page, item } = h
    const a = await item(first).boundingBox()
    const b = await item(second).boundingBox()
    const c = await item(last).boundingBox()
    if (!a || !b || !c) throw new Error('Cartão invisível')
    const x = a.x + a.width / 2
    await page.mouse.move(x, c.y + 12)
    await page.mouse.down()
    await page.mouse.move(x, (a.y + a.height + b.y) / 2, { steps: 20 })
    await expect(page.locator('[data-board-overlay]')).toBeVisible()
    await page.mouse.up()
    await expect(page.getByRole('article')).toContainText([first, last, second])
    expect((await saved(page, 'c'))?.dayOrder).toBe(2)
  } finally {
    await closeApp(h)
  }
})

test('E114: setas horizontais respeitam primeira coluna e dias vazios', async () => {
  const h = await setup('Painel', true)
  try {
    const { page, item } = h
    await page.getByRole('complementary').getByRole('button', { name: /^Em breve/ }).click()
    await setLayout(page, 'Painel')
    const drop = async (arrow: string) => {
      await pickUpOnBoard(page, item(second))
      const overlay = page.locator('[data-board-overlay]')
      await expect(overlay).toBeVisible()
      await page.keyboard.press(arrow)
      await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
      await page.keyboard.press('Space')
      await expect(overlay).toBeHidden()
    }
    await drop('ArrowLeft')
    expect(await saved(page, 'b')).toMatchObject({ dueDate: todayInAppZone(), dayOrder: null })
    await drop('ArrowRight')
    await expect.poll(async () => (await saved(page, 'b'))?.dueDate).toBe(dayInAppZone(1))
    await drop('ArrowLeft')
    await expect.poll(async () => (await saved(page, 'b'))?.dueDate).toBe(todayInAppZone())
  } finally {
    await closeApp(h)
  }
})

test('E114: uma seta não pula o cartão alto entre dois pequenos', async () => {
  const profile = createProfile()
  const file = join(profile, 'alturas.json')
  const fields = { due_date: todayInAppZone() }
  const backup = new BackupBuilder()
    .task('a', first, { ...fields, child_order: 1 })
    .task('b', second, { ...fields, child_order: 2 })
    .task('c', last, { ...fields, child_order: 3 })
  for (let i = 1; i <= 12; i++) backup.task('s' + i, 'Parte ' + i, { ...fields, parent_id: 'b', child_order: i })
  writeFileSync(file, backup.toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  try {
    const { page } = h
    await page.getByRole('complementary').getByRole('button', { name: /^Hoje/ }).click()
    await setLayout(page, 'Painel')
    await pickUpOnBoard(page, page.getByRole('article', { name: first }))
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('[aria-live]').filter({ hasText: first + ' está sobre' })).toContainText(second)
    await page.keyboard.press('Space')
    await expect(page.getByRole('article')).toContainText([second, first, last])
  } finally {
    await closeApp(h)
  }
})

test('E114: trocar de projeto durante o arraste cancela a seção e libera as teclas', async () => {
  const h = await orderedProject()
  try {
    const { page, handle, order } = h
    await pickUpOnBoard(page, handle('B'))
    const side = page.getByRole('complementary')
    await side.getByRole('button', { name: /^Outro projeto/ }).click()
    await expect.poll(order).toEqual(['f'])
    await page.getByRole('heading', { level: 1, name: 'Outro projeto' }).click()
    await page.keyboard.press('Space')
    await page.keyboard.press('q')
    await expect(page.getByRole('dialog', { name: 'Adicionar tarefa' })).toBeVisible()
    await page.keyboard.press('Escape')
    await side.getByRole('button', { name: /^Projeto ordem/ }).click()
    await expect.poll(order).toEqual(['sA', 'sB', 'sC'])
  } finally {
    await closeApp(h)
  }
})

async function longTable(count = 405) {
  const profile = createProfile()
  const file = join(profile, 'tabela.json')
  const backup = new BackupBuilder().project('p', 'Projeto tabela')
    .section('s1', 'p', 'Parte um').section('s2', 'p', 'Parte dois')
  for (let i = 1; i <= count; i++) {
    backup.task('r' + i, 'Linha ' + i, { project_id: 'p', section_id: i < 150 ? 's1' : 's2', child_order: i })
  }
  writeFileSync(file, backup.toJSON())
  runBackupImport(profile, file)
  const h = await launchApp(profile)
  await h.page.getByRole('complementary').getByRole('button', { name: /^Projeto tabela/ }).click()
  await setLayout(h.page, 'Tabela')
  const line = (index: number) => h.page.getByRole('button', { name: 'Linha ' + index, exact: true })
  return { ...h, line }
}

test('E115: a Tabela limita o total, carrega páginas e mantém as duas seções e a última linha', async () => {
  const h = await longTable()
  try {
    const { page, line } = h
    const rows = page.locator('[data-table-task]')
    const more = page.getByRole('button', { name: /Mostrar mais tarefas/ })
    await expect(rows).toHaveCount(200)
    await expect(more).toContainText('200 de 405')
    await expect(page.getByRole('table')).toContainText('Parte dois')
    await expect(line(200)).toBeVisible()
    await expect(line(201)).toHaveCount(0)
    await more.click()
    await expect(rows).toHaveCount(400)
    await more.click()
    await expect(rows).toHaveCount(405)
    await expect(more).toBeHidden()
    await expect(line(405)).toBeVisible()
    await expect(page.getByRole('table').getByRole('button', { name: 'Adicionar tarefa' })).toHaveCount(1)
  } finally {
    await closeApp(h)
  }
})

test('E115: Shift+↓, Ctrl+End, Ctrl+Home e Ctrl+A atravessam páginas da Tabela', async () => {
  const h = await longTable()
  try {
    const { page, line } = h
    const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
    await line(200).press('Shift+ArrowDown')
    await expect(line(201)).toBeFocused()
    await expect(bar).toContainText('2 selecionadas')
    await page.keyboard.press('Escape')
    await line(201).press('Control+End')
    await expect(line(405)).toBeFocused()
    await page.keyboard.press('Control+Home')
    await expect(line(1)).toBeFocused()
    await setLayout(page, 'Lista')
    await setLayout(page, 'Tabela')
    await expect(page.locator('[data-table-task]')).toHaveCount(200)
    await line(1).press('Control+a')
    await expect(bar).toContainText('405 selecionadas')
    await page.keyboard.press('Escape')
    await line(200).press('j')
    await expect(line(201)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

for (const layout of ['Painel', 'Tabela'] as const) {
  test(`E115: seleção e prazo em lote com desfazer em ${layout}`, async () => {
    const h = await setup(layout)
    try {
      const { page, item } = h
      const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
      await item(first).press('x')
      await expect(bar).toContainText('1 selecionada')
      await item(second).press('Space')
      await expect(bar).toContainText('2 selecionadas')
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await page.keyboard.press(',')
      await expect(bar.getByRole('button', { name: 'Data', exact: true })).toBeFocused()
      await bulkDeadline(page, bar)
      const deadline = page.getByRole('dialog', { name: 'Escolher o prazo' })
      const input = deadline.getByRole('textbox', { name: 'Digite a data' })
      await input.fill('amanhã às 9h')
      await input.press('Enter')
      await expect(input).toHaveAttribute('aria-invalid', 'true')
      await expect(deadline).toBeVisible()
      await input.fill('amanhã')
      await input.press('Enter')
      await expect(bar).toBeHidden()
      for (const id of ['a', 'b']) {
        expect(await saved(page, id)).toMatchObject({ deadline: dayInAppZone(1), dueDate: todayInAppZone() })
      }
      expect((await saved(page, 'sub'))?.deadline).toBeNull()
      expect((await saved(page, 'c'))?.deadline).toBeNull()
      await page.keyboard.press('z')
      for (const id of ['a', 'b']) await expect.poll(async () => (await saved(page, id))?.deadline).toBeNull()
    } finally {
      await closeApp(h)
    }
  })

  test(`E115: a seleção acompanha apenas os itens abertos em ${layout}`, async () => {
    const h = await setup(layout)
    try {
      const { page, item } = h
      const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
      await item(first).press('Control+a')
      await expect(bar).toContainText('4 selecionadas')
      await item(second).press('Shift+e')
      await expect(bar).toContainText('3 selecionadas')
      await expect(page.getByText('Subtarefa visível', { exact: true })).toBeHidden()
      await page.keyboard.press('Escape')
      await item(first).press('Control+a')
      await expect(bar).toContainText('3 selecionadas')
      await page.keyboard.press('Escape')
      const title = (name: string) => page.getByRole('button', { name, exact: true })
      await title(first).click({ modifiers: ['Control'] })
      await title(last).click({ modifiers: ['Shift'] })
      await expect(bar).toContainText('3 selecionadas')
      await expect(page.getByRole('button', { name: 'Desmarcar tarefa', exact: true })).toHaveCount(3)
      await setLayout(page, 'Lista')
      await expect(bar).toBeHidden()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    } finally {
      await closeApp(h)
    }
  })
}

test('E115: a lista permite remover prazos diferentes sem alterar a data', async () => {
  const h = await setup('Tabela')
  try {
    const { page } = h
    await setLayout(page, 'Lista')
    const row = (id: string) => page.locator('[data-task-id="' + id + '"] [data-row-focus]')
    await row('a').press('d')
    const picker = page.getByRole('dialog', { name: 'Escolher o prazo' })
    const field = picker.getByRole('textbox').first()
    await field.fill('amanhã')
    await field.press('Enter')
    await expect(picker).toBeHidden()
    await row('a').press('x')
    await row('b').press('x')
    const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
    await bulkDeadline(page, bar)
    await picker.getByRole('button', { name: 'Sem prazo' }).click()
    await expect(bar).toBeHidden()
    expect(await saved(page, 'a')).toMatchObject({ deadline: null, dueDate: todayInAppZone() })
    await page.keyboard.press('z')
    await expect.poll(async () => (await saved(page, 'a'))?.deadline).toBe(dayInAppZone(1))
    expect((await saved(page, 'b'))?.deadline).toBeNull()
  } finally {
    await closeApp(h)
  }
})

test('E115: o Painel exclui uma coluna recolhida da seleção e sai pelo teclado', async () => {
  const h = await setup('Painel')
  try {
    const { page, item } = h
    const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
    await item(first).press('x')
    await expect(bar).toBeVisible()
    await page.getByRole('button', { name: 'Recolher a coluna Seção única' }).click()
    await expect(bar).toBeHidden()
    await page.getByRole('button', { name: 'Expandir a coluna Seção única' }).click()
    await expect(bar).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Selecionar tarefa', exact: true })).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E115: o último comando de prazo continua acessível em janela estreita', async () => {
  const h = await setup('Tabela')
  try {
    const { page, item } = h
    await page.setViewportSize({ width: 680, height: 480 })
    expect(await page.evaluate(() => innerWidth)).toBe(680)
    await item(second).press('x')
    const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
    await expect(bar).toContainText('1 selecionada')
    await expect.poll(() => bar.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    await expect(bar.getByRole('button', { name: 'Sair da seleção' })).toBeInViewport()
    await bulkDeadline(page, bar)
    const picker = page.getByRole('dialog', { name: 'Escolher o prazo' })
    await expect(picker).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(bar.getByRole('button', { name: 'Mais ações' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(bar).toBeHidden()
  } finally {
    await closeApp(h)
  }
})

test('E115: uma seção recolhida na Lista fica fora da seleção e do prazo', async () => {
  const h = await orderedProject()
  try {
    const { page, section } = h
    const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
    const b = section('B').locator('[data-row-focus]')
    await b.press('Control+a')
    await expect(bar).toContainText('4 selecionadas')
    await section('A').getByRole('button', { name: /^Fase A/ }).click()
    await expect(bar).toContainText('3 selecionadas')
    await page.keyboard.press('Escape')
    await b.press('Control+a')
    await expect(bar).toContainText('3 selecionadas')
    await bulkDeadline(page, bar)
    const field = page.getByRole('dialog', { name: 'Escolher o prazo' }).getByRole('textbox').first()
    await field.fill('amanhã')
    await field.press('Enter')
    await expect(bar).toBeHidden()
    expect((await saved(page, 'tA'))?.deadline).toBeNull()
    expect((await saved(page, 'tB'))?.deadline).toBe(dayInAppZone(1))
  } finally {
    await closeApp(h)
  }
})

test('E115: o filtro do Painel de projeto limita os cartões e as subtarefas selecionáveis', async () => {
  const h = await setup('Painel')
  try {
    const { item, page } = h
    await item(second).press('1')
    await expect.poll(async () => (await saved(page, 'b'))?.priority).toBe(1)
    await page.getByRole('button', { name: /^Mostrar(: \d+)?$/ }).click()
    const box = page.getByRole('dialog', { name: 'Opções de visão' })
    const filter = box.getByRole('button', { name: /^Filtro/ })
    if ((await filter.getAttribute('aria-expanded')) === 'false') await filter.click()
    await chooseDisplayOption(box, 'Prioridade', 'Prioridade 1')
    await page.keyboard.press('Escape')
    await expect(box.getByRole('listbox')).toBeHidden()
    await expect(box).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(box).toBeHidden()
    await expect(page.getByRole('article')).toHaveCount(1)
    await expect(page.getByText('Subtarefa visível', { exact: true })).toBeHidden()
    await item(second).press('Control+a')
    const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
    await expect(bar).toContainText('1 selecionada')
    await bulkDeadline(page, bar)
    const field = page.getByRole('dialog', { name: 'Escolher o prazo' }).getByRole('textbox').first()
    await field.fill('amanhã')
    await field.press('Enter')
    await expect(bar).toBeHidden()
    expect((await saved(page, 'b'))?.deadline).toBe(dayInAppZone(1))
    for (const id of ['a', 'c', 'sub']) expect((await saved(page, id))?.deadline).toBeNull()
  } finally {
    await closeApp(h)
  }
})

test('E115: Ctrl+clique, vírgula e Esc voltam ao cartão para o próximo atalho', async () => {
  const h = await setup('Painel')
  try {
    const { item, page } = h
    await item(second).getByRole('button', { name: second, exact: true }).click({ modifiers: ['Control'] })
    const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
    await expect(bar).toBeVisible()
    await expect(item(second)).toBeFocused()
    await page.keyboard.press(',')
    await expect(bar.getByRole('button', { name: 'Data', exact: true })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(bar).toBeHidden()
    await expect(item(second)).toBeFocused()
    await page.keyboard.press('x')
    await bulkDeadline(page, bar)
    const field = page.getByRole('dialog', { name: 'Escolher o prazo' }).getByRole('textbox').first()
    await field.fill('amanhã')
    await field.press('Enter')
    await expect(bar).toBeHidden()
    await expect(item(second)).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E115: Shift+Espaço não altera a seleção onde não há arraste', async () => {
  const h = await setup('Tabela')
  try {
    const { item, page } = h
    await item(first).press('x')
    const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
    await expect(bar).toContainText('1 selecionada')
    await item(last).press('Shift+Space')
    await expect(bar).toContainText('1 selecionada')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  } finally {
    await closeApp(h)
  }
})

test('E115: no Painel a seta vertical para na borda da coluna', async () => {
  const h = await orderedProject()
  try {
    const { page } = h
    await setLayout(page, 'Painel')
    const a = page.getByRole('article', { name: 'Passo A' })
    await a.press('ArrowDown')
    await expect(a).toBeFocused()
    await a.press('ArrowRight')
    const b = page.getByRole('article', { name: 'Passo B' })
    await expect(b).toBeFocused()
    await b.press('ArrowUp')
    await expect(b).toBeFocused()
  } finally {
    await closeApp(h)
  }
})

test('E115: digitar sem prazo informa o campo correto e aceita o comando em inglês', async () => {
  const h = await setup('Tabela')
  try {
    const { item, page } = h
    await item(first).press('x')
    const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
    await bulkDeadline(page, bar)
    const picker = page.getByRole('dialog', { name: 'Escolher o prazo' })
    const input = picker.getByRole('textbox').first()
    await input.fill('sem prazo')
    await expect(picker).toContainText('Remove o prazo')
    await input.fill('No deadline')
    await expect(picker).toContainText('Remove o prazo')
    await input.press('Enter')
    await expect(bar).toBeHidden()
    expect((await saved(page, 'a'))?.dueDate).toBe(todayInAppZone())
  } finally {
    await closeApp(h)
  }
})

test('E115: a Tabela mostra o limite antes de tentar alterar mais de dez mil tarefas', async () => {
  const h = await longTable(10_001)
  try {
    const { page, line } = h
    await expect(page.locator('[data-table-task]')).toHaveCount(200)
    const bar = page.getByRole('toolbar', { name: 'Ações em lote' })
    await line(1).press('x')
    await bar.getByRole('button', { name: 'Mais ações' }).click()
    await page.getByRole('menuitem', { name: 'Selecionar tudo' }).click()
    await expect(bar).toContainText('10001 selecionadas')
    await expect(bar.getByRole('button', { name: 'Sair da seleção' })).toBeFocused({ timeout: 1800 })
    await page.keyboard.press('Escape')
    await expect(line(1)).toBeFocused()
    await line(1).press('Control+a')
    await expect(bar).toContainText('10001 selecionadas')
    await expect(bar.getByRole('alert')).toContainText('10.000')
    await expect(bar.getByRole('button', { name: 'Mais ações' })).toHaveCount(0)
    await expect(bar.getByRole('button')).toHaveCount(1)
    await line(1).press('x')
    await bar.getByRole('button', { name: 'Mais ações' }).click()
    await expect(page.getByRole('menuitem', { name: 'Prazo', exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(bar.getByRole('button', { name: 'Mais ações' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(bar).toBeHidden()
  } finally {
    await closeApp(h)
  }
})
